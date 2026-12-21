import type { ComponentType } from "react";
import type { PadBus } from "@/features/arcade/lib/pad-bus";

export type GameStats = {
  score: number;
  /** null: the game has no lives. */
  lives: number | null;
  level: number;
};

/** Buttons of the virtual gamepad (features/player/components/Gamepad.tsx). */
export type PadButton = "up" | "down" | "left" | "right" | "a" | "b" | "start" | "select";

export const PAD_BUTTONS: readonly PadButton[] = ["up", "down", "left", "right", "a", "b", "start", "select"];

/**
 * Presses of each gamepad button since the player mounted: monotonic counters that only grow (one
 * per `pointerdown`). The canvas keeps the last counters it consumed (in a ref), and on each frame
 * turns the difference into input with `padPressDelta` (features/arcade/lib/pad-presses.ts), so no
 * press is lost when several arrive between two frames or React batches them. On mount, on a new
 * `runId` and while paused it just syncs its copy without acting. ArcadePlayer only counts game
 * buttons (d-pad, A, B) while the game runs; START and SELECT are handled by the player itself and
 * stay at 0.
 */
export type PadPresses = Readonly<Record<PadButton, number>>;

/**
 * Gamepad buttons held right now (SPEC 11): true from pointerdown until pointerup, pointercancel
 * or lostpointercapture. Only the game buttons (d-pad, A, B); START and SELECT are always false.
 * For games with held actions (rotate, thrust, move); the canvas reads it from `padBus.held()` in
 * its loop. Games that only need taps keep using the press counters.
 */
export type PadHeld = Readonly<Record<PadButton, boolean>>;

/** Props the container (ArcadePlayer) passes to each game's canvas. */
export type ArcadeCanvasProps = {
  /** The container decides; the canvas freezes its loop and input. */
  paused: boolean;
  /** Changes on "JUGAR DE NUEVO": the canvas starts a new game. */
  runId: number;
  /** Called only when score, lives or level change, never every frame. */
  onStats: (stats: GameStats) => void;
  /** Called once per game, when it ends. */
  onGameOver: (stats: GameStats) => void;
  /**
   * Optional (SPEC 10): virtual gamepad presses as props. Kept for compatibility (SPECS 11–14);
   * ArcadePlayer now passes `padBus` instead, so a press does not re-render the player.
   */
  padPresses?: PadPresses;
  /**
   * Optional (SPEC 16): virtual gamepad presses outside React state, only passed when the player
   * shows a gamepad (`pad` prop of ArcadePlayer). Stable for the player's lifetime; the canvas
   * calls `read()` (presses) and `held()` (held buttons, SPEC 11) in its loop and compares by
   * identity. Canvases that don't support it ignore it.
   */
  padBus?: PadBus;
};

export type ArcadeCanvas = ComponentType<ArcadeCanvasProps>;
