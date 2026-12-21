import { describe, expect, it } from "vitest";
import { addPadPress, EMPTY_PAD_PRESSES, padPressDelta } from "@/features/arcade/lib/pad-presses";

describe("pad presses", () => {
  it("starts with every button at 0", () => {
    expect(Object.values(EMPTY_PAD_PRESSES)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("addPadPress counts one press without mutating", () => {
    const once = addPadPress(EMPTY_PAD_PRESSES, "a");
    expect(once.a).toBe(1);
    expect(EMPTY_PAD_PRESSES.a).toBe(0);
    expect(addPadPress(once, "a").a).toBe(2);
  });

  it("padPressDelta gives the presses since the last consumed counters", () => {
    const seen = addPadPress(EMPTY_PAD_PRESSES, "up");
    const current = addPadPress(addPadPress(addPadPress(seen, "up"), "left"), "left");
    expect(padPressDelta(current, seen)).toEqual({ up: 1, down: 0, left: 2, right: 0, a: 0, b: 0, start: 0, select: 0 });
    expect(padPressDelta(current, current)).toEqual(EMPTY_PAD_PRESSES);
  });

  it("padPressDelta is never negative", () => {
    expect(padPressDelta(EMPTY_PAD_PRESSES, addPadPress(EMPTY_PAD_PRESSES, "b")).b).toBe(0);
  });
});
