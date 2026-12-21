"use client";

import { AsteroidsCanvas } from "@/features/arcade/asteroids/components/AsteroidsCanvas";
import { ArcadePlayer, type ArcadePadConfig } from "@/features/arcade/components/ArcadePlayer";
import type { Game } from "@/features/games/model/game";

/**
 * SPEC 11: ←/→ rotate and ↑/B thrust while held, A fires once per press, START pauses; ↓ has no
 * function and SELECT stays dimmed (no skins yet). B also thrusts so the left thumb can rotate
 * while the right one alternates between thrust (B) and fire (A).
 */
const PAD: ArcadePadConfig = {
  disabled: ["down"],
  labels: {
    left: "Girar a la izquierda",
    right: "Girar a la derecha",
    up: "Acelerar",
    b: "Acelerar",
    a: "Disparar",
    start: "Pausa",
  },
  legend: "← → GIRAR · ↑ ACELERAR · ESPACIO DISPARAR · P PAUSA",
};

export function AsteroidsPlayer({ game }: { game: Game }) {
  return <ArcadePlayer game={game} Canvas={AsteroidsCanvas} compact home pad={PAD} />;
}
