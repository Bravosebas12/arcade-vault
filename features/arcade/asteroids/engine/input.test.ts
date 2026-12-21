import { describe, expect, it } from "vitest";
import { SHIP } from "@/features/arcade/asteroids/engine/constants";
import { asteroidsInput } from "@/features/arcade/asteroids/engine/input";
import { createAsteroidsState, stepAsteroids, type Asteroid, type AsteroidsInput } from "@/features/arcade/asteroids/engine/state";
import { EMPTY_PAD_HELD, EMPTY_PAD_PRESSES } from "@/features/arcade/lib/pad-presses";
import { createRng } from "@/features/arcade/lib/rng";
import type { PadButton, PadHeld } from "@/features/arcade/model/arcade-game";

const NO_KEYS: AsteroidsInput = { left: false, right: false, thrust: false, fire: false };
const NO_PRESSES: Record<PadButton, number> = { ...EMPTY_PAD_PRESSES };

const held = (...buttons: PadButton[]): PadHeld => ({ ...EMPTY_PAD_HELD, ...Object.fromEntries(buttons.map((b) => [b, true])) });
const pressed = (counts: Partial<Record<PadButton, number>>): Record<PadButton, number> => ({ ...NO_PRESSES, ...counts });

describe("asteroidsInput", () => {
  it("returns the keyboard input unchanged without the gamepad", () => {
    const cases: AsteroidsInput[] = [
      NO_KEYS,
      { left: true, right: false, thrust: false, fire: false },
      { left: false, right: true, thrust: true, fire: false },
      { left: true, right: true, thrust: true, fire: true },
    ];
    for (const keyboard of cases) expect(asteroidsInput(keyboard, EMPTY_PAD_HELD, NO_PRESSES)).toEqual(keyboard);
  });

  it("maps held buttons: ← left, → right, ↑ and B thrust", () => {
    expect(asteroidsInput(NO_KEYS, held("left"), NO_PRESSES)).toEqual({ ...NO_KEYS, left: true });
    expect(asteroidsInput(NO_KEYS, held("right"), NO_PRESSES)).toEqual({ ...NO_KEYS, right: true });
    expect(asteroidsInput(NO_KEYS, held("up"), NO_PRESSES)).toEqual({ ...NO_KEYS, thrust: true });
    expect(asteroidsInput(NO_KEYS, held("b"), NO_PRESSES)).toEqual({ ...NO_KEYS, thrust: true });
  });

  it("does not fire while A is only held", () => {
    expect(asteroidsInput(NO_KEYS, held("a"), NO_PRESSES)).toEqual(NO_KEYS);
  });

  it("fires once per frame for any number of A presses", () => {
    expect(asteroidsInput(NO_KEYS, EMPTY_PAD_HELD, pressed({ a: 1 })).fire).toBe(true);
    expect(asteroidsInput(NO_KEYS, held("a"), pressed({ a: 3 }))).toEqual({ ...NO_KEYS, fire: true });
  });

  it("counts a quick tap (pressed and released between frames) for one frame", () => {
    expect(asteroidsInput(NO_KEYS, EMPTY_PAD_HELD, pressed({ left: 1 }))).toEqual({ ...NO_KEYS, left: true });
    expect(asteroidsInput(NO_KEYS, EMPTY_PAD_HELD, pressed({ right: 1 }))).toEqual({ ...NO_KEYS, right: true });
    expect(asteroidsInput(NO_KEYS, EMPTY_PAD_HELD, pressed({ b: 1 }))).toEqual({ ...NO_KEYS, thrust: true });
    expect(asteroidsInput(NO_KEYS, EMPTY_PAD_HELD, pressed({ up: 1 }))).toEqual({ ...NO_KEYS, thrust: true });
  });

  it("ignores ↓, START and SELECT", () => {
    expect(asteroidsInput(NO_KEYS, held("down", "start", "select"), pressed({ down: 2, start: 1, select: 1 }))).toEqual(NO_KEYS);
  });

  it("combines keyboard and gamepad", () => {
    expect(asteroidsInput({ ...NO_KEYS, fire: true }, held("left", "b"), NO_PRESSES)).toEqual({ left: true, right: false, thrust: true, fire: true });
  });
});

describe("asteroidsInput with the engine", () => {
  const dt = 1 / 60;
  /** A still asteroid far from the ship, so no collision and the level never ends. */
  const far: Asteroid = { x: 60, y: 60, vx: 0, vy: 0, size: 1, radius: 40, rot: 0, rotSpeed: 0, verts: [[40, 0], [0, 40], [-40, 0]] };
  const fresh = () => ({ ...createAsteroidsState(createRng(11)), asteroids: [far] });

  it("rotates the ship 30 × SHIP.rot / 60 rad in 30 frames with ← held", () => {
    const rng = createRng(3);
    let state = fresh();
    const start = state.ship.angle;
    for (let i = 0; i < 30; i++) state = stepAsteroids(state, asteroidsInput(NO_KEYS, held("left"), NO_PRESSES), dt, rng);
    expect(start - state.ship.angle).toBeCloseTo((30 * SHIP.rot) / 60, 9);
  });

  it("fires one bullet per A press and respects the cooldown", () => {
    const rng = createRng(3);
    let state = stepAsteroids(fresh(), asteroidsInput(NO_KEYS, EMPTY_PAD_HELD, pressed({ a: 1 })), dt, rng);
    expect(state.bullets).toHaveLength(1);
    state = stepAsteroids(state, asteroidsInput(NO_KEYS, EMPTY_PAD_HELD, pressed({ a: 1 })), dt, rng);
    expect(state.bullets).toHaveLength(1);
  });
});
