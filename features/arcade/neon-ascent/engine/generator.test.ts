import { describe, expect, it } from "vitest";
import { createRng } from "@/features/arcade/lib/rng";
import {
  DRONE_GAP,
  DRONE_SPEED_MAX,
  LEDGE_MAX_GAP,
  LEFT_X,
  ORB_MARGIN,
  OTHER_SIDE,
  RIGHT_X,
  SEGMENT_H,
  type Side,
  type WallKind,
} from "@/features/arcade/neon-ascent/engine/constants";
import {
  droneChanceFor,
  droneSpeedFor,
  generateSegment,
  hazardChanceFor,
  hazardsFor,
  isGrabbableKind,
  type Drone,
  type Orb,
  type Segment,
} from "@/features/arcade/neon-ascent/engine/generator";
import { levelFor } from "@/features/arcade/neon-ascent/engine/state";

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);
const COUNT = 3000;
const SIDES: readonly Side[] = ["left", "right"];
const FIRST_LEVEL: Record<WallKind, number> = { normal: 1, slick: 2, void: 3, shock: 4 };

/** COUNT segments as the game makes them: each with the level of its altitude, patches applied. */
function world(seed: number) {
  const rng = createRng(seed);
  const segments: Segment[] = [];
  const drones: Drone[] = [];
  const orbs: Orb[] = [];
  for (let k = 0; k < COUNT; k++) {
    const { segment, drone, orb, patch } = generateSegment(segments, k, levelFor(k * SEGMENT_H), rng);
    if (patch) {
      expect(patch.index === k - 1 || patch.index === k - 2).toBe(true);
      segments[patch.index] = patch;
    }
    segments.push(segment);
    if (drone) drones.push(drone);
    if (orb) orbs.push(orb);
  }
  return { segments, drones, orbs };
}

const worlds = SEEDS.map(world);

describe("difficulty tables", () => {
  it("hazard chance per side follows the table", () => {
    expect(hazardChanceFor(1)).toBe(0);
    expect(hazardChanceFor(2)).toBeCloseTo(0.1);
    expect(hazardChanceFor(3)).toBeCloseTo(0.14);
    expect(hazardChanceFor(4)).toBeCloseTo(0.18);
    expect(hazardChanceFor(5)).toBeCloseTo(0.22);
    expect(hazardChanceFor(100)).toBeCloseTo(0.45);
    expect(hazardsFor(1)).toEqual([]);
    expect(hazardsFor(3)).toEqual(["slick", "void"]);
    expect(hazardsFor(9)).toEqual(["slick", "void", "shock"]);
  });

  it("drones from level 5, 102 px/s there and never faster than 150", () => {
    expect(droneChanceFor(4)).toBe(0);
    expect(droneChanceFor(5)).toBeCloseTo(0.08);
    expect(droneChanceFor(6)).toBeCloseTo(0.1);
    expect(droneChanceFor(100)).toBeCloseTo(0.25);
    expect(droneSpeedFor(5)).toBe(102);
    expect(droneSpeedFor(100)).toBe(150);
  });

  it("isGrabbableKind: normal and slick only", () => {
    expect(isGrabbableKind("normal")).toBe(true);
    expect(isGrabbableKind("slick")).toBe(true);
    expect(isGrabbableKind("void")).toBe(false);
    expect(isGrabbableKind("shock")).toBe(false);
  });
});

describe(`generator (${SEEDS.length} seeds × ${COUNT} segments)`, () => {
  it("is deterministic for a seed", () => {
    expect(world(7)).toEqual(world(7));
  });

  it("segments 0–2 are normal on both sides and without drones", () => {
    for (const { segments, drones } of worlds) {
      for (const s of segments.slice(0, 3)) {
        expect([s.left, s.right]).toEqual(["normal", "normal"]);
        expect(s.hasDrone).toBe(false);
      }
      expect(drones.every((d) => d.y >= 3 * SEGMENT_H)).toBe(true);
    }
  });

  it("never two non-grabbable segments in a row on a side, nor both sides in a segment", () => {
    for (const { segments } of worlds) {
      for (let k = 0; k < COUNT; k++) {
        const s = segments[k];
        expect(isGrabbableKind(s.left) || isGrabbableKind(s.right)).toBe(true);
        if (k === 0) continue;
        for (const side of SIDES) {
          expect(isGrabbableKind(segments[k - 1][side]) || isGrabbableKind(s[side])).toBe(true);
        }
      }
    }
  });

  it("no kind appears before its level, nor drones before level 5", () => {
    const seen = new Set<WallKind>();
    for (const { segments, drones } of worlds) {
      for (const s of segments) {
        const level = levelFor(s.index * SEGMENT_H);
        for (const side of SIDES) {
          expect(level).toBeGreaterThanOrEqual(FIRST_LEVEL[s[side]]);
          seen.add(s[side]);
        }
      }
      for (const d of drones) expect(levelFor(Math.floor(d.y / SEGMENT_H) * SEGMENT_H)).toBeGreaterThanOrEqual(5);
    }
    expect([...seen].sort()).toEqual(["normal", "shock", "slick", "void"]);
  });

  it("never more than 4 segments in a row without a ledge", () => {
    for (const { segments } of worlds) {
      let gap = 0;
      for (const s of segments) {
        gap = s.ledge ? 0 : gap + 1;
        expect(gap).toBeLessThanOrEqual(LEDGE_MAX_GAP);
      }
    }
  });

  it("every shock faces a ledge on k − 1 or k − 2 of the other side", () => {
    let shocks = 0;
    for (const { segments } of worlds) {
      for (const s of segments) {
        for (const side of SIDES) {
          if (s[side] !== "shock") continue;
          shocks++;
          const other = OTHER_SIDE[side];
          const faced = [s.index - 1, s.index - 2].some((k) => k >= 0 && segments[k].ledge === other);
          expect(faced).toBe(true);
        }
      }
    }
    expect(shocks).toBeGreaterThan(1000);
  });

  it("ledges only on normal sides and never right above a void of the same side", () => {
    let ledges = 0;
    for (const { segments } of worlds) {
      for (const s of segments) {
        if (!s.ledge) continue;
        ledges++;
        expect(s[s.ledge]).toBe("normal");
        if (s.index > 0) expect(segments[s.index - 1][s.ledge]).not.toBe("void");
      }
    }
    expect(ledges).toBeGreaterThan(SEEDS.length * COUNT * 0.25);
  });

  it("a jump from a ledge (it lands on k + 2 of the other side) never lands on a void", () => {
    for (const { segments } of worlds) {
      for (const s of segments) {
        if (s.ledge && s.index + 2 < COUNT) expect(segments[s.index + 2][OTHER_SIDE[s.ledge]]).not.toBe("void");
      }
    }
  });

  it("drones are at least 4 segments apart, centered in their segment and at most 150 px/s", () => {
    for (const { segments, drones } of worlds) {
      const rows = drones.map((d) => (d.y - SEGMENT_H / 2) / SEGMENT_H);
      for (let i = 0; i < drones.length; i++) {
        expect(Number.isInteger(rows[i])).toBe(true);
        expect(segments[rows[i]].hasDrone).toBe(true);
        expect(Math.abs(drones[i].vx)).toBeLessThanOrEqual(DRONE_SPEED_MAX);
        expect(drones[i].x).toBeGreaterThanOrEqual(LEFT_X);
        expect(drones[i].x).toBeLessThanOrEqual(RIGHT_X);
        if (i > 0) expect(rows[i] - rows[i - 1]).toBeGreaterThan(DRONE_GAP);
      }
      expect(segments.filter((s) => s.hasDrone).length).toBe(drones.length);
    }
  });

  it("orbs sit in the central band and never in a segment with a drone", () => {
    for (const { segments, orbs } of worlds) {
      for (const o of orbs) {
        expect(o.x).toBeGreaterThanOrEqual(LEFT_X + ORB_MARGIN);
        expect(o.x).toBeLessThanOrEqual(RIGHT_X - ORB_MARGIN);
        expect(segments[Math.floor(o.y / SEGMENT_H)].hasDrone).toBe(false);
      }
    }
  });

  it(`reachability: a BFS over grabbable (side, segment) nodes reaches segment ${COUNT - 1}`, () => {
    for (const { segments } of worlds) {
      const grabbable = (side: Side, k: number) => k < COUNT && isGrabbableKind(segments[k][side]);
      const seen = new Set<string>(["left:0"]);
      const queue: [Side, number][] = [["left", 0]];
      let top = 0;
      while (queue.length) {
        const [side, k] = queue.shift()!;
        top = Math.max(top, k);
        for (const next of [k + 1, k + 2]) {
          const other = OTHER_SIDE[side];
          const key = `${other}:${next}`;
          if (grabbable(other, next) && !seen.has(key)) {
            seen.add(key);
            queue.push([other, next]);
          }
        }
      }
      expect(top).toBeGreaterThanOrEqual(COUNT - 2);
    }
  });
});
