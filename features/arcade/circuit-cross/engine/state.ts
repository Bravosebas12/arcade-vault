// CIRCUIT CROSS engine (SPEC 15, Estado y funciones): state + rules, injected rng, no DOM.
// stepCross is pure (copies, then advances); advanceCross (SPEC 16) advances in place for the canvas,
// which owns its state, so a frame creates no garbage. The hot paths use for loops, not closures.
import {
  BATTERY_BASE,
  BATTERY_MIN,
  BATTERY_PER_LEVEL,
  BATTERY_POINTS,
  BONUS_TIME,
  BOT_SIZE,
  CELL,
  COLS,
  DELIVERY_POINTS,
  DOCK_COLS,
  DOCK_ROW,
  DOCK_TOLERANCE,
  DYING_TIME,
  HOP_TIME,
  INTRO_TIME,
  LIVES,
  MEDIAN_ROW,
  PACKET_MULTIPLIER,
  ROUND_BONUS,
  ROUND_TIME,
  ROW_POINTS,
  START_COL,
  START_ROW,
  SUBSTEP,
  VEHICLE_MARGIN,
  W,
  isLandRow,
  isRoadRow,
  isStreamRow,
  type DeathCause,
  type Dir,
} from "@/features/arcade/circuit-cross/engine/constants";
import {
  advanceLanes,
  cloneLanes,
  createLanes,
  floatAt,
  isFloatKind,
  laneVelocity,
  supportAt,
  type Lane,
} from "@/features/arcade/circuit-cross/engine/lanes";
import type { GameStats, PadButton } from "@/features/arcade/model/arcade-game";

export type CrossPhase = "intro" | "playing" | "dying" | "round" | "gameover";
/** Presses since the previous step, in order. */
export type CrossInput = { dirs: readonly Dir[] };
export type CrossEvent = "hop" | "bump" | "packet" | "deliver" | "round" | "die";

export type Bot = {
  /** Left edge in px; row is the destination row during a hop. */
  x: number;
  row: number;
  hop: { fromX: number; fromRow: number; t: number } | null;
  /** One press kept during a hop (the last one wins). */
  queued: Dir | null;
  /** Carries the packet. */
  carrying: boolean;
};

export type CrossState = {
  phase: CrossPhase;
  /** s left of intro / dying / round. */
  timer: number;
  /** s of game, for the glitch cycle and animations. */
  clock: number;
  bot: Bot;
  lanes: Lane[];
  /** 4 docks, true = taken. */
  docks: boolean[];
  /** Column of the packet on the median; null when there is none. */
  packetCol: number | null;
  battery: number;
  /** Highest row (lowest index) reached on this trip, for ROW_POINTS. */
  bestRow: number;
  lives: number;
  score: number;
  level: number;
  cause: DeathCause | null;
  /** "+N" of the last delivery while it is shown. */
  bonus: { points: number; timer: number } | null;
  /** Sounds of this step. */
  events: CrossEvent[];
};

/** max(20, 30 − 2 × (level − 1)). */
export function batteryFor(level: number): number {
  return Math.max(BATTERY_MIN, BATTERY_BASE - BATTERY_PER_LEVEL * (level - 1));
}

const startBot = (): Bot => ({ x: START_COL * CELL, row: START_ROW, hop: null, queued: null, carrying: false });
const randomCol = (rng: () => number) => Math.min(COLS - 1, Math.floor(rng() * COLS));
const snapX = (x: number) => Math.min(COLS - 1, Math.max(0, Math.round(x / CELL))) * CELL;
const centerOf = (x: number) => x + CELL / 2;
function laneOf(state: CrossState, row: number): Lane | undefined {
  for (let i = 0; i < state.lanes.length; i++) if (state.lanes[i].row === row) return state.lanes[i];
  return undefined;
}

export function createCrossState(rng: () => number): CrossState {
  return {
    phase: "intro",
    timer: INTRO_TIME,
    clock: 0,
    bot: startBot(),
    lanes: createLanes(rng),
    docks: DOCK_COLS.map(() => false),
    packetCol: randomCol(rng),
    battery: batteryFor(1),
    bestRow: START_ROW,
    lives: LIVES,
    score: 0,
    level: 1,
    cause: null,
    bonus: null,
    events: [],
  };
}

export function crossStats(state: CrossState): GameStats {
  return { score: state.score, lives: state.lives, level: state.level };
}

/** Drawn position of BIT: interpolated during a hop (row may be fractional). */
export function botPosition(bot: Bot): { x: number; row: number } {
  if (!bot.hop) return { x: bot.x, row: bot.row };
  const k = Math.min(1, bot.hop.t / HOP_TIME);
  return { x: bot.hop.fromX + (bot.x - bot.hop.fromX) * k, row: bot.hop.fromRow + (bot.row - bot.hop.fromRow) * k };
}

function newTrip(state: CrossState, rng: () => number) {
  state.bot = startBot();
  state.bestRow = START_ROW;
  state.battery = batteryFor(state.level);
  state.packetCol = randomCol(rng);
  state.cause = null;
}

function die(state: CrossState, cause: DeathCause) {
  state.phase = "dying";
  state.timer = DYING_TIME;
  state.cause = cause;
  state.lives -= 1;
  state.bot.carrying = false;
  state.bot.hop = null;
  state.bot.queued = null;
  state.events.push("die");
}

/** Index of the free dock aligned with BIT's center, or -1. */
function alignedDock(state: CrossState, x: number): number {
  const center = centerOf(x);
  for (let i = 0; i < DOCK_COLS.length; i++) {
    if (!state.docks[i] && Math.abs(center - centerOf(DOCK_COLS[i] * CELL)) <= DOCK_TOLERANCE) return i;
  }
  return -1;
}

function tryHop(state: CrossState, dir: Dir) {
  const bot = state.bot;
  let row = bot.row;
  let x = bot.x;
  const maxX = (COLS - 1) * CELL;
  let blocked = false;

  if (dir === "left" || dir === "right") {
    x += dir === "left" ? -CELL : CELL;
    if (isLandRow(row)) x = Math.round(x / CELL) * CELL;
    blocked = x < 0 || x > maxX;
  } else if (dir === "down") {
    blocked = row >= START_ROW;
    row += 1;
    if (isLandRow(row)) x = snapX(x);
  } else if (row === DOCK_ROW + 1) {
    const dock = alignedDock(state, x);
    blocked = dock < 0;
    row = DOCK_ROW;
    if (!blocked) x = DOCK_COLS[dock] * CELL;
  } else {
    row -= 1;
    if (isLandRow(row)) x = snapX(x);
  }

  if (blocked) {
    state.events.push("bump");
    return;
  }
  bot.hop = { fromX: bot.x, fromRow: bot.row, t: 0 };
  bot.row = row;
  bot.x = x;
  state.events.push("hop");
}

function deliver(state: CrossState, rng: () => number) {
  for (let i = 0; i < DOCK_COLS.length; i++) {
    if (DOCK_COLS[i] * CELL === state.bot.x) {
      state.docks[i] = true;
      break;
    }
  }
  const points = (DELIVERY_POINTS + Math.floor(state.battery) * BATTERY_POINTS) * (state.bot.carrying ? PACKET_MULTIPLIER : 1);
  state.score += points;
  if (state.bonus) {
    state.bonus.points = points;
    state.bonus.timer = BONUS_TIME;
  } else {
    state.bonus = { points, timer: BONUS_TIME };
  }
  state.events.push("deliver");
  newTrip(state, rng);
  if (allDocked(state.docks)) {
    state.score += ROUND_BONUS;
    state.events.push("round");
    state.phase = "round";
    state.timer = ROUND_TIME;
  }
}

function allDocked(docks: readonly boolean[]): boolean {
  for (let i = 0; i < docks.length; i++) if (!docks[i]) return false;
  return true;
}

/** Death in the stream when nothing holds BIT at its center. Returns true when it died. */
function checkStream(state: CrossState): boolean {
  const lane = laneOf(state, state.bot.row);
  if (!lane) return false;
  const center = centerOf(state.bot.x);
  if (supportAt(lane, center, state.clock)) return false;
  const piece = floatAt(lane, center);
  die(state, piece && piece.kind === "glitch" ? "glitch" : "stream");
  return true;
}

function land(state: CrossState, rng: () => number) {
  const bot = state.bot;
  if (bot.row < state.bestRow) {
    state.score += ROW_POINTS * (state.bestRow - bot.row);
    state.bestRow = bot.row;
  }
  if (bot.row === MEDIAN_ROW && state.packetCol !== null && Math.round(bot.x / CELL) === state.packetCol) {
    bot.carrying = true;
    state.packetCol = null;
    state.events.push("packet");
  }
  if (bot.row === DOCK_ROW) deliver(state, rng);
  else if (isStreamRow(bot.row)) checkStream(state);
}

/** BIT's hitbox (25×25 centered in its cell) against the vehicles of the row it is drawn on. */
function hitsVehicle(state: CrossState): boolean {
  const pos = botPosition(state.bot);
  const row = Math.round(pos.row);
  if (!isRoadRow(row)) return false;
  const lane = laneOf(state, row);
  if (!lane) return false;
  const inset = (CELL - BOT_SIZE) / 2;
  const left = pos.x + inset;
  const right = pos.x + CELL - inset;
  for (let i = 0; i < lane.pieces.length; i++) {
    const p = lane.pieces[i];
    if (!isFloatKind(p.kind) && left < p.x + p.len * CELL - VEHICLE_MARGIN && right > p.x + VEHICLE_MARGIN) return true;
  }
  return false;
}

function playingStep(state: CrossState, dirs: readonly Dir[], h: number, rng: () => number) {
  const bot = state.bot;
  for (let i = 0; i < dirs.length; i++) {
    if (bot.hop) bot.queued = dirs[i];
    else tryHop(state, dirs[i]);
  }

  if (bot.hop) {
    bot.hop.t += h;
    if (bot.hop.t >= HOP_TIME) {
      bot.hop = null;
      land(state, rng);
      if (state.phase !== "playing") return;
      if (state.bot.queued) {
        const queued = state.bot.queued;
        state.bot.queued = null;
        tryHop(state, queued);
      }
    }
  } else if (isStreamRow(bot.row)) {
    const lane = laneOf(state, bot.row);
    if (lane) bot.x += laneVelocity(lane, state.level) * h;
    const center = centerOf(bot.x);
    if (center < 0 || center > W) {
      die(state, "edge");
      return;
    }
    if (checkStream(state)) return;
  }

  if (hitsVehicle(state)) {
    die(state, "vehicle");
    return;
  }

  state.battery = Math.max(0, state.battery - h);
  if (state.battery <= 0) die(state, "battery");
}

function substep(state: CrossState, dirs: readonly Dir[], h: number, rng: () => number) {
  state.clock += h;
  advanceLanes(state.lanes, state.level, h);
  if (state.bonus) {
    state.bonus.timer -= h;
    if (state.bonus.timer <= 0) state.bonus = null;
  }

  switch (state.phase) {
    case "intro":
      state.timer -= h;
      if (state.timer <= 0) state.phase = "playing";
      return;
    case "dying":
      state.timer -= h;
      if (state.timer > 0) return;
      if (state.lives > 0) {
        newTrip(state, rng);
        state.phase = "playing";
      } else {
        state.phase = "gameover";
      }
      return;
    case "round":
      state.timer -= h;
      if (state.timer > 0) return;
      state.docks.fill(false);
      state.level += 1;
      state.battery = batteryFor(state.level);
      state.phase = "playing";
      return;
    case "playing":
      playingStep(state, dirs, h, rng);
      return;
    default:
      return;
  }
}

/** Read through a function: substep changes the phase, which TypeScript cannot see. */
const isOver = (state: CrossState) => state.phase === "gameover";

const NO_DIRS: readonly Dir[] = [];

/**
 * Same as stepCross, but changes `state` in place and returns it (SPEC 16): only for the canvas,
 * which is the only owner of its state. Its events are emptied in place at the start of each step.
 */
export function advanceCross(state: CrossState, input: CrossInput, dt: number, rng: () => number): CrossState {
  state.events.length = 0;
  if (state.phase === "gameover") {
    state.clock += dt;
    return state;
  }
  // Presses only count on the first substep, and only while playing.
  let dirs: readonly Dir[] = state.phase === "playing" ? input.dirs : NO_DIRS;
  let remaining = dt;
  while (remaining > 1e-9 && !isOver(state)) {
    const h = Math.min(SUBSTEP, remaining);
    remaining -= h;
    substep(state, dirs, h, rng);
    dirs = NO_DIRS;
  }
  if (remaining > 1e-9) state.clock += remaining;
  return state;
}

/** Advances the game `dt` seconds in substeps of 1/120 s. Never mutates `state`: copies it and calls advanceCross. */
export function stepCross(state: CrossState, input: CrossInput, dt: number, rng: () => number): CrossState {
  const next: CrossState = {
    ...state,
    bot: { ...state.bot, hop: state.bot.hop ? { ...state.bot.hop } : null },
    lanes: state.phase === "gameover" ? state.lanes : cloneLanes(state.lanes),
    docks: [...state.docks],
    bonus: state.bonus ? { ...state.bonus } : null,
    events: [],
  };
  return advanceCross(next, input, dt, rng);
}

/** Keyboard (KeyboardEvent.code) → direction: arrows, WASD, Space = up. */
const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: "up",
  KeyW: "up",
  Space: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};
export function keyToDir(code: string): Dir | null {
  return KEY_DIRS[code] ?? null;
}

/** Virtual gamepad: d-pad in its 4 directions; A and B = up; START and SELECT belong to the player. */
export function padToDir(button: PadButton): Dir | null {
  if (button === "up" || button === "down" || button === "left" || button === "right") return button;
  if (button === "a" || button === "b") return "up";
  return null;
}

/** Drag in CSS px → direction of the dominant axis; shorter than `minPx` is a tap (= up). */
export function swipeToDir(dx: number, dy: number, minPx: number): Dir {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < minPx) return "up";
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}
