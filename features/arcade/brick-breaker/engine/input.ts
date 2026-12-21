import type { BrickBreakerInput } from "@/features/arcade/brick-breaker/engine/state";
import { W } from "@/features/arcade/brick-breaker/engine/constants";
import type { PadHeld } from "@/features/arcade/model/arcade-game";

/**
 * Keyboard + gamepad + pointer → the engine input for one frame (SPEC 13). The held d-pad ← / →
 * act like the arrow keys (OR, same 400 px/s); ↑, ↓, A, B, START and SELECT are ignored. The
 * pointer (mouse or finger) is passed through: the engine applies it after left/right, so it wins.
 */
export function brickBreakerInput(keyboard: { left: boolean; right: boolean }, held: PadHeld, pointerX: number | null): BrickBreakerInput {
  return { left: keyboard.left || held.left, right: keyboard.right || held.right, pointerX };
}

/**
 * A client x → logical canvas x, for a canvas displayed at `rectLeft` with `rectWidth` CSS px. Not
 * clamped: a captured finger outside the canvas keeps steering, and the engine stops the paddle at
 * the walls. Null when the canvas has no width (hidden).
 */
export function pointerToLogicalX(clientX: number, rectLeft: number, rectWidth: number): number | null {
  if (rectWidth <= 0) return null;
  return ((clientX - rectLeft) * W) / rectWidth;
}
