// Drawing of NEON ASCENT (SPEC 10, Skins; design and reference drawing in
// references/templates/games with themes/neon-ascent/ README.md and preview.html). One render
// function for the three skins, branching on skin.pixel, skin.glow, skin.trail and skin.backdrop.
// It never changes the engine: retro snaps drawing positions (and the camera) to its 4 px grid only
// here. No title screen, own pause screen or retry text: the container owns those.
import {
  DYING_TIME,
  H,
  HUD_H,
  LEDGE_H,
  LEDGE_W,
  LEFT_X,
  ORB_R,
  DRONE_R,
  PLAYER_H,
  PLAYER_W,
  PX_PER_POINT,
  RIGHT_X,
  SEGMENT_H,
  SHOCK_PERIOD,
  SHOCK_ON,
  SHOCK_WARN,
  W,
  WALL_W,
  type DeathCause,
  type Side,
  type WallKind,
} from "@/features/arcade/neon-ascent/engine/constants";
import type { AscentSkin } from "@/features/arcade/neon-ascent/engine/skins";
import { ascentStats, ledgeTopOf, ledgeX, shockPhase, type AscentState, type Segment } from "@/features/arcade/neon-ascent/engine/state";

/** Same family stack as the --pixel token. */
const PIXEL = '"Press Start 2P", system-ui, monospace';
const font = (px: number) => `${px}px ${PIXEL}`;

/** Start of the warning and of the "on" window inside the shock cycle. */
const SHOCK_ON_AT = SHOCK_PERIOD - SHOCK_ON; // 1.2
const SHOCK_WARN_AT = SHOCK_ON_AT - SHOCK_WARN; // 0.8

export const DEATH_TEXT: Record<DeathCause, string> = {
  tide: "TE ALCANZÓ EL LÁSER",
  shock: "ELECTROCUTADO",
  drone: "DERRIBADO POR UN DRON",
  fall: "CAÍSTE AL VACÍO",
};

export const START_TITLE = "¡SUBE!";
export const START_HINT = "TOCA O ESPACIO PARA SALTAR";

/** Trail positions in world coordinates (x = left edge, y = altitude of the feet), oldest first. */
export type TrailPoint = { x: number; y: number };

export type AscentFx = {
  /** hud-scale factor: the HUD band, its texts and the banners grow with it. */
  hudScale: number;
  /** Factor for shadowBlur (skin.glowMobile on touch screens, else 1). */
  glowScale: number;
  /** prefers-reduced-motion: no glints, pulses, blade spin or wave; shorter trail. */
  reducedMotion: boolean;
  /** Render-only trail of the spark (neon), outside AscentState. */
  trail: readonly TrailPoint[];
  /** The container is paused: the world is dimmed (the CRT shows "EN PAUSA"). */
  paused: boolean;
};

type ShockState = "off" | "warn" | "on";

/** Offscreen canvases reused across frames; one cache per canvas element. */
export type AscentRenderCache = {
  skin: AscentSkin | null;
  glowScale: number;
  walls: Map<string, HTMLCanvasElement>;
  tunnelBack: HTMLCanvasElement | null;
  tunnelRows: HTMLCanvasElement | null;
  hud: { key: string; canvas: HTMLCanvasElement } | null;
  patterns: { checker: CanvasPattern | null; dense: CanvasPattern | null } | null;
};

export function createAscentRenderCache(): AscentRenderCache {
  return { skin: null, glowScale: 1, walls: new Map(), tunnelBack: null, tunnelRows: null, hud: null, patterns: null };
}

function offscreen(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

/** Drops every cached drawing when the skin (or the palette it was resolved with) or the glow factor changes. */
function syncCache(cache: AscentRenderCache, skin: AscentSkin, glowScale: number) {
  if (cache.skin === skin && cache.glowScale === glowScale) return;
  cache.skin = skin;
  cache.glowScale = glowScale;
  cache.walls.clear();
  cache.tunnelBack = null;
  cache.tunnelRows = null;
  cache.hud = null;
  cache.patterns = null;
}

type Ctx = CanvasRenderingContext2D;

/** Glow helpers: shadowBlur only when the skin glows. */
function glow(ctx: Ctx, skin: AscentSkin, glowScale: number, color: string, blur: number) {
  if (!skin.glow || !blur) return;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * glowScale;
}
function noGlow(ctx: Ctx) {
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
}

function shockStateOf(seg: Segment, clock: number): ShockState {
  const t = shockPhase(seg, clock);
  // Same epsilon as isShockOn, so the drawing and the rule switch on the same step.
  if (t >= SHOCK_ON_AT - 1e-9) return "on";
  return t >= SHOCK_WARN_AT - 1e-9 ? "warn" : "off";
}

/** Draws a block map: one character per block of `b` px; `map` gives each character's color. */
function blocks(ctx: Ctx, rows: readonly string[], x: number, y: number, b: number, map: Record<string, string | undefined>) {
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < rows[j].length; i++) {
      const color = map[rows[j][i]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + i * b, y + j * b, b, b);
    }
  }
}

function diamond(ctx: Ctx, cx: number, cy: number, w: number, h: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

/** Wall rectangle on screen; `face` is the x of the inner face and `dir` points into the shaft. */
type WallRect = { x: number; y: number; w: number; h: number; face: number; dir: 1 | -1 };
function wallRect(side: Side, y: number, xOffset = 0): WallRect {
  return side === "left"
    ? { x: xOffset, y, w: WALL_W, h: SEGMENT_H, face: xOffset + LEFT_X, dir: 1 }
    : { x: xOffset + RIGHT_X, y, w: WALL_W, h: SEGMENT_H, face: xOffset + RIGHT_X, dir: -1 };
}

function zigzag(ctx: Ctx, r: WallRect, amp: number, step: number) {
  const cx = r.x + r.w / 2;
  ctx.beginPath();
  for (let y = r.y, i = 0; y <= r.y + r.h + 0.1; y += step, i++) {
    const x = cx + (i % 2 ? amp : -amp);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
}

function faceLine(ctx: Ctx, r: WallRect, width: number) {
  const ex = r.face - r.dir * (width / 2);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(ex, r.y);
  ctx.lineTo(ex, r.y + r.h);
  ctx.stroke();
}

// ---------- Walls ----------

function drawNormal(ctx: Ctx, s: AscentSkin, g: number, r: WallRect) {
  ctx.fillStyle = s.wall.fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  if (s.pixel) {
    // 20×16 bricks with F0 mortar and a 4 px F2 face.
    ctx.fillStyle = s.wall.mortar ?? s.shaft.bg;
    for (let j = 0; j < r.h; j += 16) {
      ctx.fillRect(r.x, r.y + j, r.w, 4);
      ctx.fillRect(r.x + ((j / 16) % 2 ? 8 : 20) + (r.dir > 0 ? 0 : 4), r.y + j, 4, 16);
    }
    ctx.fillStyle = s.wall.edge;
    ctx.fillRect(r.dir > 0 ? r.face - 4 : r.face, r.y, 4, r.h);
    return;
  }
  if (s.wall.inner) {
    // neon: double tube (inner 1 px tube 9 px from the face).
    ctx.strokeStyle = s.wall.inner;
    ctx.lineWidth = 1;
    const ix = r.face - r.dir * 9 + 0.5;
    ctx.beginPath();
    ctx.moveTo(ix, r.y);
    ctx.lineTo(ix, r.y + r.h);
    ctx.stroke();
  } else {
    // classic: seam between segments.
    ctx.fillStyle = "rgba(0,245,255,0.10)";
    ctx.fillRect(r.x, r.y, r.w, 1);
  }
  glow(ctx, s, g, s.wall.edge, s.glow);
  ctx.strokeStyle = s.wall.edge;
  faceLine(ctx, r, s.wall.inner ? 2 : 3);
  noGlow(ctx);
}

/** The slick wall without its moving glints (neon draws them on top, every frame). */
function drawSlick(ctx: Ctx, s: AscentSkin, g: number, r: WallRect) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.fillStyle = s.slick.fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  if (s.pixel) {
    // Diagonal staircase of F1 blocks (1 of every 4).
    ctx.fillStyle = s.slick.stripe;
    for (let j = 0; j < r.h; j += 4) for (let i = 0; i < r.w; i += 4) if (((i + j) / 4) % 4 === 0) ctx.fillRect(r.x + i, r.y + j, 4, 4);
  } else {
    ctx.strokeStyle = s.slick.stripe;
    ctx.lineWidth = 3;
    for (let k = -r.h; k < r.w + r.h; k += 12) {
      ctx.beginPath();
      ctx.moveTo(r.x + k, r.y + r.h);
      ctx.lineTo(r.x + k + r.h, r.y);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (!s.pixel) {
    glow(ctx, s, g, s.slick.edge, s.glow);
    ctx.strokeStyle = s.slick.edge;
    faceLine(ctx, r, 3);
    noGlow(ctx);
  }
}

/** The void wall; in neon the pulse of its edge is drawn on top every frame. */
function drawVoid(ctx: Ctx, s: AscentSkin, g: number, r: WallRect, alpha = 1) {
  ctx.fillStyle = s.void.fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  if (s.void.edgeStyle === "dotted") {
    // 4×4 dots every 12 px.
    ctx.fillStyle = s.void.edge;
    for (let j = 0; j < r.h; j += 12) {
      ctx.fillRect(r.x + 4, r.y + j, 4, 4);
      ctx.fillRect(r.x + r.w - 8, r.y + j, 4, 4);
    }
    return;
  }
  ctx.globalAlpha = alpha;
  glow(ctx, s, g, s.void.edge, 8);
  ctx.strokeStyle = s.void.edge;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(r.x + 4, r.y + 3, r.w - 8, r.h - 6);
  ctx.setLineDash([]);
  noGlow(ctx);
  ctx.globalAlpha = 1;
}

function drawShock(ctx: Ctx, s: AscentSkin, g: number, r: WallRect, st: ShockState) {
  const sh = s.shock;
  ctx.fillStyle = st === "on" ? sh.onFill : sh.offFill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  if (s.pixel) {
    // No bricks: a staircase zigzag (4 px, 8 px when on), a dotted face in the warning, sparks when on.
    const b = st === "on" ? 8 : 4;
    ctx.fillStyle = st === "on" ? sh.onBolt : st === "warn" ? sh.warnBolt : sh.offBolt;
    for (let j = 0; j < r.h; j += 4) {
      const dx = [0, 4, 8, 4][Math.floor(j / 8) % 4];
      ctx.fillRect(r.x + 12 + dx - (b - 4) / 2, r.y + j, b, 4);
    }
    const fx = r.dir > 0 ? r.face - 4 : r.face;
    if (st === "warn") {
      for (let j = 0; j < r.h; j += 8) ctx.fillRect(fx, r.y + j, 4, 4);
    } else {
      ctx.fillStyle = st === "on" ? sh.onEdge : sh.offEdge;
      ctx.fillRect(fx, r.y, 4, r.h);
    }
    if (st === "on") {
      ctx.fillStyle = sh.spark;
      for (const [j, l] of [[8, 4], [32, 8], [56, 4]]) ctx.fillRect(r.dir > 0 ? r.face : r.face - l, r.y + j, l, 4);
    }
    return;
  }
  ctx.lineJoin = "miter";
  if (st === "off") {
    ctx.strokeStyle = sh.offBolt;
    ctx.lineWidth = 2;
    zigzag(ctx, r, 8, 10);
  } else if (st === "warn") {
    // Dashed and static: never blinks (SPEC 10, Seguridad).
    glow(ctx, s, g, sh.warnBolt, 6);
    ctx.strokeStyle = sh.warnBolt;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    zigzag(ctx, r, 8, 10);
    ctx.setLineDash([]);
    noGlow(ctx);
  } else {
    glow(ctx, s, g, sh.onBolt, 20);
    ctx.strokeStyle = sh.onBolt;
    ctx.lineWidth = 4;
    zigzag(ctx, r, 10, 10);
    if (s.glow) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      zigzag(ctx, r, 10, 10);
    }
    noGlow(ctx);
  }
  ctx.strokeStyle = st === "on" ? sh.onEdge : st === "warn" ? sh.warnBolt : sh.offEdge;
  if (st === "warn") ctx.setLineDash([4, 4]);
  if (st === "on") glow(ctx, s, g, sh.onEdge, 16);
  faceLine(ctx, r, 3);
  ctx.setLineDash([]);
  noGlow(ctx);
  if (st === "on") {
    // Three broken sparks towards the shaft.
    glow(ctx, s, g, sh.spark, 10);
    ctx.strokeStyle = sh.spark;
    ctx.lineWidth = 2;
    for (const [j, l] of [[12, 10], [36, 14], [61, 9]]) {
      ctx.beginPath();
      ctx.moveTo(r.face, r.y + j);
      ctx.lineTo(r.face + r.dir * l * 0.5, r.y + j - 4);
      ctx.lineTo(r.face + r.dir * l, r.y + j + 2);
      ctx.stroke();
    }
    noGlow(ctx);
  }
}

function drawWallDirect(ctx: Ctx, s: AscentSkin, g: number, r: WallRect, kind: WallKind, st: ShockState) {
  if (kind === "normal") drawNormal(ctx, s, g, r);
  else if (kind === "slick") drawSlick(ctx, s, g, r);
  else if (kind === "void") drawVoid(ctx, s, g, r, s.glow ? 0.65 : 1);
  else drawShock(ctx, s, g, r, st);
}

/** Room for the glow of a cached wall sprite, on the shaft side. */
const SPRITE_MARGIN = 24;

/**
 * neon: each wall kind, shock state and side is painted once on an offscreen sprite (with room for
 * its glow) and then every segment is a drawImage.
 */
function wallSprite(cache: AscentRenderCache, s: AscentSkin, g: number, side: Side, kind: WallKind, st: ShockState) {
  const key = `${side}|${kind}|${kind === "shock" ? st : ""}`;
  let sprite = cache.walls.get(key);
  if (!sprite) {
    sprite = offscreen(WALL_W + SPRITE_MARGIN, SEGMENT_H);
    const sctx = sprite.getContext("2d");
    if (sctx) {
      // Left wall at x 0 (glow to the right); right wall shifted by the margin (glow to the left).
      const r = side === "left" ? wallRect("left", 0) : wallRect("right", 0, SPRITE_MARGIN - RIGHT_X);
      drawWallDirect(sctx, s, g, r, kind, st);
    }
    cache.walls.set(key, sprite);
  }
  return sprite;
}

function drawWall(ctx: Ctx, cache: AscentRenderCache, s: AscentSkin, fx: AscentFx, side: Side, y: number, kind: WallKind, st: ShockState, clock: number) {
  const g = fx.glowScale;
  const r = wallRect(side, y);
  if (s.glow) {
    ctx.drawImage(wallSprite(cache, s, g, side, kind, st), side === "left" ? 0 : RIGHT_X - SPRITE_MARGIN, y);
    // Live layers without shadowBlur: glints sliding down the slick face, and the void pulse.
    if (!fx.reducedMotion && kind === "slick" && s.slick.glint) {
      ctx.fillStyle = s.slick.glint;
      for (let i = 0; i < 3; i++) ctx.fillRect(r.face - r.dir * 3 - 1, y + ((i * 27 + clock * 90) % SEGMENT_H), 2, 7);
    }
    if (!fx.reducedMotion && kind === "void") {
      const extra = 0.35 * (0.5 + 0.5 * Math.sin(clock * 5));
      if (extra > 0.01) {
        ctx.globalAlpha = extra;
        ctx.strokeStyle = s.void.edge;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(r.x + 4, r.y + 3, r.w - 8, r.h - 6);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }
    return;
  }
  drawWallDirect(ctx, s, g, r, kind, st);
}

function drawLedge(ctx: Ctx, s: AscentSkin, g: number, side: Side, topY: number) {
  const x = ledgeX(side);
  const dir = side === "left" ? 1 : -1;
  const face = side === "left" ? LEFT_X : RIGHT_X;
  if (s.pixel) {
    ctx.fillStyle = s.ledge.fill;
    ctx.fillRect(x, topY, LEDGE_W, LEDGE_H);
    ctx.fillStyle = s.ledge.top ?? s.ledge.fill;
    ctx.fillRect(x, topY, LEDGE_W, LEDGE_H / 2);
    ctx.fillStyle = s.ledge.fill;
    ctx.fillRect(dir > 0 ? face : face - 8, topY + 8, 8, 4);
    ctx.fillRect(dir > 0 ? face : face - 4, topY + 12, 4, 4);
    return;
  }
  // Bracket under the bar.
  ctx.beginPath();
  ctx.moveTo(face, topY + LEDGE_H);
  ctx.lineTo(face + dir * 14, topY + LEDGE_H);
  ctx.lineTo(face, topY + 20);
  ctx.closePath();
  ctx.fillStyle = s.ledge.bracket ?? s.ledge.fill;
  ctx.fill();
  ctx.strokeStyle = s.ledge.edge ?? s.ledge.fill;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  glow(ctx, s, g, s.ledge.edge ?? s.ledge.fill, 10);
  ctx.fillStyle = s.ledge.fill;
  ctx.fillRect(x, topY, LEDGE_W, LEDGE_H);
  if (s.ledge.edge) {
    ctx.strokeStyle = s.ledge.edge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, topY + 1, LEDGE_W - 2, LEDGE_H - 2);
  }
  noGlow(ctx);
}

// ---------- Backdrop ----------

function drawShaft(ctx: Ctx, cache: AscentRenderCache, s: AscentSkin, camY: number, sy: (alt: number) => number) {
  if (s.backdrop === "tunnel") {
    // Gradient and converging verticals: painted once, fixed.
    if (!cache.tunnelBack) {
      const back = offscreen(W, H);
      const b = back.getContext("2d");
      if (b) {
        const grad = b.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, s.shaft.bgTop ?? s.shaft.bg);
        grad.addColorStop(1, s.shaft.bg);
        b.fillStyle = grad;
        b.fillRect(0, 0, W, H);
        b.strokeStyle = s.shaft.line;
        b.lineWidth = 1;
        const vx = W / 2;
        for (let x = LEFT_X; x <= RIGHT_X; x += 34) {
          b.beginPath();
          b.moveTo(vx + (x - vx) * 0.35, 0);
          b.lineTo(x, H);
          b.stroke();
        }
      }
      cache.tunnelBack = back;
    }
    // Horizontals every 40 px: painted once on a taller canvas and moved at half the camera speed.
    if (!cache.tunnelRows) {
      const rows = offscreen(W, H + 40);
      const r = rows.getContext("2d");
      if (r) {
        r.strokeStyle = s.shaft.line;
        r.lineWidth = 1;
        for (let y = 0.5; y < H + 40; y += 40) {
          r.globalAlpha = 0.35 + 0.65 * Math.min(1, y / H);
          r.beginPath();
          r.moveTo(LEFT_X, y);
          r.lineTo(RIGHT_X, y);
          r.stroke();
        }
      }
      cache.tunnelRows = rows;
    }
    ctx.drawImage(cache.tunnelBack, 0, 0);
    const off = (((camY * 0.5) % 40) + 40) % 40;
    ctx.drawImage(cache.tunnelRows, 0, off - 40);
    return;
  }
  ctx.fillStyle = s.shaft.bg;
  ctx.fillRect(0, 0, W, H);
  // A mark every 10 m (100 px); classic labels every 50 m.
  for (let alt = Math.max(0, Math.ceil(camY / 100) * 100); alt < camY + H; alt += 100) {
    const y = sy(alt);
    if (s.backdrop === "altitude") {
      ctx.fillStyle = s.shaft.line;
      ctx.fillRect(LEFT_X, y, RIGHT_X - LEFT_X, 1);
      if (alt % 500 === 0 && alt > 0) {
        ctx.fillStyle = s.shaft.label;
        ctx.font = font(8);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(`${alt / PX_PER_POINT} m`, LEFT_X + 8, y - 6);
      }
    } else {
      ctx.fillStyle = s.shaft.line;
      ctx.fillRect(LEFT_X, y, 8, 4);
      ctx.fillRect(RIGHT_X - 8, y, 8, 4);
    }
  }
}

// ---------- Entities ----------

function drawOrb(ctx: Ctx, s: AscentSkin, fx: AscentFx, x: number, y: number, clock: number) {
  if (s.pixel) {
    // 3×3 cross alternating F3/F2 at 2 Hz (static with reduced motion).
    const on = fx.reducedMotion || Math.floor(clock * 4) % 2 === 0;
    blocks(ctx, [".X.", "XXX", ".X."], x - 6, y - 6, 4, { X: on ? s.orb.fill : (s.orb.blink ?? s.orb.fill) });
    return;
  }
  if (s.orb.halo) {
    const r = fx.reducedMotion ? 14 : 14 + 3 * Math.sin(clock * 4);
    ctx.fillStyle = s.orb.halo;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  glow(ctx, s, fx.glowScale, s.orb.fill, 12);
  ctx.fillStyle = s.orb.fill;
  ctx.beginPath();
  ctx.arc(x, y, ORB_R, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = s.orb.core;
  ctx.beginPath();
  ctx.arc(x - 2, y - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawDrone(ctx: Ctx, s: AscentSkin, fx: AscentFx, x: number, y: number, vx: number, clock: number) {
  if (s.pixel) {
    // 5×5 ring of blocks with an F0 hub and four diagonal tips.
    blocks(ctx, ["X...X", ".XXX.", ".XoX.", ".XXX.", "X...X"], x - 10, y - 10, 4, { X: s.drone.fill, o: s.drone.hub });
    return;
  }
  if (s.trail) {
    for (let i = 3; i >= 1; i--) {
      ctx.globalAlpha = 0.12 * (4 - i);
      ctx.fillStyle = s.drone.fill;
      ctx.beginPath();
      ctx.arc(x - Math.sign(vx) * i * 9, y, DRONE_R - i, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  glow(ctx, s, fx.glowScale, s.drone.fill, 12);
  ctx.fillStyle = s.drone.fill;
  ctx.beginPath();
  ctx.arc(x, y, DRONE_R, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  const a = (fx.reducedMotion ? 0 : clock * 9) + Math.PI / 4;
  ctx.strokeStyle = s.drone.blade;
  ctx.lineWidth = 2;
  for (const d of [a, a + Math.PI / 2]) {
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(d) * 13, y - Math.sin(d) * 13);
    ctx.lineTo(x + Math.cos(d) * 13, y + Math.sin(d) * 13);
    ctx.stroke();
  }
  ctx.fillStyle = s.drone.hub;
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
}

/** Retro sprite of the spark: 16×24 (4×6 blocks of F3, 2×2 F2 core) with a one-block F0 outline. */
const RETRO_SPARK = [".oooo.", "ooXXoo", "oXXXXo", "oXccXo", "oXccXo", "oXXXXo", "ooXXoo", ".oooo."];

/** Draws the spark with its left edge at `x` and its feet at screen `feetY`. */
function drawSpark(ctx: Ctx, s: AscentSkin, g: number, x: number, feetY: number, alpha = 1) {
  ctx.globalAlpha = alpha;
  if (s.pixel) {
    blocks(ctx, RETRO_SPARK, x - 4, feetY - 24 - 4, 4, { X: s.player.body, c: s.player.core, o: s.player.outline });
    ctx.globalAlpha = 1;
    return;
  }
  const cx = x + PLAYER_W / 2;
  const cy = feetY - PLAYER_H / 2;
  ctx.fillStyle = s.player.outline;
  diamond(ctx, cx, cy, PLAYER_W + 4, PLAYER_H + 4);
  ctx.fill();
  glow(ctx, s, g, s.player.glow ?? s.player.body, 16);
  ctx.fillStyle = s.player.body;
  diamond(ctx, cx, cy, PLAYER_W, PLAYER_H);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = s.player.core;
  diamond(ctx, cx, cy, 6, 9);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawTrail(ctx: Ctx, s: AscentSkin, trail: readonly TrailPoint[], sy: (alt: number) => number) {
  const n = trail.length;
  ctx.fillStyle = s.player.trail ?? s.player.body;
  for (let i = 0; i < n; i++) {
    // Oldest first: smaller and fainter.
    const age = n - i; // 1 = newest
    ctx.globalAlpha = 0.5 * (1 - age / (n + 1));
    const p = trail[i];
    diamond(ctx, p.x + PLAYER_W / 2, sy(p.y) - PLAYER_H / 2, 12 - age, 16 - age);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The spark coming apart into sparks during the 1 s "dying" phase. */
function drawBurst(ctx: Ctx, s: AscentSkin, fx: AscentFx, x: number, feetY: number, progress: number, snap: (v: number) => number) {
  const cx = x + PLAYER_W / 2;
  const cy = feetY - PLAYER_H / 2;
  if (fx.reducedMotion) {
    // No flying pieces: the spark just fades out.
    drawSpark(ctx, s, fx.glowScale, x, feetY, 1 - progress);
    return;
  }
  drawSpark(ctx, s, fx.glowScale, x, feetY, Math.max(0, 1 - progress * 3));
  const count = 14;
  const size = s.pixel ? 4 : 3;
  ctx.globalAlpha = Math.max(0, 1 - progress);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.2;
    const dist = (20 + (i % 4) * 14) * progress + 4;
    const px = snap(cx + Math.cos(angle) * dist);
    const py = snap(cy + Math.sin(angle) * dist + 30 * progress * progress);
    ctx.fillStyle = i % 3 === 0 ? s.player.core : s.player.body;
    ctx.fillRect(px - size / 2, py - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
}

function drawTide(ctx: Ctx, cache: AscentRenderCache, s: AscentSkin, fx: AscentFx, top: number, clock: number, camY: number) {
  if (top >= H + 8) return;
  if (s.pixel) {
    // Checkerboard of 4 px blocks: 50 % in the first 16 px, 75 % below; stepped F3 crest.
    if (!cache.patterns) cache.patterns = { checker: tidePattern(ctx, s, false), dense: tidePattern(ctx, s, true) };
    const y0 = Math.max(top, 0);
    // Patterns anchored to the world (altitude 0), so the dither does not crawl as the tide rises.
    const anchor = (((H + camY) % 8) + 8) % 8;
    ctx.save();
    ctx.translate(0, anchor);
    ctx.fillStyle = cache.patterns.checker ?? s.tide.dither ?? s.tide.edge;
    ctx.fillRect(0, y0 - anchor, W, Math.max(0, Math.min(top + 16, H) - y0));
    if (top + 16 < H) {
      ctx.fillStyle = cache.patterns.dense ?? s.tide.dither ?? s.tide.edge;
      ctx.fillRect(0, Math.max(top + 16, 0) - anchor, W, H - Math.max(top + 16, 0));
    }
    ctx.restore();
    ctx.fillStyle = s.tide.edge;
    for (let x = 0; x < W; x += 4) ctx.fillRect(x, top - 4 + ((x / 4) % 8 < 4 ? 0 : 4), 4, 4);
    return;
  }
  const phase = fx.reducedMotion ? 0 : clock * 4;
  const wave = (x: number) => top + Math.sin(x / 18 + phase) * 3;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, wave(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  if (s.tide.fillBottom) {
    const grad = ctx.createLinearGradient(0, top, 0, Math.max(top + 1, H));
    grad.addColorStop(0, s.tide.fill);
    grad.addColorStop(1, s.tide.fillBottom);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = s.tide.fill;
  }
  ctx.fill();
  if (!s.tide.fillBottom) {
    // classic: dark stripes every 6 px.
    ctx.fillStyle = "rgba(10,10,15,0.35)";
    for (let y = Math.max(top + 8, 0); y < H; y += 6) ctx.fillRect(0, y, W, 2);
  }
  glow(ctx, s, fx.glowScale, s.tide.edge, 24);
  ctx.strokeStyle = s.tide.edge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 6) {
    if (x) ctx.lineTo(x, wave(x));
    else ctx.moveTo(x, wave(x));
  }
  ctx.stroke();
  noGlow(ctx);
  ctx.strokeStyle = s.tide.crest;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 6) {
    if (x) ctx.lineTo(x, wave(x) - 1);
    else ctx.moveTo(x, wave(x) - 1);
  }
  ctx.stroke();
}

function tidePattern(ctx: Ctx, s: AscentSkin, dense: boolean): CanvasPattern | null {
  const tile = offscreen(8, 8);
  const t = tile.getContext("2d");
  if (!t) return null;
  t.fillStyle = s.tide.fill;
  t.fillRect(0, 0, 8, 8);
  t.fillStyle = s.tide.dither ?? s.tide.edge;
  t.fillRect(0, 0, 4, 4);
  t.fillRect(4, 4, 4, 4);
  if (dense) t.fillRect(4, 0, 4, 4);
  return ctx.createPattern(tile, "repeat");
}

// ---------- HUD and banners ----------

/** Height of the HUD band: HUD_H grown with hud-scale, so the magnified texts never overlap. */
export const hudHeightFor = (hudScale: number) => Math.round(HUD_H * Math.max(1, hudScale));

/** Largest HUD font (at the maximum hud-scale), keeps the two-row layout inside the band. */
const MAX_HUD_FONT = 22;

export type HudItem = { text: string; role: "label" | "value" | "meters" | "level"; x: number; y: number; align: "left" | "center" | "right"; size: number };

/**
 * Pure layout of the canvas HUD for `measure(text, fontPx)` (text width in px). One row when it
 * fits ("PUNTOS 000000 · 123 m · NV 01"); magnified (phones), labels on the first row and values
 * on the second, each shrunk to fit its half. Tested at the maximum hud-scale.
 */
export function layoutAscentHud(score: number, meters: number, level: number, scale: number, measure: (text: string, px: number) => number): HudItem[] {
  const bandH = hudHeightFor(scale);
  const size = Math.min(10 * Math.max(1, scale), MAX_HUD_FONT);
  const margin = 12;
  const gap = 14;
  const label = "PUNTOS";
  const value = String(score).padStart(6, "0");
  const m = `${meters} m`;
  const nv = `NV ${String(level).padStart(2, "0")}`;
  const space = measure(" ", size);
  const wLabel = measure(label, size);
  const wValue = measure(value, size);
  const wM = measure(m, size);
  const wNv = measure(nv, size);

  if (wLabel + space + wValue + gap + wM + gap + wNv <= W - 2 * margin) {
    const y = bandH / 2 + 1;
    const valueX = margin + wLabel + space;
    const left = valueX + wValue;
    const right = W - margin - wNv;
    return [
      { text: label, role: "label", x: margin, y, align: "left", size },
      { text: value, role: "value", x: valueX, y, align: "left", size },
      { text: m, role: "meters", x: (left + right) / 2, y, align: "center", size },
      { text: nv, role: "level", x: W - margin, y, align: "right", size },
    ];
  }
  const y1 = bandH * 0.3 + 1;
  const y2 = bandH * 0.68 + 1;
  const half = (W - 2 * margin - gap) / 2;
  const fit = (text: string) => {
    const w = measure(text, size);
    return w <= half ? size : Math.max(6, Math.floor((size * half) / w));
  };
  return [
    { text: label, role: "label", x: margin, y: y1, align: "left", size: fit(label) },
    { text: nv, role: "level", x: W - margin, y: y1, align: "right", size: fit(nv) },
    { text: value, role: "value", x: margin, y: y2, align: "left", size: fit(value) },
    { text: m, role: "meters", x: W - margin, y: y2, align: "right", size: fit(m) },
  ];
}

function paintHud(ctx: Ctx, s: AscentSkin, g: number, score: number, meters: number, level: number, scale: number) {
  const bandH = hudHeightFor(scale);
  ctx.fillStyle = s.hud.bg;
  ctx.fillRect(0, 0, W, bandH);
  const rule = s.pixel ? 4 : 1;
  ctx.fillStyle = s.hud.rule;
  ctx.fillRect(0, bandH - rule, W, rule);

  const measure = (text: string, px: number) => {
    ctx.font = font(px);
    return ctx.measureText(text).width;
  };
  const hudGlow = s.glow ? 8 : 0;
  ctx.textBaseline = "middle";
  for (const item of layoutAscentHud(score, meters, level, scale, measure)) {
    const color = s.hud[item.role];
    ctx.font = font(item.size);
    ctx.textAlign = item.align;
    glow(ctx, s, g, color, hudGlow);
    ctx.fillStyle = color;
    ctx.fillText(item.text, item.x, item.y);
    noGlow(ctx);
  }
  ctx.textBaseline = "alphabetic";
}

/** The HUD is painted on an offscreen canvas and only redrawn when its texts or scale change. */
function drawHud(ctx: Ctx, cache: AscentRenderCache, s: AscentSkin, fx: AscentFx, state: AscentState) {
  const { score, level } = ascentStats(state);
  const meters = Math.floor(state.maxAltitude / PX_PER_POINT);
  const key = `${score}|${meters}|${level}|${fx.hudScale}`;
  if (cache.hud?.key !== key) {
    const canvas = cache.hud?.canvas ?? offscreen(W, hudHeightFor(fx.hudScale));
    const bandH = hudHeightFor(fx.hudScale);
    if (canvas.height !== bandH) canvas.height = bandH;
    const hctx = canvas.getContext("2d");
    if (hctx) {
      hctx.clearRect(0, 0, W, canvas.height);
      paintHud(hctx, s, fx.glowScale, score, meters, level, fx.hudScale);
    }
    cache.hud = { key, canvas };
  }
  ctx.drawImage(cache.hud.canvas, 0, 0);
}

/** Banner text never goes past the shaft (between the walls), with an 8 px margin per side. */
export const BANNER_MAX_W = RIGHT_X - LEFT_X - 16;
/** Translucent panel behind the banner rows: the shaft width minus 4 px per side. */
const BANNER_PANEL_X = LEFT_X + 4;
const BANNER_PANEL_W = RIGHT_X - LEFT_X - 8;
const BANNER_PANEL_PAD = 6;

export type BannerRow = { text: string; color: string; size: number; y: number; blur: number };
export type BannerLayout = { rows: BannerRow[]; panel: { x: number; y: number; w: number; h: number } };
export type BannerSubtitle = { text: string; color: string; px: number };

/** Splits `text` into lines (by words) that fit `maxWidth` at `px`. */
function wrapLines(text: string, px: number, maxWidth: number, measure: (text: string, px: number) => number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next, px) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Largest size ≤ `px` (and ≥ 6) at which `text` fits `maxWidth`. */
function fitSize(text: string, px: number, maxWidth: number, measure: (text: string, px: number) => number): number {
  const width = measure(text, px);
  return width <= maxWidth ? px : Math.max(6, Math.floor((px * maxWidth) / width));
}

/**
 * Pure layout of a banner (title plus subtitle lines) centered at `midY`, for
 * `measure(text, fontPx)`: every row fits BANNER_MAX_W (the subtitles wrap by words, a single
 * word or the title shrinks), and the panel spans the shaft and wraps every row. Rows give the
 * vertical center of their text. Tested at every hud-scale.
 */
export function layoutAscentBanner(
  title: string,
  titleColor: string,
  titlePx: number,
  subtitles: readonly BannerSubtitle[],
  hudScaleValue: number,
  midY: number,
  measure: (text: string, px: number) => number,
): BannerLayout {
  const scale = Math.max(1, hudScaleValue);
  // Each row takes a band of its font size × 2.
  const rows: { text: string; color: string; size: number; band: number; blur: number }[] = [];
  const tSize = fitSize(title, titlePx * Math.min(scale, 1.8), BANNER_MAX_W, measure);
  rows.push({ text: title, color: titleColor, size: tSize, band: tSize * 2, blur: 16 });
  for (const sub of subtitles) {
    if (!sub.text) continue;
    const px = sub.px * Math.min(scale, 2.2);
    for (const line of wrapLines(sub.text, px, BANNER_MAX_W, measure)) {
      const size = fitSize(line, px, BANNER_MAX_W, measure);
      rows.push({ text: line, color: sub.color, size, band: px * 2, blur: 0 });
    }
  }
  const total = rows.reduce((sum, r) => sum + r.band, 0);
  let y = midY - total / 2;
  const out: BannerRow[] = [];
  for (const r of rows) {
    out.push({ text: r.text, color: r.color, size: r.size, y: y + r.band / 2, blur: r.blur });
    y += r.band;
  }
  return {
    rows: out,
    panel: { x: BANNER_PANEL_X, y: midY - total / 2 - BANNER_PANEL_PAD, w: BANNER_PANEL_W, h: total + 2 * BANNER_PANEL_PAD },
  };
}

function bannerText(ctx: Ctx, s: AscentSkin, g: number, str: string, y: number, color: string, blur: number) {
  if (s.banner.shadow) {
    ctx.fillStyle = s.banner.shadow;
    ctx.fillText(str, W / 2 + (s.pixel ? 4 : 2), y + (s.pixel ? 4 : 2));
  }
  glow(ctx, s, g, color, blur);
  ctx.fillStyle = color;
  ctx.fillText(str, W / 2, y);
  noGlow(ctx);
}

/** Title plus one or more subtitle lines, centered at `midY` over a translucent panel inside the shaft. */
function drawBanner(ctx: Ctx, s: AscentSkin, fx: AscentFx, title: string, titleColor: string, titlePx: number, subtitles: readonly BannerSubtitle[], midY: number) {
  const measure = (text: string, px: number) => {
    ctx.font = font(px);
    return ctx.measureText(text).width;
  };
  const { rows, panel } = layoutAscentBanner(title, titleColor, titlePx, subtitles, fx.hudScale, midY, measure);
  const px = s.pixel;
  const snap = px ? (v: number) => Math.round(v / px) * px : (v: number) => v;
  ctx.fillStyle = s.banner.panel;
  ctx.fillRect(panel.x, snap(panel.y), panel.w, snap(panel.h));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const row of rows) {
    ctx.font = font(row.size);
    bannerText(ctx, s, fx.glowScale, row.text, row.y, row.color, row.blur);
  }
  ctx.textBaseline = "alphabetic";
}

/** "×N" next to the spark, on its shaft side (right of it on the left half, left of it on the right half). */
function drawChain(ctx: Ctx, s: AscentSkin, fx: AscentFx, chain: number, playerX: number, y: number) {
  const size = Math.min(10 * Math.max(1, fx.hudScale), 20);
  const str = `×${chain}`;
  ctx.font = font(size);
  ctx.textBaseline = "alphabetic";
  const width = ctx.measureText(str).width;
  const onLeft = playerX + PLAYER_W / 2 < W / 2;
  const x = onLeft ? playerX + PLAYER_W + 6 : playerX - 6 - width;
  const tx = Math.min(Math.max(x, LEFT_X + 4), RIGHT_X - 4 - width);
  ctx.textAlign = "left";
  if (s.pixel && s.banner.shadow) {
    ctx.fillStyle = s.banner.shadow;
    ctx.fillText(str, tx + 2, y + 2);
  }
  glow(ctx, s, fx.glowScale, s.chain, 8);
  ctx.fillStyle = s.chain;
  ctx.fillText(str, tx, y);
  noGlow(ctx);
}

// ---------- Scene ----------

export function renderAscent(ctx: Ctx, state: AscentState, skin: AscentSkin, fx: AscentFx, cache: AscentRenderCache) {
  syncCache(cache, skin, fx.glowScale);
  const s = skin;
  const px = s.pixel;
  const snap = px ? (v: number) => Math.round(v / px) * px : (v: number) => v;
  // retro: the camera moves on the 4 px grid (drawing only; the engine is never rounded).
  const camY = px ? Math.round(state.cameraY / px) * px : state.cameraY;
  const sy = (alt: number) => H - (alt - camY);

  ctx.save();
  ctx.imageSmoothingEnabled = !px;
  noGlow(ctx);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  drawShaft(ctx, cache, s, camY, sy);

  // Walls: every segment index on screen; below the base (k < 0) the walls are normal.
  const clock = state.clock;
  const kMin = Math.floor(camY / SEGMENT_H);
  const kMax = Math.floor((camY + H) / SEGMENT_H);
  const segs = new Map(state.segments.map((seg) => [seg.index, seg]));
  for (let k = kMin; k <= kMax; k++) {
    const seg = segs.get(k);
    const y = sy((k + 1) * SEGMENT_H);
    for (const side of ["left", "right"] as const) {
      const kind: WallKind = k < 0 || !seg ? "normal" : seg[side];
      drawWall(ctx, cache, s, fx, side, y, kind, seg && kind === "shock" ? shockStateOf(seg, clock) : "off", clock);
    }
    if (seg?.ledge) drawLedge(ctx, s, fx.glowScale, seg.ledge, snap(sy(ledgeTopOf(k))));
  }

  // The base: a floor slab under altitude 0.
  const baseY = sy(0);
  if (baseY < H) {
    ctx.fillStyle = s.wall.fill;
    ctx.fillRect(LEFT_X, baseY, RIGHT_X - LEFT_X, H - baseY);
    ctx.fillStyle = s.wall.edge;
    ctx.fillRect(LEFT_X, baseY, RIGHT_X - LEFT_X, px ? 4 : 3);
  }

  for (const o of state.orbs) {
    const y = sy(o.y);
    if (y > -20 && y < H + 20) drawOrb(ctx, s, fx, snap(o.x), snap(y), clock);
  }
  for (const d of state.drones) {
    const y = sy(d.y);
    if (y > -20 && y < H + 20) drawDrone(ctx, s, fx, snap(d.x), snap(y), d.vx, clock);
  }

  const p = state.player;
  const playerX = snap(p.x);
  const playerFeet = snap(sy(p.y));

  if (state.phase === "dying" || state.phase === "gameover") {
    if (state.phase === "dying") drawBurst(ctx, s, fx, playerX, playerFeet, 1 - state.timer / DYING_TIME, snap);
  } else {
    if (s.trail && fx.trail.length) drawTrail(ctx, s, fx.trail, sy);
    drawSpark(ctx, s, fx.glowScale, playerX, playerFeet);
  }

  drawTide(ctx, cache, s, fx, snap(sy(state.tideY)), clock, camY);

  const hudH = hudHeightFor(fx.hudScale);
  // "×N" from the second quick jump in a row (×1 would show after any single quick jump).
  if (state.chain >= 2 && state.phase === "playing") {
    drawChain(ctx, s, fx, state.chain, playerX, Math.max(hudH + 24, playerFeet - PLAYER_H - 4));
  }

  if (fx.paused && state.phase !== "gameover") {
    ctx.fillStyle = "rgba(10,10,15,0.5)";
    ctx.fillRect(0, hudH, W, H - hudH);
  }

  const midY = hudH + (H - hudH) * 0.42;
  // While paused the pause overlay ("EN PAUSA", CrtScreen) wins: no intro or level banner under it.
  if (state.phase === "intro" && !fx.paused) {
    drawBanner(ctx, s, fx, START_TITLE, s.banner.title, 20, [{ text: START_HINT, color: s.banner.text, px: 8 }], midY);
  } else if (state.phase === "playing" && state.levelBanner > 0 && !fx.paused) {
    drawBanner(ctx, s, fx, `NIVEL ${state.level}`, s.banner.title, 20, [], midY);
  } else if (state.phase === "gameover") {
    ctx.fillStyle = s.banner.overlay;
    ctx.fillRect(0, hudH, W, H - hudH);
    const meters = Math.floor(state.maxAltitude / PX_PER_POINT);
    drawBanner(
      ctx,
      s,
      fx,
      "GAME OVER",
      s.banner.over,
      26,
      [
        { text: state.cause ? DEATH_TEXT[state.cause] : "", color: s.banner.cause, px: 9 },
        { text: `${meters} m · ${state.score} PUNTOS`, color: s.banner.text, px: 8 },
      ],
      midY,
    );
  }

  drawHud(ctx, cache, s, fx, state);

  if (s.scanlines) {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    for (let y = 3; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  }
  ctx.restore();
}
