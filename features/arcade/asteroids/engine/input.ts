import type { AsteroidsInput } from "@/features/arcade/asteroids/engine/state";
import type { PadButton, PadHeld } from "@/features/arcade/model/arcade-game";

/**
 * Keyboard + gamepad → the engine input for one frame (SPEC 11). A held button acts while it is
 * held; a press that started and ended between two frames still counts for that frame (a quick tap
 * on ← rotates one frame, ≈ 3.3°), so short taps aim finely. ↑ and B thrust, A fires once per
 * press (several presses in one frame are one shot; SHIP.cooldown limits the rest). ↓, START and
 * SELECT are ignored. With the keyboard alone (nothing held, no presses) it returns the keyboard
 * input unchanged.
 */
export function asteroidsInput(keyboard: AsteroidsInput, held: PadHeld, pressed: Readonly<Record<PadButton, number>>): AsteroidsInput {
  return {
    left: keyboard.left || held.left || pressed.left > 0,
    right: keyboard.right || held.right || pressed.right > 0,
    thrust: keyboard.thrust || held.up || held.b || pressed.up > 0 || pressed.b > 0,
    fire: keyboard.fire || pressed.a > 0,
  };
}
