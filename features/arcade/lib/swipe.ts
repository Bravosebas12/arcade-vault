// Swipe gestures on a game canvas (SPEC 14, NEON SNAKE): a pure helper, independent of any game.

export type SwipeDirection = "up" | "down" | "left" | "right";

/** Default distance, in CSS px, a finger must travel from its anchor to count as a swipe. */
export const SWIPE_THRESHOLD_PX = 24;

/**
 * Direction of a swipe of `dx`, `dy` CSS px (screen axes: +y is down) from its anchor: the dominant
 * axis and its sense once it reaches `threshold`, or null below it and on a perfect diagonal.
 */
export function swipeDirection(dx: number, dy: number, threshold: number = SWIPE_THRESHOLD_PX): SwipeDirection | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax === ay || Math.max(ax, ay) < threshold) return null;
  if (ax > ay) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}
