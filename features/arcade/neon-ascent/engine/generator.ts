// Wall segment generator of NEON ASCENT (SPEC 10, Modelo de datos → Generador, rules 1–8).
// Pure: the only randomness is the injected `rng`.
import {
  DRONE_BASE,
  DRONE_GAP,
  DRONE_LEVEL,
  DRONE_MAX,
  DRONE_PER_LEVEL,
  DRONE_R,
  DRONE_SPEED_BASE,
  DRONE_SPEED_MAX,
  DRONE_SPEED_PER_LEVEL,
  HAZARD_BASE,
  HAZARD_MAX,
  HAZARD_PER_LEVEL,
  LEDGE_CHANCE,
  LEDGE_MAX_GAP,
  LEFT_X,
  ORB_CHANCE,
  ORB_MARGIN,
  OTHER_SIDE,
  RIGHT_X,
  SAFE_SEGMENTS,
  SEGMENT_H,
  SHOCK_LEVEL,
  SHOCK_PERIOD,
  SLICK_LEVEL,
  VOID_LEVEL,
  type Side,
  type WallKind,
} from "@/features/arcade/neon-ascent/engine/constants";

export type Segment = {
  /** Segment k covers the altitude [80k, 80k + 80). */
  index: number;
  left: WallKind;
  right: WallKind;
  /** Ledge in the upper part of the segment, only on a normal side. */
  ledge: Side | null;
  /** Offset of the shock cycle, in s (0..SHOCK_PERIOD). */
  shockOffset: number;
  /**
   * Whether a drone was born in this segment. Not in the spec's type: rule 6 ("no drone in the
   * 4 previous segments") needs it, and drones themselves move and are dropped independently.
   */
  hasDrone: boolean;
};

export type Drone = { id: number; x: number; y: number; vx: number };
export type Orb = { id: number; x: number; y: number };

export type GeneratedSegment = {
  segment: Segment;
  drone: Drone | null;
  orb: Orb | null;
  /**
   * Rule 5c places a ledge on segment k − 1 or k − 2, which already exist: when it has to be
   * added, `patch` is that previous segment with its new ledge and the caller replaces it.
   */
  patch: Segment | null;
};

/** normal and slick; shock does not count (it depends on time). */
export function isGrabbableKind(kind: WallKind): boolean {
  return kind === "normal" || kind === "slick";
}

/** Chance that each side of a segment is a hazard on `level`. */
export function hazardChanceFor(level: number): number {
  if (level < SLICK_LEVEL) return 0;
  return Math.min(HAZARD_BASE + HAZARD_PER_LEVEL * (level - SLICK_LEVEL), HAZARD_MAX);
}

/** Hazard kinds already unlocked on `level`, in order of appearance. */
export function hazardsFor(level: number): WallKind[] {
  const kinds: WallKind[] = [];
  if (level >= SLICK_LEVEL) kinds.push("slick");
  if (level >= VOID_LEVEL) kinds.push("void");
  if (level >= SHOCK_LEVEL) kinds.push("shock");
  return kinds;
}

/** Chance of a drone per segment on `level` (0 before level 5). */
export function droneChanceFor(level: number): number {
  if (level < DRONE_LEVEL) return 0;
  return Math.min(DRONE_BASE + DRONE_PER_LEVEL * (level - DRONE_LEVEL), DRONE_MAX);
}

/** Horizontal speed of the drones born on `level`. */
export function droneSpeedFor(level: number): number {
  return Math.min(DRONE_SPEED_BASE + DRONE_SPEED_PER_LEVEL * (level - 1), DRONE_SPEED_MAX);
}

/** The segment with this index in `segments` (ordered by index), or undefined. */
export function findSegment(segments: readonly Segment[], index: number): Segment | undefined {
  for (let i = segments.length - 1; i >= 0; i--) {
    const s = segments[i];
    if (s.index === index) return s;
    if (s.index < index) return undefined;
  }
  return undefined;
}

/** Rule 5: a ledge only on a normal side, never right above a void of the same side. */
function canHoldLedge(kinds: Record<Side, WallKind>, below: Segment | undefined, side: Side): boolean {
  return kinds[side] === "normal" && below?.[side] !== "void";
}

export function generateSegment(prev: readonly Segment[], index: number, level: number, rng: () => number): GeneratedSegment {
  const below = findSegment(prev, index - 1);
  const shockOffset = rng() * SHOCK_PERIOD;
  const kinds: Record<Side, WallKind> = { left: "normal", right: "normal" };

  if (index >= SAFE_SEGMENTS) {
    // Hazards: same chance per side, the kind picked evenly among the unlocked ones.
    const chance = hazardChanceFor(level);
    const unlocked = hazardsFor(level);
    for (const side of ["left", "right"] as const) {
      if (unlocked.length && rng() < chance) kinds[side] = unlocked[Math.floor(rng() * unlocked.length)];
    }
    // Rule 2: never two non-grabbable segments in a row on the same side.
    for (const side of ["left", "right"] as const) {
      if (below && !isGrabbableKind(below[side]) && !isGrabbableKind(kinds[side])) kinds[side] = "normal";
    }
    // Rule 3: never both sides non-grabbable in the same segment.
    if (!isGrabbableKind(kinds.left) && !isGrabbableKind(kinds.right)) kinds.right = "normal";
    // Rule 5d (not in the spec, needed because there is no rebound): a ledge stops the slide, so
    // its jump always lands on k + 2 of the other side. If that were a void the player would be
    // stuck on the ledge (the bounce falls past it), so it becomes normal. A shock there is fine:
    // that is what waiting on the ledge is for (rule 5c).
    const twoBelow = findSegment(prev, index - 2);
    for (const side of ["left", "right"] as const) {
      if (kinds[side] === "void" && twoBelow?.ledge === OTHER_SIDE[side]) kinds[side] = "normal";
    }
  }

  // Ledges (rules 5 and 5b).
  let ledge: Side | null = null;
  const candidates = (["left", "right"] as const).filter((side) => canHoldLedge(kinds, below, side));
  const gapFull =
    index >= LEDGE_MAX_GAP &&
    Array.from({ length: LEDGE_MAX_GAP }, (_, i) => findSegment(prev, index - 1 - i)).every((s) => !s || s.ledge === null);
  if (gapFull) {
    if (candidates.length === 0) {
      // Rule 5b must hold even if neither side can take a ledge: turn a side that is not above a
      // void into normal (rule 3 guarantees at least one). It only removes a hazard.
      const free = (["left", "right"] as const).filter((side) => below?.[side] !== "void");
      const side = free.length === 2 ? (rng() < 0.5 ? "left" : "right") : free[0];
      kinds[side] = "normal";
      ledge = side;
    } else {
      ledge = candidates.length === 2 ? (rng() < 0.5 ? "left" : "right") : candidates[0];
    }
  } else if (candidates.length && rng() < LEDGE_CHANCE) {
    ledge = candidates.length === 2 ? (rng() < 0.5 ? "left" : "right") : candidates[0];
  }

  // Rule 5c: a ledge facing every shock, on k − 1 or k − 2 of the other side (the highest one
  // that can hold it). A segment holds one ledge, so a candidate whose ledge is already on the
  // shock's side is skipped; if neither can, the shock becomes slick. Rule 3 leaves at most one
  // shock per segment, so there is at most one patch.
  let patch: Segment | null = null;
  for (const side of ["left", "right"] as const) {
    if (kinds[side] !== "shock") continue;
    const other = OTHER_SIDE[side];
    let found = false;
    for (const k of [index - 1, index - 2]) {
      const seg = findSegment(prev, k);
      if (!seg || !canHoldLedge(seg, findSegment(prev, k - 1), other)) continue;
      if (seg.ledge === other) {
        found = true;
        break;
      }
      if (seg.ledge === null) {
        patch = { ...seg, ledge: other };
        found = true;
        break;
      }
    }
    if (!found) kinds[side] = "slick";
  }

  // Rule 6: a drone only if none in the 4 previous segments.
  let drone: Drone | null = null;
  const droneChance = index >= SAFE_SEGMENTS ? droneChanceFor(level) : 0;
  if (droneChance > 0) {
    const recent = Array.from({ length: DRONE_GAP }, (_, i) => findSegment(prev, index - 1 - i)).some((s) => s?.hasDrone);
    if (!recent && rng() < droneChance) {
      const speed = droneSpeedFor(level);
      const x = LEFT_X + DRONE_R + rng() * (RIGHT_X - LEFT_X - 2 * DRONE_R);
      drone = { id: index, x, y: index * SEGMENT_H + SEGMENT_H / 2, vx: rng() < 0.5 ? -speed : speed };
    }
  }

  // Rule 7: an orb with chance 0.35 in a segment without a drone.
  let orb: Orb | null = null;
  if (!drone && rng() < ORB_CHANCE) {
    const min = LEFT_X + ORB_MARGIN;
    const max = RIGHT_X - ORB_MARGIN;
    orb = { id: index, x: min + rng() * (max - min), y: index * SEGMENT_H + SEGMENT_H / 2 };
  }

  return {
    segment: { index, left: kinds.left, right: kinds.right, ledge, shockOffset, hasDrone: drone !== null },
    drone,
    orb,
    patch,
  };
}
