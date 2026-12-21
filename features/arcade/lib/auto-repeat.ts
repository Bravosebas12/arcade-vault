/** Held-button auto-repeat timing, in seconds: first repeat after `delay`, then one every `interval`. */
export type AutoRepeatTiming = { readonly delay: number; readonly interval: number };

/** Absorbs floating point drift when frame times are summed (0.05 × 20 ≠ 1 exactly). */
const EPSILON = 1e-9;

/** Repeats that happened at held times ≤ t: at delay, delay + interval, delay + 2 × interval, … */
function repeatsUpTo(t: number, { delay, interval }: AutoRepeatTiming): number {
  if (t + EPSILON < delay) return 0;
  return Math.floor((t - delay) / interval + EPSILON) + 1;
}

/**
 * Auto-repeats (DAS/ARR style, SPEC 12) that fall in the held-time span (heldBefore, heldBefore + dt]:
 * the canvas adds each frame's `dt` to how long a button has been held and applies this many extra
 * actions. The press itself is not counted (it arrives as a pad press). Generic for any d-pad game;
 * 0 for dt ≤ 0.
 */
export function autoRepeatCount(heldBefore: number, dt: number, timing: AutoRepeatTiming): number {
  if (!(dt > 0)) return 0;
  return Math.max(0, repeatsUpTo(heldBefore + dt, timing) - repeatsUpTo(heldBefore, timing));
}
