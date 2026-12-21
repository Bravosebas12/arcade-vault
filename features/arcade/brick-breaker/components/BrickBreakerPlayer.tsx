"use client";

import { BrickBreakerCanvas } from "@/features/arcade/brick-breaker/components/BrickBreakerCanvas";
import { ArcadePlayer, type ArcadePadConfig } from "@/features/arcade/components/ArcadePlayer";
import type { Game } from "@/features/games/model/game";

/**
 * SPEC 13: ← / → move the paddle while held (400 px/s, like the arrow keys), START pauses. ↑, ↓,
 * A and B have no function (the ball launches by itself, as in the original) and SELECT stays
 * dimmed (no skins yet). Dragging a finger on the canvas centers the paddle under it.
 */
const PAD: ArcadePadConfig = {
  disabled: ["up", "down", "a", "b"],
  labels: {
    left: "Mover la pala a la izquierda",
    right: "Mover la pala a la derecha",
    start: "Pausa",
  },
  brand: "BRICK BREAKER",
  legend: "← → MOVER LA PALA · RATÓN O DEDO SOBRE LA PANTALLA · P PAUSA",
};

/** Default arena (800×600), the size of the original canvas; immersive screen with the gamepad. */
export function BrickBreakerPlayer({ game }: { game: Game }) {
  return <ArcadePlayer game={game} Canvas={BrickBreakerCanvas} compact home pad={PAD} />;
}
