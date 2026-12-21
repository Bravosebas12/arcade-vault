import { addPadPress, EMPTY_PAD_HELD, EMPTY_PAD_PRESSES, setPadHeld } from "@/features/arcade/lib/pad-presses";
import type { PadButton, PadHeld, PadPresses } from "@/features/arcade/model/arcade-game";

/**
 * Virtual gamepad presses outside React state (SPEC 16): the player emits them and the canvas reads
 * them in its loop, so a press never re-renders the player, the HUD or the CRT. It also carries the
 * buttons held right now (SPEC 11), for games with held actions.
 */
export type PadBus = {
  /** Counts one more press of `button`. */
  press(button: PadButton): void;
  /**
   * Current monotonic counters (same format as PadPresses). The object only changes on a press, so
   * the canvas can compare it by identity with the counters it consumed last, without allocating.
   */
  read(): PadPresses;
  /** Marks `button` as held (`true`) or released (`false`). Idempotent. */
  hold(button: PadButton, down: boolean): void;
  /** Releases every button (window blur, hidden tab, restart, leave). */
  releaseAll(): void;
  /** Buttons held right now. The object only changes when a button is held or released. */
  held(): PadHeld;
};

export function createPadBus(): PadBus {
  let current: PadPresses = EMPTY_PAD_PRESSES;
  let held: PadHeld = EMPTY_PAD_HELD;
  return {
    press(button) {
      current = addPadPress(current, button);
    },
    read() {
      return current;
    },
    hold(button, down) {
      held = setPadHeld(held, button, down);
    },
    releaseAll() {
      held = EMPTY_PAD_HELD;
    },
    held() {
      return held;
    },
  };
}
