import { describe, expect, it } from "vitest";
import { W } from "@/features/arcade/brick-breaker/engine/constants";
import { brickBreakerInput, pointerToLogicalX } from "@/features/arcade/brick-breaker/engine/input";
import { EMPTY_PAD_HELD } from "@/features/arcade/lib/pad-presses";
import type { PadButton, PadHeld } from "@/features/arcade/model/arcade-game";

const NO_KEYS = { left: false, right: false };
const held = (...buttons: PadButton[]): PadHeld => ({ ...EMPTY_PAD_HELD, ...Object.fromEntries(buttons.map((b) => [b, true])) });

describe("brickBreakerInput", () => {
  it("returns the keyboard input unchanged without the gamepad", () => {
    expect(brickBreakerInput(NO_KEYS, EMPTY_PAD_HELD, null)).toEqual({ left: false, right: false, pointerX: null });
    expect(brickBreakerInput({ left: true, right: false }, EMPTY_PAD_HELD, null)).toEqual({ left: true, right: false, pointerX: null });
    expect(brickBreakerInput({ left: false, right: true }, EMPTY_PAD_HELD, 300)).toEqual({ left: false, right: true, pointerX: 300 });
  });

  it("maps the held d-pad ← and → like the arrow keys", () => {
    expect(brickBreakerInput(NO_KEYS, held("left"), null)).toEqual({ left: true, right: false, pointerX: null });
    expect(brickBreakerInput(NO_KEYS, held("right"), null)).toEqual({ left: false, right: true, pointerX: null });
  });

  it("ORs keyboard and gamepad", () => {
    expect(brickBreakerInput({ left: true, right: false }, held("right"), null)).toEqual({ left: true, right: true, pointerX: null });
  });

  it("ignores ↑, ↓, A, B, START and SELECT", () => {
    expect(brickBreakerInput(NO_KEYS, held("up", "down", "a", "b", "start", "select"), null)).toEqual({ left: false, right: false, pointerX: null });
  });
});

describe("pointerToLogicalX", () => {
  it("converts a client x to logical coordinates of the displayed canvas", () => {
    expect(pointerToLogicalX(10 + 181, 10, 362)).toBeCloseTo(W / 2);
    expect(pointerToLogicalX(10, 10, 362)).toBe(0);
    expect(pointerToLogicalX(410, 10, 400)).toBeCloseTo(W);
  });

  it("keeps positions outside the canvas (the engine clamps the paddle to the walls)", () => {
    expect(pointerToLogicalX(0, 10, 400)).toBeCloseTo(-20);
    expect(pointerToLogicalX(500, 10, 400)).toBeCloseTo(980);
  });

  it("returns null for a canvas without width", () => {
    expect(pointerToLogicalX(100, 0, 0)).toBeNull();
  });
});
