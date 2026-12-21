import { addPadPress, EMPTY_PAD_PRESSES } from "@/features/arcade/lib/pad-presses";
import type { PadButton, PadPresses } from "@/features/arcade/model/arcade-game";

/**
 * Virtual gamepad presses outside React state (SPEC 16): the player emits them and the canvas reads
 * them in its loop, so a press never re-renders the player, the HUD or the CRT.
 */
export type PadBus = {
  /** Counts one more press of `button`. */
  press(button: PadButton): void;
  /**
   * Current monotonic counters (same format as PadPresses). The object only changes on a press, so
   * the canvas can compare it by identity with the counters it consumed last, without allocating.
   */
  read(): PadPresses;
};

export function createPadBus(): PadBus {
  let current: PadPresses = EMPTY_PAD_PRESSES;
  return {
    press(button) {
      current = addPadPress(current, button);
    },
    read() {
      return current;
    },
  };
}
