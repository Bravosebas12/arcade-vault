import { describe, expect, it } from "vitest";
import { EMPTY_PAD_PRESSES, padPressDelta } from "@/features/arcade/lib/pad-presses";
import { createRng } from "@/features/arcade/lib/rng";
import type { PadButton } from "@/features/arcade/model/arcade-game";
import type { Direction } from "@/features/arcade/snake/engine/constants";
import { KEY_DIRS, padTurns, pendingHeading, snakeTurns } from "@/features/arcade/snake/engine/input";
import { createSnakeState, speedFor, stepSnake, type SnakeState } from "@/features/arcade/snake/engine/state";

const rng = createRng(3);
const NONE: Record<Direction, number> = { up: 0, down: 0, left: 0, right: 0 };
const delta = (counts: Partial<Record<Direction, number>>) => ({ ...NONE, ...counts });

/** Playing on map 1, heading right from the middle of the board, fruit far away. */
function playing(patch: Partial<SnakeState> = {}): SnakeState {
  const base = createSnakeState(rng);
  return {
    ...base,
    phase: "playing",
    timer: 0,
    snake: [
      { x: 12, y: 10 },
      { x: 11, y: 10 },
      { x: 10, y: 10 },
      { x: 9, y: 10 },
    ],
    dir: "right",
    queue: [],
    acc: 0,
    fruit: { x: 1, y: 1, type: "apple" },
    bonus: null,
    ...patch,
  };
}

/** One cell move at the state's speed. */
const move = (s: SnakeState, turns: Direction[] = []) => stepSnake(s, { turns }, 1 / speedFor(s.level), rng);

describe("KEY_DIRS", () => {
  it("maps the arrows and WASD to the four directions (unchanged from SnakeCanvas)", () => {
    expect(KEY_DIRS).toEqual({
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      KeyW: "up",
      KeyS: "down",
      KeyA: "left",
      KeyD: "right",
    });
  });
});

describe("padTurns", () => {
  it("heading right, ↑ and ← in the same frame go up first, then left (both enter the queue)", () => {
    expect(padTurns(delta({ up: 1, left: 1 }), "right")).toEqual(["up", "left"]);
    const s = stepSnake(playing(), { turns: padTurns(delta({ up: 1, left: 1 }), "right") }, 0, rng);
    expect(s.queue).toEqual(["up", "left"]);
    const a = move(s);
    expect(a.snake[0]).toEqual({ x: 12, y: 9 });
    const b = move(a);
    expect(b.snake[0]).toEqual({ x: 11, y: 9 });
  });

  it("perpendicular directions come first whatever the order of the counters", () => {
    expect(padTurns(delta({ left: 1, up: 1 }), "right")).toEqual(["up", "left"]);
    expect(padTurns(delta({ right: 1, down: 1 }), "left")).toEqual(["down", "right"]);
    expect(padTurns(delta({ up: 1, left: 1 }), "down")).toEqual(["left", "up"]);
  });

  it("two opposite directions at once: fixed order ↑ before ↓ (only ↑ is queued)", () => {
    expect(padTurns(delta({ up: 1, down: 1 }), "right")).toEqual(["up", "down"]);
    const s = stepSnake(playing(), { turns: padTurns(delta({ up: 1, down: 1 }), "right") }, 0, rng);
    expect(s.queue).toEqual(["up"]);
    expect(padTurns(delta({ left: 1, right: 1 }), "up")).toEqual(["left", "right"]);
  });

  it("repeating a direction never adds a turn", () => {
    expect(padTurns(delta({ up: 3 }), "right")).toEqual(["up"]);
  });

  it("no presses, no turns", () => {
    expect(padTurns(NONE, "right")).toEqual([]);
  });

  it("accepts the full PadButton delta and ignores A, B, START and SELECT", () => {
    const current = { ...EMPTY_PAD_PRESSES, a: 2, b: 1, start: 1, select: 1, left: 1 };
    expect(padTurns(padPressDelta(current, EMPTY_PAD_PRESSES), "up")).toEqual(["left"]);
  });
});

describe("pendingHeading", () => {
  it("is the last of the direction, the queue and this frame's keyboard turns", () => {
    expect(pendingHeading("right", [], [])).toBe("right");
    expect(pendingHeading("right", ["up"], [])).toBe("up");
    expect(pendingHeading("right", ["up"], ["left"])).toBe("left");
  });
});

describe("snakeTurns", () => {
  it("heading taken from the queue: right with ['up'] pending, ← enters the queue", () => {
    const s = playing({ queue: ["up"] });
    const turns = snakeTurns([], delta({ left: 1 }), s);
    expect(turns).toEqual(["left"]);
    expect(stepSnake(s, { turns }, 0, rng).queue).toEqual(["up", "left"]);
  });

  it("pad turns go after the keyboard turns of the same frame", () => {
    const s = playing();
    const turns = snakeTurns(["up"], delta({ left: 1 }), s);
    expect(turns).toEqual(["up", "left"]);
    expect(stepSnake(s, { turns }, 0, rng).queue).toEqual(["up", "left"]);
  });

  it("follows the keyboard rules: no U-turn, no repeat, at most 2 pending turns", () => {
    const s = playing();
    expect(stepSnake(s, { turns: snakeTurns([], delta({ left: 1 }), s) }, 0, rng).queue).toEqual([]);
    expect(stepSnake(s, { turns: snakeTurns([], delta({ right: 2 }), s) }, 0, rng).queue).toEqual([]);
    const full = playing({ queue: ["up", "left"] });
    expect(stepSnake(full, { turns: snakeTurns([], delta({ down: 1 }), full) }, 0, rng).queue).toEqual(["up", "left"]);
  });

  it("is lost outside 'playing' (MAPA N, dying), like the keyboard", () => {
    for (const phase of ["intro", "levelup", "dying"] as const) {
      const s = playing({ phase, timer: 1 });
      const next = stepSnake(s, { turns: snakeTurns([], delta({ up: 1 }), s) }, 0.01, rng);
      expect(next.queue).toEqual([]);
    }
  });

  it("without pad presses returns the keyboard turns as they are", () => {
    const keyboard: Direction[] = ["up", "up", "down"];
    expect(snakeTurns(keyboard, NONE, playing())).toEqual(keyboard);
  });

  it("types: the delta may carry every PadButton", () => {
    const full: Record<PadButton, number> = { ...EMPTY_PAD_PRESSES, up: 1 };
    expect(snakeTurns([], full, playing())).toEqual(["up"]);
  });
});
