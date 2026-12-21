import { describe, expect, it } from "vitest";
import { autoRepeatCount } from "@/features/arcade/lib/auto-repeat";

const TIMING = { delay: 0.17, interval: 0.05 };

describe("autoRepeatCount", () => {
  it("does not repeat before the delay", () => {
    expect(autoRepeatCount(0, 0.1, TIMING)).toBe(0);
    expect(autoRepeatCount(0, 0.16, TIMING)).toBe(0);
  });

  it("repeats once when the held time crosses the delay", () => {
    expect(autoRepeatCount(0.1, 0.1, TIMING)).toBe(1);
  });

  it("counts a repeat that lands exactly on the end of the span, despite floating point", () => {
    expect(autoRepeatCount(0.17, 0.05, TIMING)).toBe(1);
    expect(autoRepeatCount(0, 0.17, TIMING)).toBe(1);
  });

  it("sums 17 repeats over 1 s held in 20 frames of 0.05 s (0.17, 0.22, …, 0.97)", () => {
    let held = 0;
    let total = 0;
    for (let i = 0; i < 20; i++) {
      total += autoRepeatCount(held, 0.05, TIMING);
      held += 0.05;
    }
    expect(total).toBe(17);
  });

  it("gives the same total with uneven frames", () => {
    let held = 0;
    let total = 0;
    const frames = [0.016, 0.017, 0.05, 0.033, 0.016, 0.018, ...new Array<number>(17).fill(0.05)];
    for (const dt of frames) {
      total += autoRepeatCount(held, dt, TIMING);
      held += dt;
    }
    // held ≈ 1.0 s → 17 repeats.
    expect(total).toBe(17);
  });

  it("is 0 for dt = 0 and never negative", () => {
    expect(autoRepeatCount(0, 0, TIMING)).toBe(0);
    expect(autoRepeatCount(0.5, 0, TIMING)).toBe(0);
    expect(autoRepeatCount(0.5, -0.1, TIMING)).toBe(0);
  });

  it("follows other timings", () => {
    expect(autoRepeatCount(0, 0.1, { delay: 0.1, interval: 0.05 })).toBe(1);
    expect(autoRepeatCount(0.1, 0.1, { delay: 0.1, interval: 0.05 })).toBe(2);
  });
});
