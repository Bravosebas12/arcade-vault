import { describe, expect, it } from "vitest";
import { createRng } from "@/features/arcade/lib/rng";
import { CELL, GLITCH_CYCLE, W } from "@/features/arcade/circuit-cross/engine/constants";
import {
  LANE_SPECS,
  advanceLanes,
  createLanes,
  glitchState,
  isFloatKind,
  speedFactor,
  supportAt,
  type Lane,
} from "@/features/arcade/circuit-cross/engine/lanes";

/** Gaps (in cells) between consecutive pieces of a lane spec, wrap included. */
const gapsOf = (row: number) => LANE_SPECS.find((s) => s.row === row)!.slots.map((s) => s.gap);

describe("lane table", () => {
  it("has 5 stream lanes and 6 highway lanes with alternating directions", () => {
    expect(LANE_SPECS.map((s) => s.row)).toEqual([1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12]);
    for (const rows of [[1, 2, 3, 4, 5], [7, 8, 9, 10, 11, 12]]) {
      const dirs = rows.map((r) => LANE_SPECS.find((s) => s.row === r)!.dir);
      for (let i = 1; i < dirs.length; i++) expect(dirs[i]).toBe(-dirs[i - 1]);
    }
  });

  it("every period is at least 15 cells and leaves room for each piece to wrap unseen", () => {
    for (const lane of createLanes(createRng(1))) {
      expect(lane.period).toBeGreaterThanOrEqual(15 * CELL);
      for (const p of lane.pieces) expect(lane.period).toBeGreaterThanOrEqual(W + p.len * CELL);
    }
  });

  it("stream gaps are 2-3 cells and floating pieces are at least 2 cells long", () => {
    for (const row of [1, 2, 3, 4, 5]) {
      for (const gap of gapsOf(row)) expect([2, 3]).toContain(gap);
      for (const slot of LANE_SPECS.find((s) => s.row === row)!.slots) {
        expect(isFloatKind(slot.kind)).toBe(true);
        expect(slot.len).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("highway gaps are at least 3 cells and only vehicles drive there", () => {
    for (const row of [7, 8, 9, 10, 11, 12]) {
      for (const gap of gapsOf(row)) expect(gap).toBeGreaterThanOrEqual(3);
      for (const slot of LANE_SPECS.find((s) => s.row === row)!.slots) expect(isFloatKind(slot.kind)).toBe(false);
    }
  });
});

describe("glitchState", () => {
  const glitch = { kind: "glitch" as const, phase: 0 };
  it("is solid for 3 s, warns for 0.8 s and is gone for 1.2 s", () => {
    expect(glitchState(glitch, 0)).toBe("solid");
    expect(glitchState(glitch, 2.9)).toBe("solid");
    expect(glitchState(glitch, 3.0)).toBe("warn");
    expect(glitchState(glitch, 3.7)).toBe("warn");
    expect(glitchState(glitch, 3.8)).toBe("gone");
    expect(glitchState(glitch, 4.9)).toBe("gone");
    expect(glitchState(glitch, 5.1)).toBe("solid");
  });

  it("barges are always solid", () => {
    expect(glitchState({ kind: "barge", phase: 0 }, 4.5)).toBe("solid");
  });

  it("every glitch lane always has a group that is not gone", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const lanes = createLanes(createRng(seed)).filter((l) => l.pieces.some((p) => p.kind === "glitch"));
      expect(lanes.length).toBe(2);
      for (const lane of lanes) {
        for (let t = 0; t < GLITCH_CYCLE; t += 0.05) {
          expect(lane.pieces.some((p) => glitchState(p, t) !== "gone")).toBe(true);
        }
      }
    }
  });
});

describe("speedFactor", () => {
  it("grows 12 % per level up to double", () => {
    expect(speedFactor(1)).toBe(1);
    expect(speedFactor(9)).toBeCloseTo(1.96);
    expect(speedFactor(20)).toBe(2);
  });
});

describe("advanceLanes", () => {
  it("moves pieces with their lane and brings them back after one period", () => {
    const lanes = createLanes(createRng(5));
    const before = lanes.map((l) => l.pieces.map((p) => p.x));
    const lane = lanes[0];
    advanceLanes(lanes, 1, 0.1);
    expect(lane.pieces[0].x).not.toBeCloseTo(before[0][0]);
    // The rest of a full period at level 1.
    const total = lane.period / lane.speed;
    advanceLanes(lanes, 1, total - 0.1);
    lanes.forEach((l, i) => {
      if (l === lane) l.pieces.forEach((p, j) => expect(p.x).toBeCloseTo(before[i][j], 6));
    });
  });

  it("keeps every piece in its wrap window", () => {
    const lanes = createLanes(createRng(9));
    for (let i = 0; i < 2000; i++) advanceLanes(lanes, 9, 0.05);
    for (const lane of lanes) {
      for (const p of lane.pieces) {
        expect(p.x).toBeGreaterThanOrEqual(-p.len * CELL - 1e-6);
        expect(p.x).toBeLessThan(lane.period - p.len * CELL + 1e-6);
      }
    }
  });
});

describe("supportAt", () => {
  const lane: Lane = {
    row: 2,
    dir: 1,
    speed: 0,
    period: 15 * CELL,
    pieces: [
      { id: 0, x: 0, len: 3, kind: "glitch", phase: 0 },
      { id: 1, x: 200, len: 2, kind: "barge", phase: 0 },
    ],
  };
  it("finds the floating piece under a point, except a gone glitch", () => {
    expect(supportAt(lane, 50, 0)?.id).toBe(0);
    expect(supportAt(lane, 50, 4)).toBeNull();
    expect(supportAt(lane, 230, 4)?.id).toBe(1);
    expect(supportAt(lane, 150, 0)).toBeNull();
  });
});
