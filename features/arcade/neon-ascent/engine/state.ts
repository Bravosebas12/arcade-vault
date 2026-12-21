// Pure game state and rules of NEON ASCENT (SPEC 10, Modelo de datos → Estado y funciones).
// No DOM, clock or Math.random: time comes as `dt` and randomness from the injected `rng`.
import {
  CAMERA_LEAD,
  CHAIN_MAX,
  CHAIN_POINTS,
  DISCARD_BELOW_TIDE,
  DRONE_R,
  DYING_TIME,
  GRAVITY,
  H,
  INTRO_TIME,
  JUMP_BUFFER,
  JUMP_VX,
  JUMP_VY,
  LEDGE_TOP,
  LEDGE_W,
  LEFT_X,
  LEVEL_BANNER,
  LEVEL_HEIGHT,
  MAX_FALL,
  ORB_POINTS,
  ORB_R,
  OTHER_SIDE,
  PLAYER_H,
  PLAYER_W,
  PX_PER_POINT,
  QUICK_WINDOW,
  RIGHT_X,
  SEGMENT_H,
  SHOCK_ON,
  SHOCK_PERIOD,
  SLICK_SLIDE,
  SLIDE_SPEED,
  SUBSTEP,
  TIDE_BASE,
  TIDE_GRACE,
  TIDE_LAG,
  TIDE_MAX,
  TIDE_PER_LEVEL,
  TIDE_START,
  VOID_BOUNCE,
  type DeathCause,
  type Side,
  type WallKind,
} from "@/features/arcade/neon-ascent/engine/constants";
import { findSegment, generateSegment, type Drone, type Orb, type Segment } from "@/features/arcade/neon-ascent/engine/generator";
import type { GameStats, PadButton } from "@/features/arcade/model/arcade-game";

export type { Drone, Orb, Segment } from "@/features/arcade/neon-ascent/engine/generator";

export type AscentPhase = "intro" | "playing" | "dying" | "gameover";
/** Taps and presses since the previous step. */
export type AscentInput = { taps: number };
export type AscentEvent = "jump" | "grab" | "orb" | "level" | "die";

export type Player = {
  /** Left edge. */
  x: number;
  /** Altitude of the feet. */
  y: number;
  vx: number;
  vy: number;
  mode: "cling" | "air";
  /** Wall it clings to, or the one it is flying to. */
  side: Side;
  onLedge: boolean;
  airTime: number;
  clingTime: number;
  /** Seconds left of a stored tap. */
  buffer: number;
};

export type AscentState = {
  phase: AscentPhase;
  /** Seconds left of intro / dying. */
  timer: number;
  /** Seconds of play (from the end of the intro), for cycles and blinking. */
  clock: number;
  /** Seconds left of the "NIVEL N" banner. */
  levelBanner: number;
  player: Player;
  /** Altitude of the bottom edge of the screen. */
  cameraY: number;
  /** Altitude of the top edge of the tide. */
  tideY: number;
  /** Seconds before the tide starts. */
  tideDelay: number;
  /** Visible window plus margin, ordered by index. */
  segments: Segment[];
  drones: Drone[];
  orbs: Orb[];
  nextId: number;
  maxAltitude: number;
  orbBonus: number;
  chainBonus: number;
  chain: number;
  score: number;
  level: number;
  cause: DeathCause | null;
  /** Sounds of this step. */
  events: AscentEvent[];
};

/** x of the player while clinging to `side`. */
export const clingX = (side: Side) => (side === "left" ? LEFT_X : RIGHT_X - PLAYER_W);

/** min(40 + 7 × (level − 1), 140) px/s. */
export function tideSpeedFor(level: number): number {
  return Math.min(TIDE_BASE + TIDE_PER_LEVEL * (level - 1), TIDE_MAX);
}

/** 1 + floor(maxAltitude / 1000): one level every 100 m. */
export function levelFor(maxAltitude: number): number {
  return 1 + Math.floor(Math.max(0, maxAltitude) / LEVEL_HEIGHT);
}

/** On in [1.2, 1.8) of the cycle (clock + shockOffset) mod 1.8. */
export function isShockOn(segment: Segment, clock: number): boolean {
  // The epsilon keeps 1.8 − 0.6 (1.2000000000000002 in floating point) from moving the edge.
  return shockPhase(segment, clock) >= SHOCK_PERIOD - SHOCK_ON - 1e-9;
}

/** Position in the shock cycle, in [0, SHOCK_PERIOD). Warning in [0.8, 1.2), on in [1.2, 1.8). */
export function shockPhase(segment: Segment, clock: number): number {
  const t = (clock + segment.shockOffset) % SHOCK_PERIOD;
  return t < 0 ? t + SHOCK_PERIOD : t;
}

/** The segment covering altitude `y`, if it is in the state. */
export function segmentAt(state: Pick<AscentState, "segments">, y: number): Segment | undefined {
  return findSegment(state.segments, Math.floor(y / SEGMENT_H));
}

/** Wall kind of `side` at altitude `y`; below the base or outside the window it is normal. */
export function wallAt(state: Pick<AscentState, "segments">, side: Side, y: number): WallKind {
  if (y < 0) return "normal";
  return segmentAt(state, y)?.[side] ?? "normal";
}

/** Altitude of the ledge top of segment `index`. */
export const ledgeTopOf = (index: number) => index * SEGMENT_H + LEDGE_TOP;

/** Left edge of a ledge on `side`. */
export const ledgeX = (side: Side) => (side === "left" ? LEFT_X : RIGHT_X - LEDGE_W);

export function ascentStats(state: AscentState): GameStats {
  return { score: state.score, lives: null, level: state.level };
}

/** Appends segments until the top of the world reaches `top`. Mutates the (already copied) state. */
function generateUpTo(s: AscentState, top: number, rng: () => number) {
  let next = s.segments.length ? s.segments[s.segments.length - 1].index + 1 : 0;
  while (next * SEGMENT_H < top) {
    const { segment, drone, orb, patch } = generateSegment(s.segments, next, levelFor(next * SEGMENT_H), rng);
    if (patch) {
      const i = s.segments.findIndex((seg) => seg.index === patch.index);
      if (i >= 0) s.segments[i] = patch;
    }
    s.segments.push(segment);
    if (drone) s.drones.push({ ...drone, id: s.nextId++ });
    if (orb) s.orbs.push({ ...orb, id: s.nextId++ });
    next++;
  }
}

export function createAscentState(rng: () => number): AscentState {
  const s: AscentState = {
    phase: "intro",
    timer: INTRO_TIME,
    clock: 0,
    levelBanner: 0,
    player: {
      x: clingX("left"),
      y: 0,
      vx: 0,
      vy: 0,
      mode: "cling",
      side: "left",
      onLedge: false,
      airTime: 0,
      clingTime: 0,
      buffer: 0,
    },
    cameraY: -CAMERA_LEAD,
    tideY: TIDE_START,
    tideDelay: TIDE_GRACE,
    segments: [],
    drones: [],
    orbs: [],
    nextId: 1,
    maxAltitude: 0,
    orbBonus: 0,
    chainBonus: 0,
    chain: 0,
    score: 0,
    level: 1,
    cause: null,
    events: [],
  };
  generateUpTo(s, s.cameraY + 2 * H, rng);
  return s;
}

function die(s: AscentState, cause: DeathCause) {
  s.phase = "dying";
  s.timer = DYING_TIME;
  s.cause = cause;
  s.events.push("die");
}

/** Jump to the opposite wall from a cling (wall or ledge). */
function jump(s: AscentState) {
  const p = s.player;
  if (p.clingTime <= QUICK_WINDOW) {
    s.chain = Math.min(s.chain + 1, CHAIN_MAX);
    s.chainBonus += CHAIN_POINTS * s.chain;
  } else {
    s.chain = 0;
  }
  p.vx = p.side === "left" ? JUMP_VX : -JUMP_VX;
  p.vy = JUMP_VY;
  p.mode = "air";
  p.side = OTHER_SIDE[p.side];
  p.onLedge = false;
  p.airTime = 0;
  p.buffer = 0;
  s.events.push("jump");
}

/** Cling to `side` (wall or ledge); a stored tap jumps in this same step (a quick jump). */
function grab(s: AscentState, side: Side, onLedge: boolean) {
  const p = s.player;
  p.mode = "cling";
  p.side = side;
  p.x = clingX(side);
  p.vx = 0;
  p.vy = 0;
  p.onLedge = onLedge;
  p.clingTime = 0;
  s.events.push("grab");
  if (p.buffer > 0) jump(s);
}

/** A ledge whose top lies in [low, high] and overlaps the player horizontally. */
function ledgeCrossed(s: AscentState, low: number, high: number): { side: Side; top: number } | null {
  const p = s.player;
  for (let k = Math.floor(low / SEGMENT_H); k <= Math.floor(high / SEGMENT_H); k++) {
    const seg = findSegment(s.segments, k);
    if (!seg?.ledge) continue;
    const top = ledgeTopOf(k);
    if (top < low || top > high) continue;
    const lx = ledgeX(seg.ledge);
    if (p.x < lx + LEDGE_W && p.x + PLAYER_W > lx) return { side: seg.ledge, top };
  }
  return null;
}

const circleHitsPlayer = (p: Player, cx: number, cy: number, r: number) => {
  const nx = Math.max(p.x, Math.min(cx, p.x + PLAYER_W));
  const ny = Math.max(p.y, Math.min(cy, p.y + PLAYER_H));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
};

/** One substep of `h` seconds of the playing phase. */
function substep(s: AscentState, h: number) {
  const p = s.player;
  s.clock += h;

  for (const d of s.drones) {
    d.x += d.vx * h;
    if (d.x < LEFT_X + DRONE_R) {
      d.x = 2 * (LEFT_X + DRONE_R) - d.x;
      d.vx = Math.abs(d.vx);
    } else if (d.x > RIGHT_X - DRONE_R) {
      d.x = 2 * (RIGHT_X - DRONE_R) - d.x;
      d.vx = -Math.abs(d.vx);
    }
  }

  // The wall kind is read at the altitude of the player's center, both to grab and while sliding.
  const center = () => p.y + PLAYER_H / 2;

  if (p.mode === "cling") {
    p.clingTime += h;
    if (!p.onLedge) {
      const seg = segmentAt(s, center());
      const kind = wallAt(s, p.side, center());
      if (kind === "void") {
        p.mode = "air";
        p.vx = 0;
        p.vy = 0;
        p.airTime = 0;
      } else if (kind === "shock" && seg && isShockOn(seg, s.clock)) {
        die(s, "shock");
        return;
      } else {
        const oldY = p.y;
        p.y = Math.max(0, p.y - (kind === "slick" ? SLICK_SLIDE : SLIDE_SPEED) * h);
        const ledge = ledgeCrossed(s, p.y, oldY);
        if (ledge && ledge.side === p.side) {
          p.y = ledge.top;
          p.onLedge = true;
        }
      }
    }
  }

  if (p.mode === "air") {
    p.airTime += h;
    p.buffer = Math.max(0, p.buffer - h);
    const oldY = p.y;
    const vy = Math.max(p.vy - GRAVITY * h, -MAX_FALL);
    // Trapezoid rule: exact for the parabola, so the arc lands ≈126 px higher as designed.
    p.y += ((p.vy + vy) / 2) * h;
    p.vy = vy;
    p.x += p.vx * h;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = Math.max(0, p.vy);
    }

    const ledge = p.vy <= 0 ? ledgeCrossed(s, p.y, oldY) : null;
    if (ledge) {
      p.y = ledge.top;
      grab(s, ledge.side, true);
    } else {
      const eps = 1e-6;
      const wall: Side | null =
        p.x <= LEFT_X + eps && p.vx <= 0 ? "left" : p.x >= RIGHT_X - PLAYER_W - eps && p.vx >= 0 ? "right" : null;
      if (wall) {
        p.x = clingX(wall);
        const seg = segmentAt(s, center());
        const kind = wallAt(s, wall, center());
        if (kind === "void") {
          if (p.vx !== 0) {
            p.vx = -p.vx * VOID_BOUNCE;
            p.side = OTHER_SIDE[wall];
          }
        } else if (kind === "shock" && seg && isShockOn(seg, s.clock)) {
          die(s, "shock");
          return;
        } else {
          grab(s, wall, false);
        }
      }
    }
  }

  s.maxAltitude = Math.max(s.maxAltitude, p.y);
  for (const d of s.drones) {
    if (circleHitsPlayer(p, d.x, d.y, DRONE_R)) {
      die(s, "drone");
      return;
    }
  }

  const before = s.orbs.length;
  s.orbs = s.orbs.filter((o) => !circleHitsPlayer(p, o.x, o.y, ORB_R));
  for (let i = s.orbs.length; i < before; i++) {
    s.orbBonus += ORB_POINTS;
    s.events.push("orb");
  }
}

/** Advances the game by `dt` seconds. Never mutates `state`. */
export function stepAscent(state: AscentState, input: AscentInput, dt: number, rng: () => number): AscentState {
  const s: AscentState = {
    ...state,
    player: { ...state.player },
    segments: [...state.segments],
    drones: state.drones.map((d) => ({ ...d })),
    orbs: [...state.orbs],
    events: [],
  };

  if (s.phase === "gameover") {
    s.clock += dt;
    return s;
  }
  s.levelBanner = Math.max(0, s.levelBanner - dt);

  if (s.phase === "intro") {
    s.timer -= dt;
    if (s.timer <= 0) {
      s.timer = 0;
      s.phase = "playing";
      s.tideDelay = TIDE_GRACE;
    }
    return s;
  }

  if (s.phase === "dying") {
    s.clock += dt;
    s.timer -= dt;
    if (s.timer <= 0) {
      s.timer = 0;
      s.phase = "gameover";
    }
    return s;
  }

  // Playing: taps first, one per tap.
  for (let i = 0; i < input.taps; i++) {
    if (s.player.mode === "cling") jump(s);
    else s.player.buffer = JUMP_BUFFER;
  }

  const n = Math.max(1, Math.ceil(dt / SUBSTEP - 1e-9));
  const h = dt / n;
  for (let i = 0; i < n && s.phase === "playing"; i++) substep(s, h);

  const p = s.player;
  s.maxAltitude = Math.max(s.maxAltitude, p.y);
  s.score = Math.floor(s.maxAltitude / PX_PER_POINT) + s.orbBonus + s.chainBonus;
  const level = levelFor(s.maxAltitude);
  if (level > s.level) {
    s.level = level;
    s.levelBanner = LEVEL_BANNER;
    s.events.push("level");
  }

  s.cameraY = Math.max(s.cameraY, p.y - CAMERA_LEAD);
  if (s.tideDelay > 0) {
    s.tideDelay = Math.max(0, s.tideDelay - dt);
  } else {
    s.tideY += tideSpeedFor(s.level) * dt;
  }
  s.tideY = Math.max(s.tideY, s.cameraY - TIDE_LAG);

  if (s.phase === "playing") {
    if (p.y <= s.tideY) die(s, "tide");
    else if (p.y + PLAYER_H < s.cameraY) die(s, "fall");
  }

  generateUpTo(s, s.cameraY + 2 * H, rng);
  const floor = s.tideY - DISCARD_BELOW_TIDE;
  s.segments = s.segments.filter((seg) => (seg.index + 1) * SEGMENT_H >= floor);
  s.drones = s.drones.filter((d) => d.y >= floor);
  s.orbs = s.orbs.filter((o) => o.y >= floor);
  return s;
}

/**
 * Taps produced by a virtual pad button: ↑, A and B jump; ← and → jump only if they point to the
 * opposite wall while clinging, or (in the air) to the wall the player is flying to, where the tap
 * goes to the buffer; ↓, START and SELECT never jump.
 */
export function padToTaps(button: PadButton, player: Pick<Player, "mode" | "side">): number {
  if (button === "up" || button === "a" || button === "b") return 1;
  if (button === "left" || button === "right") {
    const target: Side = button;
    const towards = player.mode === "cling" ? OTHER_SIDE[player.side] : player.side;
    return target === towards ? 1 : 0;
  }
  return 0;
}

/** Keyboard (KeyboardEvent.code) → pad button: Space/↑/W jump, ←/A and →/D point to a wall. */
const KEY_BUTTONS: Record<string, PadButton> = {
  Space: "up",
  ArrowUp: "up",
  KeyW: "up",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

/** Taps produced by a key press (KeyboardEvent.code), with the same ←/→ rule as the pad. */
export function keyToTaps(code: string, player: Pick<Player, "mode" | "side">): number {
  const button = KEY_BUTTONS[code];
  return button ? padToTaps(button, player) : 0;
}
