// Canvas drawing of CIRCUIT CROSS (SPEC 15): board, lanes, pieces, docks, BIT, packet, HUD,
// battery and banners. Reads the state; never changes it.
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

function drawBoard(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions) {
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
  ctx.strokeStyle = b.streamLine;
  ctx.lineWidth = 2;
  const shift = opts.reducedMotion ? 0 : (state.clock * 12) % 28;
  for (let r = 1; r <= 5; r++) {
    const y = rowY(r) + CELL / 2;
    ctx.setLineDash([14, 14]);
    ctx.lineDashOffset = r % 2 ? shift : -shift;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;

  // Median and start: safe land with a dotted texture and cyan curbs.
  for (const row of [MEDIAN_ROW, START_ROW]) {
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
  ctx.setLineDash([12, 10]);
  for (let r = 8; r <= 12; r++) {
    ctx.beginPath();
    ctx.moveTo(0, rowY(r));
    ctx.lineTo(W, rowY(r));
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawDocks(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions) {
  const y = rowY(DOCK_ROW);
  DOCK_COLS.forEach((col, i) => {
    const x = col * CELL;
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
    if (state.docks[i]) {
      // A docked BIT, switched off.
      ctx.fillStyle = skin.dock.filled;
      ctx.globalAlpha = skin.pixel > 0 ? 1 : 0.55;
      ctx.fillRect(x + 8, y + 9, CELL - 16, CELL - 14);
      ctx.globalAlpha = 1;
      ctx.fillStyle = skin.dock.empty;
      ctx.fillRect(x + 11, y + 13, CELL - 22, 4);
    }
  });
}

function drawVehicle(ctx: Ctx, piece: Piece, lane: Lane, skin: CrossSkin, opts: RenderOptions, snap: (v: number) => number) {
  const v = skin.vehicle;
  const y = rowY(lane.row);
  const x = snap(piece.x);
  const w = piece.len * CELL;
  const front = lane.dir > 0;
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

function drawBarge(ctx: Ctx, piece: Piece, lane: Lane, skin: CrossSkin, opts: RenderOptions, snap: (v: number) => number) {
  const y = rowY(lane.row);
  const x = snap(piece.x);
  const w = piece.len * CELL;
  ctx.fillStyle = skin.barge.fill;
  ctx.fillRect(x + 2, y + 4, w - 4, CELL - 8);
  ctx.strokeStyle = skin.barge.edge;
  ctx.lineWidth = 2;
  glow(ctx, skin, opts, skin.barge.edge, 0.8);
  ctx.strokeRect(x + 3, y + 5, w - 6, CELL - 10);
  noGlow(ctx);
  ctx.fillStyle = skin.barge.rivet;
  for (let c = 0; c < piece.len; c++) {
    ctx.fillRect(x + c * CELL + 8, y + 9, 3, 3);
    ctx.fillRect(x + c * CELL + CELL - 11, y + CELL - 12, 3, 3);
  }
}

function drawGlitch(ctx: Ctx, piece: Piece, lane: Lane, state: CrossState, skin: CrossSkin, opts: RenderOptions, snap: (v: number) => number) {
  const y = rowY(lane.row);
  const phase = glitchState(piece, state.clock);
  for (let c = 0; c < piece.len; c++) {
    const x = snap(piece.x + c * CELL);
    if (phase === "solid") {
      glow(ctx, skin, opts, skin.glitch.solid, 0.6);
      ctx.fillStyle = skin.glitch.solid;
      ctx.fillRect(x + 4, y + 5, CELL - 8, CELL - 10);
      noGlow(ctx);
    } else if (phase === "warn") {
      // Fixed dashed outline (no flashing): still a support.
      if (skin.pixel === 0) {
        ctx.fillStyle = skin.glitch.solid;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x + 4, y + 5, CELL - 8, CELL - 10);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = skin.glitch.warn;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x + 5, y + 6, CELL - 10, CELL - 12);
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = skin.glitch.gone;
      ctx.lineWidth = 1;
      ctx.setLineDash([1, 4]);
      ctx.strokeRect(x + 5.5, y + 6.5, CELL - 11, CELL - 13);
      ctx.setLineDash([]);
    }
  }
}

function drawLanes(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions) {
  const snap = snapper(skin);
  for (const lane of state.lanes) {
    for (const piece of lane.pieces) {
      if (piece.x >= W || piece.x + piece.len * CELL <= 0) continue;
      if (isRoadRow(lane.row)) drawVehicle(ctx, piece, lane, skin, opts, snap);
      else if (piece.kind === "barge") drawBarge(ctx, piece, lane, skin, opts, snap);
      else drawGlitch(ctx, piece, lane, state, skin, opts, snap);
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

function drawBot(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions) {
  const snap = snapper(skin);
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
function drawBanner(ctx: Ctx, rows: BannerRow[], skin: CrossSkin, opts: RenderOptions, centerY = TOP + ROWS_H / 2) {
  const maxWidth = W - 32;
  const laid = rows.map((r) => {
    const fit = fitFont(ctx, r.text, Math.round(r.size * opts.hudScale), maxWidth, r.lines ?? 1);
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

function drawHud(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions) {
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

function drawBattery(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions) {
  const y = BOTTOM;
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
  ctx.textBaseline = "alphabetic";
}

function drawScanlines(ctx: Ctx) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  for (let y = TOP; y < BOTTOM; y += 4) ctx.fillRect(0, y, W, 1);
}

/** Paints one frame. */
export function renderCross(ctx: Ctx, state: CrossState, skin: CrossSkin, opts: RenderOptions) {
  ctx.imageSmoothingEnabled = skin.pixel === 0;
  noGlow(ctx);
  drawBoard(ctx, state, skin, opts);
  drawDocks(ctx, state, skin, opts);
  drawLanes(ctx, state, skin, opts);
  if (state.packetCol !== null) {
    const pulse = opts.reducedMotion ? 0.6 : 0.6 + 0.4 * Math.sin(state.clock * 4);
    drawPacketAt(ctx, state.packetCol * CELL + CELL / 2, rowY(MEDIAN_ROW) + CELL / 2, 14, skin, opts, pulse);
  }
  drawBot(ctx, state, skin, opts);
  drawHud(ctx, state, skin, opts);
  drawBattery(ctx, state, skin, opts);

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
    );
  }

  if (skin.scanlines) drawScanlines(ctx);
}

