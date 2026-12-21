// Keyboard and virtual gamepad controls of FALLING BLOCKS (SPEC 12), as pure data and functions.
// The rules stay in state.ts: the gamepad only applies the same actions as the keyboard, with its
// own auto-repeat for held ← → ↓ (the keyboard keeps the OS auto-repeat).
import { applyFallingBlocksAction, pieceLocked, type FallingBlocksAction, type FallingBlocksState } from "@/features/arcade/falling-blocks/engine/state";
import { autoRepeatCount, type AutoRepeatTiming } from "@/features/arcade/lib/auto-repeat";
import type { PadButton, PadHeld } from "@/features/arcade/model/arcade-game";

/** Original keyboard; P (and Escape) belong to the container's pause. */
export const KEY_ACTIONS: Readonly<Record<string, FallingBlocksAction>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowDown: "softDrop",
  ArrowUp: "rotate",
  KeyX: "rotate",
  Space: "hardDrop",
};

/** Gamepad: ↑ and A rotate (↑ also rotates on the keyboard), B is the hard drop. START pauses (ArcadePlayer); SELECT has no function. */
export const PAD_ACTIONS: Readonly<Partial<Record<PadButton, FallingBlocksAction>>> = {
  left: "left",
  right: "right",
  down: "softDrop",
  up: "rotate",
  a: "rotate",
  b: "hardDrop",
};

/** Buttons that auto-repeat while held. */
export type RepeatButton = "left" | "right" | "down";
const REPEAT_BUTTONS: readonly RepeatButton[] = ["left", "right", "down"];

/** Auto-repeat timing in seconds; the only place to tune it after testing on a real phone. */
export const PAD_REPEAT: Readonly<Record<RepeatButton, AutoRepeatTiming>> = {
  left: { delay: 0.17, interval: 0.05 },
  right: { delay: 0.17, interval: 0.05 },
  down: { delay: 0.1, interval: 0.05 },
};

/** Fixed order inside one frame: moves, rotations, soft drop and the hard drop last ("move and drop" lands where aimed). */
export const PAD_FRAME_ORDER: readonly PadButton[] = ["left", "right", "up", "a", "down", "b"];

export type PadRepeatState = Readonly<{
  /** Seconds each repeatable button has been held (0 when released or not repeating). */
  held: Readonly<Record<RepeatButton, number>>;
  /** A piece locked while ↓ was held: ↓ stops repeating until it is released (or pressed again). */
  downCut: boolean;
}>;

export const INITIAL_PAD_REPEAT: PadRepeatState = Object.freeze({ held: Object.freeze({ left: 0, right: 0, down: 0 }), downCut: false });

export type PadFrameAction = { action: FallingBlocksAction; repeat: boolean };

/**
 * Gamepad actions for one frame: one per press (`pressed`, from padPressDelta) plus the auto-repeats
 * of the held ← → ↓, in PAD_FRAME_ORDER. A new press restarts its button's delay; ← and → never
 * repeat while both are held; ↓ does not repeat while cut.
 */
export function padFrameActions(
  held: PadHeld,
  pressed: Readonly<Record<PadButton, number>>,
  repeat: PadRepeatState,
  dt: number,
): { actions: PadFrameAction[]; repeat: PadRepeatState } {
  const downCut = repeat.downCut && held.down && pressed.down === 0;
  const bothSides = held.left && held.right;
  const times = { ...repeat.held };
  const repeats: Record<RepeatButton, number> = { left: 0, right: 0, down: 0 };

  for (const button of REPEAT_BUTTONS) {
    const blocked = (button !== "down" && bothSides) || (button === "down" && downCut);
    if (!held[button] || blocked) {
      times[button] = 0;
      continue;
    }
    const before = pressed[button] > 0 ? 0 : times[button];
    repeats[button] = autoRepeatCount(before, dt, PAD_REPEAT[button]);
    times[button] = before + Math.max(0, dt);
  }

  const actions: PadFrameAction[] = [];
  for (const button of PAD_FRAME_ORDER) {
    const action = PAD_ACTIONS[button];
    if (!action) continue;
    for (let i = 0; i < pressed[button]; i++) actions.push({ action, repeat: false });
    const extra = button === "left" || button === "right" || button === "down" ? repeats[button] : 0;
    for (let i = 0; i < extra; i++) actions.push({ action, repeat: true });
  }
  return { actions, repeat: { held: times, downCut } };
}

/** Marks the ↓ cut when a piece locked (by any cause) while ↓ is held. */
export function cutDownOnLock(repeat: PadRepeatState, held: PadHeld, locked: boolean): PadRepeatState {
  return locked && held.down && !repeat.downCut ? { ...repeat, downCut: true } : repeat;
}

/**
 * Applies one frame of gamepad input to the game (without the automatic drop, which the canvas
 * steps afterwards). Once a piece locks while ↓ is held, the remaining ↓ repeats of the frame are
 * dropped and ↓ stays cut.
 */
export function runPadFrame(
  state: FallingBlocksState,
  held: PadHeld,
  pressed: Readonly<Record<PadButton, number>>,
  repeat: PadRepeatState,
  dt: number,
  rng: () => number,
): { state: FallingBlocksState; repeat: PadRepeatState } {
  const frame = padFrameActions(held, pressed, repeat, dt);
  let next = state;
  let nextRepeat = frame.repeat;
  for (const { action, repeat: isRepeat } of frame.actions) {
    if (isRepeat && action === "softDrop" && nextRepeat.downCut) continue;
    const prev = next;
    next = applyFallingBlocksAction(prev, action, rng);
    nextRepeat = cutDownOnLock(nextRepeat, held, pieceLocked(prev, next));
  }
  return { state: next, repeat: nextRepeat };
}
