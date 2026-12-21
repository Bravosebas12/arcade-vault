// Turn input of NEON SNAKE (SPEC 14): keyboard keys and virtual gamepad presses become the
// directions of SnakeInput.turns, so both go through the engine's queueTurn with the same rules
// (no repeat, no U-turn, at most INPUT_QUEUE pending).
import { OPPOSITE, type Direction } from "@/features/arcade/snake/engine/constants";

/** Keyboard codes that turn the snake: arrows and WASD. */
export const KEY_DIRS: Readonly<Record<string, Direction>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

/** Fixed order for directions pressed in the same frame; ↑ / ← win between two opposites. */
const ORDER: readonly Direction[] = ["up", "down", "left", "right"];

/**
 * Directions pressed on the pad since the last frame, in the order that queues the most turns.
 * The counters lose the order of presses arriving in the same frame, so each pressed direction is
 * taken once (repeating one never adds a turn), perpendiculars to `heading` first (↑ ↓ ← →), then
 * the rest. `delta` may be the full PadButton delta of padPressDelta: only the d-pad is read.
 */
export function padTurns(delta: Readonly<Record<Direction, number>>, heading: Direction): Direction[] {
  const pressed = ORDER.filter((dir) => delta[dir] > 0);
  const perpendicular = (dir: Direction) => dir !== heading && dir !== OPPOSITE[heading];
  return [...pressed.filter(perpendicular), ...pressed.filter((dir) => !perpendicular(dir))];
}

/** Where the snake will head after the pending turns: the last of `[dir, ...queue, ...turns]`. */
export function pendingHeading(dir: Direction, queue: readonly Direction[], turns: readonly Direction[]): Direction {
  return turns.at(-1) ?? queue.at(-1) ?? dir;
}

/**
 * Turns for the next step: the keyboard (and swipe) turns of this frame in their order, then the
 * pad turns ordered by padTurns from the heading they leave.
 */
export function snakeTurns(
  keyboard: readonly Direction[],
  padDelta: Readonly<Record<Direction, number>>,
  state: { dir: Direction; queue: readonly Direction[] },
): Direction[] {
  const pad = padTurns(padDelta, pendingHeading(state.dir, state.queue, keyboard));
  return pad.length ? [...keyboard, ...pad] : [...keyboard];
}
