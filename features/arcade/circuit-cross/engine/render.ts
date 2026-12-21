// Canvas drawing of CIRCUIT CROSS (SPEC 15): board, lanes, pieces, docks, BIT, packet, HUD,
// battery and banners. Reads the state; never changes it.
//
// Performance (SPEC 16, same idea as NEON ASCENT's render cache, written separately): the fixed
// board, the dock row, every piece (with its neon glow already applied), the HUD band, the static
// part of the battery band, the retro scanlines and the banner text layout are painted once into
// auxiliary canvases kept in a CrossRenderCache and copied with drawImage on each frame. Only the
// moving stream lines, BIT, the packet, the battery fill, the "+N" bonus and the banners are drawn
// live, so live shadowBlur is limited to BIT, the packet, the battery fill and the banners.
import {
  BOT_SIZE,
  BOTTOM,
  CELL,
  COLS,
  DOCK_COLS,
  DOCK_ROW,
  DYING_TIME,
  H,
  MEDIAN_ROW,
  ROUND_BONUS,
  START_ROW,
  TOP,
  W,
  isRoadRow,
  type DeathCause,
} from "@/features/arcade/circuit-cross/engine/constants";
import { glitchState, type Lane, type Piece } from "@/features/arcade/circuit-cross/engine/lanes";
import type { CrossSkin } from "@/features/arcade/circuit-cross/engine/skins";
import { batteryFor, botPosition, type CrossState } from "@/features/arcade/circuit-cross/engine/state";

const PIXEL = '"Press Start 2P", system-ui, monospace';
const font = (px: number) => `${px}px ${PIXEL}`;

export type RenderOptions = {
  /** hud-scale: enlarges texts when the canvas is displayed narrower than W. */
  hudScale: number;
  /** Multiplies the skin glow (halved on touch screens). */
  glowScale: number;
  /** prefers-reduced-motion: no waves, pulses or halos. */
  reducedMotion: boolean;
  /** The container is paused: the board is dimmed (the CRT shows "EN PAUSA"). */
  paused: boolean;
};

export const CAUSE_TEXT: Record<DeathCause, string> = {
  vehicle: "TE ARROLLÓ UN AERODESLIZADOR",
  stream: "CAÍSTE AL FLUJO DE DATOS",
  glitch: "EL GLITCH TE TRAGÓ",
  edge: "ARRASTRADO FUERA DEL MAPA",
  battery: "BATERÍA AGOTADA",
};

const rowY = (row: number) => TOP + row * CELL;
/** Height of the board (between the HUD and the battery bands). */
const ROWS_H = BOTTOM - TOP;

type Ctx = CanvasRenderingContext2D;

/** Line dashes as module constants: no new arrays on each frame. */
const DASH_STREAM = [14, 14];
const DASH_ROAD = [12, 10];
const DASH_WARN = [4, 3];
const DASH_GONE = [1, 4];
const NO_DASH: number[] = [];

/** Auxiliary canvases painted once and copied on each frame (SPEC 16). */
export type CrossRenderCache = {
  /** Skin and glowScale the cache was painted with; if they change, it is emptied. */
  skin: CrossSkin | null;
  glowScale: number;
  hudScale: number;
  /** Fixed board of W×H: wall, stream, land, highway and lane lines (no moving stream lines). */
  board: HTMLCanvasElement | null;
  /** Pieces (glow included in neon) and the dock row, by a numeric key (see pieceKey): no strings per frame. */
  sprites: Map<number, Sprite>;
  /** HUD band, repainted when score, round or lives change. */
  hud: { score: number; level: number; lives: number; canvas: HTMLCanvasElement } | null;
  /** Battery band without its fill (background, rule, label, track and edge). */
  battery: { barX: number; barW: number; canvas: HTMLCanvasElement } | null;
  /** Retro scanlines, painted once. */
  scanlines: HTMLCanvasElement | null;
  /** Banner text layout: key `${text}:${size}:${maxLines}`. */
  fits: Map<string, { size: number; lines: string[] }>;
  /**
   * Letter spacing the visible canvas inherits from the page CSS (body letter-spacing), copied to the
   * auxiliary canvases, which are outside the document and would draw their texts narrower.
   */
  letterSpacing: string;
};

/** An auxiliary canvas and the margin around its content (room for the glow halo). */
type Sprite = { canvas: HTMLCanvasElement; margin: number };

export function createCrossRenderCache(): CrossRenderCache {
  return { skin: null, glowScale: 1, hudScale: 1, board: null, sprites: new Map(), hud: null, battery: null, scanlines: null, fits: new Map(), letterSpacing: "0px" };
}

function newCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(width));
  c.height = Math.max(1, Math.ceil(height));
  return c;
}

/** 2D context of an auxiliary canvas (always available for a canvas we created), with the visible canvas's letter spacing. */
function ctxOf(c: HTMLCanvasElement, cache: CrossRenderCache): Ctx {
  const ctx = c.getContext("2d") as Ctx;
  ctx.letterSpacing = cache.letterSpacing;
  return ctx;
}

/** Empties the cache when the skin, the glow factor or the text scale change. */
function syncCache(ctx: Ctx, cache: CrossRenderCache, skin: CrossSkin, opts: RenderOptions) {
  if (cache.skin === skin && cache.glowScale === opts.glowScale && cache.hudScale === opts.hudScale) return;
  // Read once per rebuild (never per frame); "normal" means no extra spacing.
  const spacing = typeof getComputedStyle === "function" ? getComputedStyle(ctx.canvas).letterSpacing : "";
  cache.letterSpacing = spacing && spacing !== "normal" ? spacing : "0px";
  cache.skin = skin;
  cache.glowScale = opts.glowScale;
  cache.hudScale = opts.hudScale;
  cache.board = null;
  cache.sprites.clear();
  cache.hud = null;
  cache.battery = null;
  cache.scanlines = null;
  cache.fits.clear();
}

/** Room around a sprite for its shadowBlur halo (0 without glow). */
function glowMargin(skin: CrossSkin, opts: RenderOptions) {
  const blur = skin.glow * opts.glowScale;
  return blur > 0 ? Math.ceil(blur * 2) + 2 : 2;
}

const KIND_INDEX: Record<Piece["kind"], number> = { car: 1, van: 2, truck: 3, barge: 4, glitch: 5 };
const PHASE_INDEX: Record<GlitchPhase, number> = { solid: 1, warn: 2, gone: 3 };
/** Numeric sprite keys: kind (1–5), length and direction for pieces; 900 + mask for the dock row. */
const pieceKey = (kind: Piece["kind"], len: number, front: boolean) => KIND_INDEX[kind] * 100 + len * 10 + (front ? 1 : 0);
const glitchKey = (phase: GlitchPhase) => 800 + PHASE_INDEX[phase];
const docksKey = (mask: number) => 900 + mask;

/**
 * Paints and stores the sprite for `key`: `width`×`height` content plus a margin on each side.
 * Callers write `cache.sprites.get(key) ?? makeSprite(...)`, so the paint callback is only created
 * on a cache miss, never on each frame.
 */
function makeSprite(cache: CrossRenderCache, key: number, width: number, height: number, margin: number, paint: (ctx: Ctx) => void): Sprite {
  const canvas = newCanvas(width + 2 * margin, height + 2 * margin);
  const c = ctxOf(canvas, cache);
  c.translate(margin, margin);
  paint(c);
  const sp = { canvas, margin };
  cache.sprites.set(key, sp);
  return sp;
}

function snapper(skin: CrossSkin) {
  const p = skin.pixel;
  return p > 0 ? (v: number) => Math.round(v / p) * p : (v: number) => v;
}

function glow(ctx: Ctx, skin: CrossSkin, opts: RenderOptions, color: string, amount = 1) {
  const blur = skin.glow * opts.glowScale * amount;
  ctx.shadowBlur = blur;
  ctx.shadowColor = blur > 0 ? color : "transparent";
}
const noGlow = (ctx: Ctx) => {
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
};

/** The fixed board (everything but the moving stream lines), painted once per skin into the cache. */
function paintBoard(ctx: Ctx, skin: CrossSkin) {
  const b = skin.board;
  // Dock row: wall with the four bays.
  ctx.fillStyle = b.wall;
  ctx.fillRect(0, rowY(DOCK_ROW), W, CELL);

  // Data stream.
  const streamTop = rowY(1);
  const streamH = 5 * CELL;
  if (b.stream !== b.streamDeep && skin.pixel === 0) {
    const g = ctx.createLinearGradient(0, streamTop, 0, streamTop + streamH);
    g.addColorStop(0, b.stream);
    g.addColorStop(1, b.streamDeep);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = b.stream;
  }
  ctx.fillRect(0, streamTop, W, streamH);

  // Median and start: safe land with a dotted texture and cyan curbs.
  for (const row of LAND_ROWS) {
    ctx.fillStyle = b.land;
    ctx.fillRect(0, rowY(row), W, CELL);
    ctx.fillStyle = b.landDot;
    for (let c = 0; c < COLS; c++) ctx.fillRect(c * CELL + CELL / 2 - 2, rowY(row) + CELL / 2 - 2, 4, 4);
    ctx.fillStyle = b.curb;
    ctx.fillRect(0, rowY(row), W, 2);
    ctx.fillRect(0, rowY(row) + CELL - 2, W, 2);
  }

  // Highway with dashed lane lines.
  if (b.road !== b.roadDeep && skin.pixel === 0) {
    const g = ctx.createLinearGradient(0, rowY(7), 0, rowY(13));
    g.addColorStop(0, b.road);
    g.addColorStop(1, b.roadDeep);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = b.road;
  }
  ctx.fillRect(0, rowY(7), W, 6 * CELL);
  ctx.strokeStyle = b.roadLine;
  ctx.lineWidth = 2;
  ctx.setLineDash(DASH_ROAD);
  for (let r = 8; r <= 12; r++) {
    ctx.beginPath();
    ctx.moveTo(0, rowY(r));
    ctx.lineTo(W, rowY(r));
    ctx.stroke();
  }
  ctx.setLineDash(NO_DASH);
}

const LAND_ROWS = [MEDIAN_ROW, START_ROW] as const;

/** Board from the cache, then the moving stream lines on top (they only cross the stream rows). */
function drawBoard(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions, cache: CrossRenderCache) {
  if (!cache.board) {
    cache.board = newCanvas(W, H);
    paintBoard(ctxOf(cache.board, cache), skin);
  }
  ctx.drawImage(cache.board, 0, 0);
  ctx.strokeStyle = skin.board.streamLine;
  ctx.lineWidth = 2;
  const shift = opts.reducedMotion ? 0 : (state.clock * 12) % 28;
  ctx.setLineDash(DASH_STREAM);
  for (let r = 1; r <= 5; r++) {
    const y = rowY(r) + CELL / 2;
    ctx.lineDashOffset = r % 2 ? shift : -shift;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.setLineDash(NO_DASH);
  ctx.lineDashOffset = 0;
}

/** The dock row (four bays, the filled ones with a switched-off BIT), painted at y = 0. */
function paintDocks(ctx: Ctx, docks: readonly boolean[], skin: CrossSkin, opts: RenderOptions) {
  const y = 0;
  for (let i = 0; i < DOCK_COLS.length; i++) {
    const x = DOCK_COLS[i] * CELL;
    ctx.fillStyle = skin.dock.empty;
    ctx.fillRect(x + 2, y + 3, CELL - 4, CELL - 3);
    glow(ctx, skin, opts, skin.dock.frame, 0.6);
    ctx.strokeStyle = skin.dock.frame;
    ctx.lineWidth = 2;
    // A bay: open at the bottom.
    ctx.beginPath();
    ctx.moveTo(x + 2, y + CELL);
    ctx.lineTo(x + 2, y + 3);
    ctx.lineTo(x + CELL - 2, y + 3);
    ctx.lineTo(x + CELL - 2, y + CELL);
    ctx.stroke();
    noGlow(ctx);
    if (docks[i]) {
      // A docked BIT, switched off.
      ctx.fillStyle = skin.dock.filled;
      ctx.globalAlpha = skin.pixel > 0 ? 1 : 0.55;
      ctx.fillRect(x + 8, y + 9, CELL - 16, CELL - 14);
      ctx.globalAlpha = 1;
      ctx.fillStyle = skin.dock.empty;
      ctx.fillRect(x + 11, y + 13, CELL - 22, 4);
    }
  }
}

function drawDocks(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions, cache: CrossRenderCache) {
  let mask = 0;
  for (let i = 0; i < state.docks.length; i++) if (state.docks[i]) mask |= 1 << i;
  const key = docksKey(mask);
  const sp = cache.sprites.get(key) ?? makeSprite(cache, key, W, CELL, glowMargin(skin, opts), (c) => paintDocks(c, state.docks, skin, opts));
  ctx.drawImage(sp.canvas, -sp.margin, rowY(DOCK_ROW) - sp.margin);
}

/** A vehicle at (0, 0), its glow included. */
function paintVehicle(ctx: Ctx, piece: Piece, front: boolean, skin: CrossSkin, opts: RenderOptions) {
  const v = skin.vehicle;
  const y = 0;
  const x = 0;
  const w = piece.len * CELL;
  glow(ctx, skin, opts, v.body);
  ctx.fillStyle = v.body;
  ctx.fillRect(x + 3, y + 7, w - 6, CELL - 14);
  noGlow(ctx);
  if (piece.kind === "truck") {
    // Cab at the front, trailer behind.
    const cabX = front ? x + w - CELL : x;
    ctx.fillStyle = v.cab;
    ctx.fillRect(cabX + 3, y + 6, CELL - 6, CELL - 12);
    ctx.fillStyle = v.window;
    ctx.fillRect(front ? cabX + CELL - 13 : cabX + 6, y + 10, 7, CELL - 20);
    ctx.fillStyle = v.window;
    ctx.fillRect(front ? cabX - 1 : cabX + CELL - 3, y + 7, 4, CELL - 14);
  } else {
    // Windshield towards the front.
    ctx.fillStyle = v.window;
    const wx = front ? x + w - 16 : x + 9;
    ctx.fillRect(wx, y + 11, 7, CELL - 22);
    if (piece.kind === "van") {
      ctx.fillRect(front ? x + 8 : x + w - 22, y + 11, 14, CELL - 22);
    }
  }
  // Headlights at the front edge.
  ctx.fillStyle = v.light;
  const lx = front ? x + w - 5 : x + 3;
  ctx.fillRect(lx, y + 9, 2, 4);
  ctx.fillRect(lx, y + CELL - 13, 2, 4);
  // Hover underglow.
  ctx.fillStyle = v.body;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(x + 6, y + CELL - 5, w - 12, 2);
  ctx.globalAlpha = 1;
}

function drawVehicle(ctx: Ctx, piece: Piece, lane: Lane, skin: CrossSkin, opts: RenderOptions, snap: (v: number) => number, cache: CrossRenderCache) {
  const front = lane.dir > 0;
  const key = pieceKey(piece.kind, piece.len, front);
  const sp = cache.sprites.get(key) ?? makeSprite(cache, key, piece.len * CELL, CELL, glowMargin(skin, opts), (c) => paintVehicle(c, piece, front, skin, opts));
  ctx.drawImage(sp.canvas, snap(piece.x) - sp.margin, rowY(lane.row) - sp.margin);
}

/** A barge at (0, 0), its glow included. */
function paintBarge(ctx: Ctx, len: number, skin: CrossSkin, opts: RenderOptions) {
  const y = 0;
  const x = 0;
  const w = len * CELL;
  ctx.fillStyle = skin.barge.fill;
  ctx.fillRect(x + 2, y + 4, w - 4, CELL - 8);
  ctx.strokeStyle = skin.barge.edge;
  ctx.lineWidth = 2;
  glow(ctx, skin, opts, skin.barge.edge, 0.8);
  ctx.strokeRect(x + 3, y + 5, w - 6, CELL - 10);
  noGlow(ctx);
  ctx.fillStyle = skin.barge.rivet;
  for (let c = 0; c < len; c++) {
    ctx.fillRect(x + c * CELL + 8, y + 9, 3, 3);
    ctx.fillRect(x + c * CELL + CELL - 11, y + CELL - 12, 3, 3);
  }
}

function drawBarge(ctx: Ctx, piece: Piece, lane: Lane, skin: CrossSkin, opts: RenderOptions, snap: (v: number) => number, cache: CrossRenderCache) {
  const key = pieceKey("barge", piece.len, false);
  const sp = cache.sprites.get(key) ?? makeSprite(cache, key, piece.len * CELL, CELL, glowMargin(skin, opts), (c) => paintBarge(c, piece.len, skin, opts));
  ctx.drawImage(sp.canvas, snap(piece.x) - sp.margin, rowY(lane.row) - sp.margin);
}

type GlitchPhase = ReturnType<typeof glitchState>;

/** A solid glitch block at (0, 0), its glow included (the only glitch phase with glow). */
function paintSolidGlitch(ctx: Ctx, skin: CrossSkin, opts: RenderOptions) {
  glow(ctx, skin, opts, skin.glitch.solid, 0.6);
  ctx.fillStyle = skin.glitch.solid;
  ctx.fillRect(4, 5, CELL - 8, CELL - 10);
  noGlow(ctx);
}

/**
 * Solid blocks come from a sprite. The warning and gone outlines have no glow and are drawn live:
 * a sprite would blur their 1–2 px dashes when the piece sits between two pixels.
 */
function drawGlitch(ctx: Ctx, piece: Piece, lane: Lane, state: CrossState, skin: CrossSkin, opts: RenderOptions, snap: (v: number) => number, cache: CrossRenderCache) {
  const y = rowY(lane.row);
  const phase = glitchState(piece, state.clock);
  if (phase === "solid") {
    const key = glitchKey(phase);
    const sp = cache.sprites.get(key) ?? makeSprite(cache, key, CELL, CELL, glowMargin(skin, opts), (c) => paintSolidGlitch(c, skin, opts));
    for (let c = 0; c < piece.len; c++) ctx.drawImage(sp.canvas, snap(piece.x + c * CELL) - sp.margin, y - sp.margin);
    return;
  }
  const warn = phase === "warn";
  ctx.strokeStyle = warn ? skin.glitch.warn : skin.glitch.gone;
  ctx.lineWidth = warn ? 2 : 1;
  ctx.setLineDash(warn ? DASH_WARN : DASH_GONE);
  for (let c = 0; c < piece.len; c++) {
    const x = snap(piece.x + c * CELL);
    if (warn) {
      // Fixed dashed outline (no flashing): still a support.
      if (skin.pixel === 0) {
        ctx.fillStyle = skin.glitch.solid;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x + 4, y + 5, CELL - 8, CELL - 10);
        ctx.globalAlpha = 1;
      }
      ctx.strokeRect(x + 5, y + 6, CELL - 10, CELL - 12);
    } else {
      ctx.strokeRect(x + 5.5, y + 6.5, CELL - 11, CELL - 13);
    }
  }
  ctx.setLineDash(NO_DASH);
}

function drawLanes(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions, snap: (v: number) => number, cache: CrossRenderCache) {
  for (let l = 0; l < state.lanes.length; l++) {
    const lane = state.lanes[l];
    const road = isRoadRow(lane.row);
    for (let p = 0; p < lane.pieces.length; p++) {
      const piece = lane.pieces[p];
      if (piece.x >= W || piece.x + piece.len * CELL <= 0) continue;
      if (road) drawVehicle(ctx, piece, lane, skin, opts, snap, cache);
      else if (piece.kind === "barge") drawBarge(ctx, piece, lane, skin, opts, snap, cache);
      else drawGlitch(ctx, piece, lane, state, skin, opts, snap, cache);
    }
  }
}

function drawPacketAt(ctx: Ctx, cx: number, cy: number, size: number, skin: CrossSkin, opts: RenderOptions, pulse: number) {
  // Dark outline first, so the packet reads on BIT and on any piece.
  ctx.fillStyle = skin.bot.outline;
  ctx.fillRect(cx - size / 2 - 2, cy - size / 2 - 2, size + 4, size + 4);
  if (skin.pixel > 0) {
    // Retro: a cross of blocks.
    const b = size / 3;
    ctx.fillStyle = skin.packet.fill;
    ctx.fillRect(cx - b / 2, cy - size / 2, b, size);
    ctx.fillRect(cx - size / 2, cy - b / 2, size, b);
    return;
  }
  glow(ctx, skin, opts, skin.packet.fill, pulse);
  ctx.fillStyle = skin.packet.fill;
  ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
  noGlow(ctx);
  ctx.fillStyle = skin.packet.shine;
  ctx.fillRect(cx - size / 2 + 2, cy - size / 2 + 2, Math.max(2, size / 4), Math.max(2, size / 4));
}

function drawBot(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions, snap: (v: number) => number) {
  const pos = botPosition(state.bot);
  const k = state.bot.hop ? Math.sin(Math.PI * Math.min(1, state.bot.hop.t / 0.1)) : 0;
  const size = BOT_SIZE + 4 * k;
  const cx = snap(pos.x + CELL / 2);
  const cy = snap(rowY(pos.row) + CELL / 2 - 3 * k);
  const dying = state.phase === "dying" || (state.phase === "gameover" && state.cause !== null);

  if (dying) {
    // A burst of fragments that spreads during the dying phase (no flashing).
    const t = state.phase === "dying" ? 1 - state.timer / DYING_TIME : 1;
    ctx.fillStyle = skin.bot.body;
    ctx.globalAlpha = Math.max(0.2, 1 - t);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const d = 4 + t * 22;
      ctx.fillRect(snap(cx + Math.cos(a) * d - 3), snap(cy + Math.sin(a) * d - 3), 6, 6);
    }
    ctx.globalAlpha = 1;
    return;
  }

  // Dark 2 px outline: BIT reads on glitch blocks and barges in every skin.
  ctx.fillStyle = skin.bot.outline;
  ctx.fillRect(cx - size / 2 - 2, cy - size / 2 + 1, size + 4, size + 1);
  glow(ctx, skin, opts, skin.bot.body);
  ctx.fillStyle = skin.bot.body;
  ctx.fillRect(cx - size / 2, cy - size / 2 + 3, size, size - 3);
  noGlow(ctx);
  // Antenna.
  ctx.fillStyle = skin.bot.antenna;
  ctx.fillRect(cx - 1, cy - size / 2 - 3, 2, 6);
  ctx.fillRect(cx - 2, cy - size / 2 - 5, 4, 3);
  // Visor with two eyes.
  ctx.fillStyle = skin.bot.visor;
  ctx.fillRect(cx - size / 2 + 4, cy - 3, size - 8, 7);
  ctx.fillStyle = skin.bot.eye;
  ctx.fillRect(cx - 6, cy - 1, 3, 3);
  ctx.fillRect(cx + 3, cy - 1, 3, 3);
  if (state.bot.carrying) drawPacketAt(ctx, cx + size / 2, cy - size / 2 + 3, 10, skin, opts, 0.5);
}

/** Splits `text` into lines that fit `maxWidth` at the current font. */
function wrapLines(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** fitFont, measured once per text, size and line limit (the cache is emptied when hudScale changes). */
function fitFontCached(ctx: Ctx, cache: CrossRenderCache, text: string, size: number, maxWidth: number, maxLines: number) {
  const key = `${text}:${size}:${maxLines}`;
  let fit = cache.fits.get(key);
  if (!fit) {
    fit = fitFont(ctx, text, size, maxWidth, maxLines);
    cache.fits.set(key, fit);
  }
  return fit;
}

/** Largest font size ≤ `size` at which `text` fits `maxWidth` in at most `maxLines` lines. */
function fitFont(ctx: Ctx, text: string, size: number, maxWidth: number, maxLines: number): { size: number; lines: string[] } {
  for (let s = size; s >= 6; s -= 1) {
    ctx.font = font(s);
    const lines = wrapLines(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { size: s, lines };
  }
  ctx.font = font(6);
  return { size: 6, lines: wrapLines(ctx, text, maxWidth) };
}

type BannerRow = { text: string; color: string; size: number; lines?: number };

/** A translucent band across the board with centered rows. */
function drawBanner(ctx: Ctx, rows: BannerRow[], skin: CrossSkin, opts: RenderOptions, cache: CrossRenderCache, centerY = TOP + ROWS_H / 2) {
  const maxWidth = W - 32;
  const laid = rows.map((r) => {
    const fit = fitFontCached(ctx, cache, r.text, Math.round(r.size * opts.hudScale), maxWidth, r.lines ?? 1);
    return { ...r, ...fit };
  });
  const gap = 10;
  const height = laid.reduce((h, r) => h + r.lines.length * r.size * 1.6, 0) + gap * (laid.length - 1) + 28;
  const top = centerY - height / 2;
  ctx.fillStyle = skin.banner.panel;
  ctx.fillRect(0, top, W, height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let y = top + 14;
  for (const r of laid) {
    ctx.font = font(r.size);
    ctx.fillStyle = r.color;
    glow(ctx, skin, opts, r.color, 0.66);
    for (const line of r.lines) {
      ctx.fillText(line, W / 2, y + (r.size * 1.6) / 2);
      y += r.size * 1.6;
    }
    y += gap;
  }
  noGlow(ctx);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/** The HUD band (score, round and lives), painted at its place: y from 0 to TOP plus room for the glow. */
function paintHud(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions) {
  ctx.fillStyle = skin.hud.bg;
  ctx.fillRect(0, 0, W, TOP);
  ctx.fillStyle = skin.hud.rule;
  ctx.fillRect(0, TOP - 1, W, 1);

  const size = Math.min(Math.round(10 * opts.hudScale), 18);
  const score = String(state.score).padStart(6, "0");
  const round = String(state.level).padStart(2, "0");
  ctx.font = font(size);
  ctx.textBaseline = "middle";
  const y = TOP / 2 + 1;
  const lifeSize = Math.round(size * 0.9);
  const livesWidth = 3 * (lifeSize + 4);
  const full = ctx.measureText(`PUNTOS ${score}`).width + ctx.measureText(`RONDA ${round}`).width + livesWidth + 40 <= W;

  // Score on the left; the round just before the lives, right-aligned, so they never overlap.
  const roundRight = W - 18 - livesWidth;
  // Neon: HUD text glows (shadowBlur 8 at full glow); classic and retro have no glow.
  glow(ctx, skin, opts, skin.hud.value, 0.66);
  ctx.textAlign = "left";
  if (full) {
    ctx.fillStyle = skin.hud.label;
    ctx.fillText("PUNTOS", 10, y);
    ctx.fillStyle = skin.hud.value;
    ctx.fillText(score, 10 + ctx.measureText("PUNTOS ").width, y);
    ctx.textAlign = "right";
    ctx.fillText(round, roundRight, y);
    ctx.fillStyle = skin.hud.label;
    ctx.fillText("RONDA ", roundRight - ctx.measureText(round).width, y);
  } else {
    ctx.fillStyle = skin.hud.value;
    ctx.fillText(score, 8, y);
    ctx.textAlign = "right";
    ctx.fillStyle = skin.hud.label;
    ctx.fillText(`R${round}`, roundRight, y);
  }
  noGlow(ctx);
  // Lives: small BIT icons, right-aligned.
  ctx.fillStyle = skin.hud.life;
  for (let i = 0; i < state.lives; i++) {
    const x = W - 10 - (i + 1) * (lifeSize + 4) + 4;
    ctx.fillRect(x, y - lifeSize / 2, lifeSize, lifeSize);
    ctx.fillStyle = skin.hud.bg;
    ctx.fillRect(x + 2, y - 1, lifeSize - 4, Math.max(2, lifeSize / 4));
    ctx.fillStyle = skin.hud.life;
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/** HUD from the cache; repainted only when score, round or lives change. */
function drawHud(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions, cache: CrossRenderCache) {
  let hud = cache.hud;
  if (!hud || hud.score !== state.score || hud.level !== state.level || hud.lives !== state.lives) {
    const canvas = hud?.canvas ?? newCanvas(W, TOP + glowMargin(skin, opts));
    const c = ctxOf(canvas, cache);
    c.clearRect(0, 0, canvas.width, canvas.height);
    paintHud(c, state, skin, opts);
    hud = { score: state.score, level: state.level, lives: state.lives, canvas };
    cache.hud = hud;
  }
  ctx.drawImage(hud.canvas, 0, 0);
}

/** Static part of the battery band (background, rule, label, track and edge), painted at y = 0. */
function paintBatteryBand(ctx: Ctx, skin: CrossSkin, opts: RenderOptions) {
  const y = 0;
  const h = H - BOTTOM;
  ctx.fillStyle = skin.hud.bg;
  ctx.fillRect(0, y, W, h);
  ctx.fillStyle = skin.hud.rule;
  ctx.fillRect(0, y, W, 1);
  const size = Math.min(Math.round(10 * opts.hudScale), 24);
  ctx.font = font(size);
  ctx.textBaseline = "middle";
  ctx.fillStyle = skin.hud.label;
  const label = opts.hudScale > 1.6 ? "BAT" : "BATERÍA";
  ctx.fillText(label, 10, y + h / 2 + 1);
  const barX = 16 + ctx.measureText(label).width;
  const barW = W - barX - 12;
  const barH = 12;
  const barY = y + (h - barH) / 2;
  ctx.fillStyle = skin.battery.track;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.strokeStyle = skin.battery.edge;
  ctx.lineWidth = 1;
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);
  ctx.textBaseline = "alphabetic";
  return { barX, barW };
}

const BATTERY_BAR_H = 12;

/** Battery band from the cache, with its fill drawn live (it changes every frame). */
function drawBattery(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions, cache: CrossRenderCache) {
  if (!cache.battery) {
    const canvas = newCanvas(W, H - BOTTOM);
    const { barX, barW } = paintBatteryBand(ctxOf(canvas, cache), skin, opts);
    cache.battery = { barX, barW, canvas };
  }
  const { barX, barW, canvas } = cache.battery;
  ctx.drawImage(canvas, 0, BOTTOM);
  const barH = BATTERY_BAR_H;
  const barY = BOTTOM + (H - BOTTOM - barH) / 2;
  const ratio = Math.max(0, Math.min(1, state.battery / batteryFor(state.level)));
  const color = ratio <= 0.15 ? skin.battery.critical : ratio <= 0.33 ? skin.battery.low : skin.battery.ok;
  glow(ctx, skin, opts, color, 0.5);
  ctx.fillStyle = color;
  const fillW = Math.max(0, (barW - 4) * ratio);
  if (ratio <= 0.15) {
    for (let bx = 0; bx < fillW; bx += 8) ctx.fillRect(barX + 2 + bx, barY + 2, Math.min(5, fillW - bx), barH - 4);
  } else {
    ctx.fillRect(barX + 2, barY + 2, fillW, barH - 4);
  }
  noGlow(ctx);
}

function drawScanlines(ctx: Ctx, cache: CrossRenderCache) {
  if (!cache.scanlines) {
    cache.scanlines = newCanvas(W, H);
    const c = ctxOf(cache.scanlines, cache);
    c.fillStyle = "rgba(0, 0, 0, 0.18)";
    for (let y = TOP; y < BOTTOM; y += 4) c.fillRect(0, y, W, 1);
  }
  ctx.drawImage(cache.scanlines, 0, 0);
}

/** Paints one frame; `cache` (createCrossRenderCache) keeps the parts that do not change between frames. */
export function renderCross(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions, cache: CrossRenderCache) {
  syncCache(ctx, cache, skin, opts);
  ctx.imageSmoothingEnabled = skin.pixel === 0;
  noGlow(ctx);
  const snap = snapper(skin);
  drawBoard(ctx, state, skin, opts, cache);
  drawDocks(ctx, state, skin, opts, cache);
  drawLanes(ctx, state, skin, opts, snap, cache);
  if (state.packetCol !== null) {
    const pulse = opts.reducedMotion ? 0.6 : 0.6 + 0.4 * Math.sin(state.clock * 4);
    drawPacketAt(ctx, state.packetCol * CELL + CELL / 2, rowY(MEDIAN_ROW) + CELL / 2, 14, skin, opts, pulse);
  }
  drawBot(ctx, state, skin, opts, snap);
  drawHud(ctx, state, skin, opts, cache);
  drawBattery(ctx, state, skin, opts, cache);

  if (state.bonus && state.phase !== "gameover") {
    const size = Math.min(Math.round(12 * opts.hudScale), 20);
    ctx.font = font(size);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = skin.banner.bonus;
    const rise = (1 - state.bonus.timer) * 10;
    ctx.fillText(`+${state.bonus.points}`, W / 2, rowY(1) + CELL / 2 - rise);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // While paused the CRT overlay ("EN PAUSA", CrtScreen) wins: the board is only dimmed, with no banner under it.
  if (opts.paused && state.phase !== "gameover") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(0, TOP, W, ROWS_H);
  } else if (state.phase === "intro") {
    drawBanner(
      ctx,
      [
        { text: "¡CRUZA!", color: skin.banner.title, size: 22 },
        { text: "FLECHAS O DESLIZA PARA MOVERTE", color: skin.banner.text, size: 10, lines: 2 },
      ],
      skin,
      opts,
      cache,
    );
  } else if (state.phase === "round") {
    drawBanner(
      ctx,
      [
        { text: `RONDA ${state.level + 1}`, color: skin.banner.title, size: 20 },
        { text: `+${ROUND_BONUS} BONUS`, color: skin.banner.bonus, size: 10 },
      ],
      skin,
      opts,
      cache,
    );
  } else if (state.phase === "gameover") {
    drawBanner(
      ctx,
      [
        { text: "GAME OVER", color: skin.banner.over, size: 24 },
        { text: state.cause ? CAUSE_TEXT[state.cause] : "", color: skin.banner.cause, size: 10, lines: 2 },
      ],
      skin,
      opts,
      cache,
    );
  }

  if (skin.scanlines) drawScanlines(ctx, cache);
}

