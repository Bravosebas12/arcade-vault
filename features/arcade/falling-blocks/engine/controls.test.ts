import { describe, expect, it } from "vitest";
import { COLS, PIECES, ROWS } from "@/features/arcade/falling-blocks/engine/constants";
import {
  INITIAL_PAD_REPEAT,
  KEY_ACTIONS,
  PAD_ACTIONS,
  PAD_FRAME_ORDER,
  PAD_REPEAT,
  padFrameActions,
  runPadFrame,
  type PadRepeatState,
} from "@/features/arcade/falling-blocks/engine/controls";
import { createFallingBlocksState, type FallingBlocksPiece, type FallingBlocksState } from "@/features/arcade/falling-blocks/engine/state";
import { EMPTY_PAD_HELD, EMPTY_PAD_PRESSES } from "@/features/arcade/lib/pad-presses";
import type { PadButton, PadHeld } from "@/features/arcade/model/arcade-game";

const O = 2, T = 3;
const pickO = () => 0.15;

const NO_PRESSES: Record<PadButton, number> = { ...EMPTY_PAD_PRESSES };
const held = (...buttons: PadButton[]): PadHeld => ({ ...EMPTY_PAD_HELD, ...Object.fromEntries(buttons.map((b) => [b, true])) });
const pressed = (counts: Partial<Record<PadButton, number>>): Record<PadButton, number> => ({ ...NO_PRESSES, ...counts });

function piece(type: number, x: number, y: number): FallingBlocksPiece {
  return { type, shape: PIECES[type]!.map((row) => [...row]), x, y };
}

/** Fresh game whose next pieces are always O and that never drops on its own in these tests. */
function game(overrides: Partial<FallingBlocksState> = {}): FallingBlocksState {
  return { ...createFallingBlocksState(pickO), dropInterval: 1000, ...overrides };
}

/** Holds `buttons` for `seconds` in frames of `dt`, the first frame carrying the press. */
function hold(state: FallingBlocksState, buttons: PadButton[], seconds: number, dt = 0.05, repeat: PadRepeatState = INITIAL_PAD_REPEAT) {
  const frames = Math.round(seconds / dt);
  for (let i = 0; i < frames; i++) {
    const presses = i === 0 ? pressed(Object.fromEntries(buttons.map((b) => [b, 1]))) : NO_PRESSES;
    ({ state, repeat } = runPadFrame(state, held(...buttons), presses, repeat, dt, pickO));
  }
  return { state, repeat };
}

describe("controls maps", () => {
  it("keeps the original keyboard", () => {
    expect(KEY_ACTIONS).toEqual({ ArrowLeft: "left", ArrowRight: "right", ArrowDown: "softDrop", ArrowUp: "rotate", KeyX: "rotate", Space: "hardDrop" });
  });

  it("maps the gamepad: ← → move, ↓ soft drop, ↑ and A rotate, B hard drop, START and SELECT nothing", () => {
    expect(PAD_ACTIONS).toEqual({ left: "left", right: "right", down: "softDrop", up: "rotate", a: "rotate", b: "hardDrop" });
    expect(PAD_ACTIONS.start).toBeUndefined();
    expect(PAD_ACTIONS.select).toBeUndefined();
  });

  it("only ←, → and ↓ auto-repeat", () => {
    expect(Object.keys(PAD_REPEAT).sort()).toEqual(["down", "left", "right"]);
    expect(PAD_REPEAT.left).toEqual({ delay: 0.17, interval: 0.05 });
    expect(PAD_REPEAT.right).toEqual({ delay: 0.17, interval: 0.05 });
    expect(PAD_REPEAT.down).toEqual({ delay: 0.1, interval: 0.05 });
  });

  it("applies moves, then rotations, then the soft drop and the hard drop last", () => {
    expect(PAD_FRAME_ORDER).toEqual(["left", "right", "up", "a", "down", "b"]);
  });
});

describe("padFrameActions", () => {
  it("turns each press into one action, in the frame order", () => {
    const { actions } = padFrameActions(EMPTY_PAD_HELD, pressed({ b: 1, a: 1, left: 2, down: 1, start: 3, select: 1 }), INITIAL_PAD_REPEAT, 0.016);
    expect(actions.map((a) => a.action)).toEqual(["left", "left", "rotate", "softDrop", "hardDrop"]);
    expect(actions.every((a) => !a.repeat)).toBe(true);
  });

  it("does nothing with dt = 0 and nothing pressed", () => {
    expect(padFrameActions(held("left", "down"), NO_PRESSES, INITIAL_PAD_REPEAT, 0).actions).toEqual([]);
  });

  it("never repeats ↑, A or B", () => {
    let repeat = INITIAL_PAD_REPEAT;
    let total = 0;
    for (let i = 0; i < 40; i++) {
      const frame = padFrameActions(held("up", "a", "b"), NO_PRESSES, repeat, 0.05);
      repeat = frame.repeat;
      total += frame.actions.length;
    }
    expect(total).toBe(0);
  });

  it("does not repeat ← nor → while both are held", () => {
    let repeat = INITIAL_PAD_REPEAT;
    let total = 0;
    for (let i = 0; i < 40; i++) {
      const frame = padFrameActions(held("left", "right"), NO_PRESSES, repeat, 0.05);
      repeat = frame.repeat;
      total += frame.actions.length;
    }
    expect(total).toBe(0);
  });

  it("resets a button's hold time when it is released", () => {
    const first = padFrameActions(held("left"), pressed({ left: 1 }), INITIAL_PAD_REPEAT, 0.15);
    expect(first.repeat.held.left).toBeCloseTo(0.15);
    expect(padFrameActions(EMPTY_PAD_HELD, NO_PRESSES, first.repeat, 0.05).repeat.held.left).toBe(0);
  });

  it("restarts the delay on a new press of a button still marked held", () => {
    const first = padFrameActions(held("left"), NO_PRESSES, { ...INITIAL_PAD_REPEAT, held: { ...INITIAL_PAD_REPEAT.held, left: 0.16 } }, 0.05);
    expect(first.actions.filter((a) => a.repeat)).toHaveLength(1);
    const again = padFrameActions(held("left"), pressed({ left: 1 }), { ...INITIAL_PAD_REPEAT, held: { ...INITIAL_PAD_REPEAT.held, left: 0.16 } }, 0.05);
    expect(again.actions).toEqual([{ action: "left", repeat: false }]);
  });
});

describe("runPadFrame", () => {
  it("a quick tap of ← moves exactly one cell", () => {
    const start = game({ current: piece(T, 4, 2) });
    const { state } = runPadFrame(start, EMPTY_PAD_HELD, pressed({ left: 1 }), INITIAL_PAD_REPEAT, 0.016, pickO);
    expect(state.current.x).toBe(3);
  });

  it("a press shorter than the delay still moves one cell", () => {
    const { state } = hold(game({ current: piece(T, 4, 2) }), ["right"], 0.15);
    expect(state.current.x).toBe(5);
  });

  it("holding ← for 1 s takes the piece to the wall", () => {
    const { state } = hold(game({ current: piece(T, 4, 2) }), ["left"], 1);
    expect(state.current.x).toBe(0);
  });

  it("holding → for 1 s takes the piece to the right wall", () => {
    const { state } = hold(game({ current: piece(T, 0, 2) }), ["right"], 1);
    expect(state.current.x).toBe(COLS - 3);
  });

  it("holding ↓ soft-drops and adds 1 per row", () => {
    // Press at 0, repeats at 0.10, 0.15, 0.20, 0.25 → 5 rows in 0.25 s.
    const { state } = hold(game({ current: piece(O, 4, 0) }), ["down"], 0.25);
    expect(state.current.y).toBe(5);
    expect(state.score).toBe(5);
  });

  it("stops repeating ↓ once a piece locks, until it is released and pressed again", () => {
    const start = game({ current: piece(O, 4, ROWS - 4) });
    // Lands at ROWS - 2 after 2 rows, locks on the third soft drop; afterwards the new piece stays at the top.
    let { state, repeat } = hold(start, ["down"], 2);
    expect(state.board[ROWS - 1][4]).toBe(O);
    expect(state.current.y).toBe(0);
    expect(repeat.downCut).toBe(true);
    // Released: the cut is cleared; pressed again: it moves down again.
    ({ state, repeat } = runPadFrame(state, EMPTY_PAD_HELD, NO_PRESSES, repeat, 0.05, pickO));
    expect(repeat.downCut).toBe(false);
    ({ state } = hold(state, ["down"], 0.25, 0.05, repeat));
    expect(state.current.y).toBe(5);
  });

  it("cuts ↓ when a lock comes from the hard drop while ↓ is held", () => {
    const start = game({ current: piece(O, 4, 0) });
    const { state, repeat } = runPadFrame(start, held("down", "b"), pressed({ b: 1 }), INITIAL_PAD_REPEAT, 0.016, pickO);
    expect(state.current.y).toBe(0);
    expect(repeat.downCut).toBe(true);
  });

  it("drops a piece only once while B is held", () => {
    const { state } = hold(game({ current: piece(O, 4, 0) }), ["b"], 1);
    const filled = state.board.flat().filter(Boolean).length;
    expect(filled).toBe(4);
  });

  it("rotates once while ↑ or A is held", () => {
    const start = game({ current: piece(T, 4, 2) });
    const once = runPadFrame(start, held("a"), pressed({ a: 1 }), INITIAL_PAD_REPEAT, 0.016, pickO).state.current.shape;
    expect(hold(start, ["a"], 1).state.current.shape).toEqual(once);
    expect(hold(start, ["up"], 1).state.current.shape).toEqual(once);
  });

  it("moves and rotates when ← is held and A is pressed", () => {
    const start = game({ current: piece(T, 4, 2) });
    let { state, repeat } = hold(start, ["left"], 0.1);
    ({ state, repeat } = runPadFrame(state, held("left", "a"), pressed({ a: 1 }), repeat, 0.05, pickO));
    expect(state.current.shape).not.toEqual(start.current.shape);
    ({ state } = hold(state, ["left"], 1, 0.05, repeat));
    expect(state.current.x).toBeLessThanOrEqual(0);
  });

  it("moves before the hard drop in the same frame", () => {
    const start = game({ current: piece(O, 4, 0) });
    const { state } = runPadFrame(start, EMPTY_PAD_HELD, pressed({ b: 1, left: 2 }), INITIAL_PAD_REPEAT, 0.016, pickO);
    expect(state.board[ROWS - 1][2]).toBe(O);
    expect(state.board[ROWS - 1][3]).toBe(O);
  });
});
