import { PAD_BUTTONS, type PadButton, type PadHeld, type PadPresses } from "@/features/arcade/model/arcade-game";

/** No presses yet. */
export const EMPTY_PAD_PRESSES: PadPresses = Object.freeze({ up: 0, down: 0, left: 0, right: 0, a: 0, b: 0, start: 0, select: 0 });

/** Counts one more press of `button` (returns a new object). */
export function addPadPress(presses: PadPresses, button: PadButton): PadPresses {
  return { ...presses, [button]: presses[button] + 1 };
}

/**
 * Presses of each button since `seen` (the counters the canvas consumed last), never negative.
 * The canvas then stores `current` as its new `seen`.
 */
export function padPressDelta(current: PadPresses, seen: PadPresses): Record<PadButton, number> {
  const delta = { ...EMPTY_PAD_PRESSES };
  for (const button of PAD_BUTTONS) delta[button] = Math.max(0, current[button] - seen[button]);
  return delta;
}

/** No button held. */
export const EMPTY_PAD_HELD: PadHeld = Object.freeze({ up: false, down: false, left: false, right: false, a: false, b: false, start: false, select: false });

/** Returns `held` itself when nothing changes (so React skips the render), a new object otherwise. */
export function setPadHeld(held: PadHeld, button: PadButton, down: boolean): PadHeld {
  if (held[button] === down) return held;
  return { ...held, [button]: down };
}
