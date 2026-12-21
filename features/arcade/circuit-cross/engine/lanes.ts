// Lanes of CIRCUIT CROSS (SPEC 15, Carriles): fixed patterns that repeat along a loop.
import {
  CELL,
  GLITCH_CYCLE,
  GLITCH_SOLID,
  GLITCH_WARN,
  SPEED_MAX,
  SPEED_PER_LEVEL,
  type FloatKind,
  type PieceKind,
} from "@/features/arcade/circuit-cross/engine/constants";

export type Piece = {
  id: number;
  /** Left edge in px, kept in [−len × CELL, period − len × CELL). */
  x: number;
  /** Length in cells. */
  len: number;
  kind: PieceKind;
  /** Glitch cycle offset (s); 0 for the rest. */
  phase: number;
};
export type Lane = { row: number; dir: 1 | -1; speed: number; period: number; pieces: Piece[] };

type Slot = { kind: PieceKind; len: number; gap: number };
type LaneSpec = { row: number; dir: 1 | -1; speed: number; slots: Slot[] };

const rep = (n: number, slot: Slot): Slot[] => Array.from({ length: n }, () => slot);

/** The lane table of the spec (speeds at level 1). */
export const LANE_SPECS: readonly LaneSpec[] = [
  { row: 1, dir: -1, speed: 70, slots: [{ kind: "barge", len: 2, gap: 2 }, { kind: "barge", len: 3, gap: 2 }, { kind: "barge", len: 2, gap: 2 }, { kind: "barge", len: 3, gap: 2 }] },
  { row: 2, dir: 1, speed: 55, slots: rep(3, { kind: "glitch", len: 3, gap: 2 }) },
  { row: 3, dir: -1, speed: 75, slots: [{ kind: "barge", len: 4, gap: 2 }, { kind: "barge", len: 4, gap: 2 }, { kind: "barge", len: 3, gap: 2 }] },
  { row: 4, dir: 1, speed: 60, slots: rep(3, { kind: "glitch", len: 2, gap: 3 }) },
  { row: 5, dir: -1, speed: 45, slots: rep(3, { kind: "barge", len: 3, gap: 2 }) },
  { row: 7, dir: 1, speed: 70, slots: [{ kind: "van", len: 2, gap: 4 }, { kind: "truck", len: 3, gap: 6 }] },
  { row: 8, dir: -1, speed: 130, slots: rep(2, { kind: "car", len: 1, gap: 7 }) },
  { row: 9, dir: 1, speed: 50, slots: rep(2, { kind: "truck", len: 3, gap: 5 }) },
  { row: 10, dir: -1, speed: 100, slots: rep(3, { kind: "car", len: 1, gap: 4 }) },
  { row: 11, dir: 1, speed: 80, slots: rep(3, { kind: "van", len: 2, gap: 4 }) },
  { row: 12, dir: -1, speed: 60, slots: rep(4, { kind: "car", len: 1, gap: 3 }) },
];

export const isFloatKind = (kind: PieceKind): kind is FloatKind => kind === "barge" || kind === "glitch";

/** Keeps a piece's x inside its wrap window, so it re-enters from the other side unseen. */
function wrap(x: number, len: number, period: number): number {
  const lo = -len * CELL;
  return lo + ((((x - lo) % period) + period) % period);
}

/** All lanes with a random offset each; glitch groups spread evenly over the cycle. */
export function createLanes(rng: () => number): Lane[] {
  let id = 0;
  return LANE_SPECS.map((spec) => {
    const period = spec.slots.reduce((sum, s) => sum + s.len + s.gap, 0) * CELL;
    const offset = rng() * period;
    const phaseOffset = rng() * GLITCH_CYCLE;
    const glitches = spec.slots.filter((s) => s.kind === "glitch").length;
    let cursor = 0;
    let glitchIndex = 0;
    const pieces = spec.slots.map((slot): Piece => {
      const piece: Piece = {
        id: id++,
        x: wrap(offset + cursor, slot.len, period),
        len: slot.len,
        kind: slot.kind,
        phase: slot.kind === "glitch" ? (glitchIndex++ * GLITCH_CYCLE) / glitches + phaseOffset : 0,
      };
      cursor += (slot.len + slot.gap) * CELL;
      return piece;
    });
    return { row: spec.row, dir: spec.dir, speed: spec.speed, period, pieces };
  });
}

/** min(1 + 0.12 × (level − 1), 2). */
export function speedFactor(level: number): number {
  return Math.min(1 + SPEED_PER_LEVEL * (level - 1), SPEED_MAX);
}

/** Current speed of a lane, in px/s with sign. */
export function laneVelocity(lane: Lane, level: number): number {
  return lane.dir * lane.speed * speedFactor(level);
}

/** Moves every piece (mutates the lanes it is given). */
export function advanceLanes(lanes: Lane[], level: number, dt: number): void {
  for (const lane of lanes) {
    const dx = laneVelocity(lane, level) * dt;
    for (const piece of lane.pieces) piece.x = wrap(piece.x + dx, piece.len, lane.period);
  }
}

export type GlitchState = "solid" | "warn" | "gone";

/** (clock + phase) mod 5: < 3 solid, < 3.8 warning, otherwise gone. Non-glitch pieces are always solid. */
export function glitchState(piece: Pick<Piece, "kind" | "phase">, clock: number): GlitchState {
  if (piece.kind !== "glitch") return "solid";
  const t = (((clock + piece.phase) % GLITCH_CYCLE) + GLITCH_CYCLE) % GLITCH_CYCLE;
  if (t < GLITCH_SOLID) return "solid";
  if (t < GLITCH_SOLID + GLITCH_WARN) return "warn";
  return "gone";
}

/** The floating piece under `centerX`, gone glitches included (to tell "stream" from "glitch"). */
export function floatAt(lane: Lane, centerX: number): Piece | null {
  for (const piece of lane.pieces) {
    if (isFloatKind(piece.kind) && centerX >= piece.x && centerX < piece.x + piece.len * CELL) return piece;
  }
  return null;
}

/** The floating piece that holds BIT at `centerX` (a gone glitch does not). */
export function supportAt(lane: Lane, centerX: number, clock: number): Piece | null {
  const piece = floatAt(lane, centerX);
  return piece && glitchState(piece, clock) !== "gone" ? piece : null;
}

/** Deep copy (the engine never mutates the state it receives). */
export function cloneLanes(lanes: readonly Lane[]): Lane[] {
  return lanes.map((lane) => ({ ...lane, pieces: lane.pieces.map((p) => ({ ...p })) }));
}
