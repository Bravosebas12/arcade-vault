import { describe, expect, it } from "vitest";
import { addPadPress, EMPTY_PAD_HELD, EMPTY_PAD_PRESSES, padPressDelta, setPadHeld } from "@/features/arcade/lib/pad-presses";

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

  it("starts with no button held", () => {
    expect(Object.values(EMPTY_PAD_HELD)).toEqual([false, false, false, false, false, false, false, false]);
    expect(Object.isFrozen(EMPTY_PAD_HELD)).toBe(true);
  });

  it("setPadHeld holds and releases a button without mutating", () => {
    const down = setPadHeld(EMPTY_PAD_HELD, "left", true);
    expect(down.left).toBe(true);
    expect(EMPTY_PAD_HELD.left).toBe(false);
    const up = setPadHeld(down, "left", false);
    expect(up.left).toBe(false);
    expect(down.left).toBe(true);
  });

  it("setPadHeld returns the same object when nothing changes", () => {
    expect(setPadHeld(EMPTY_PAD_HELD, "a", false)).toBe(EMPTY_PAD_HELD);
    const held = setPadHeld(EMPTY_PAD_HELD, "b", true);
    expect(setPadHeld(held, "b", true)).toBe(held);
  });
});
