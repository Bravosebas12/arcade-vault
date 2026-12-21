"use client";

import { ArcadePlayer, type ArcadePadConfig } from "@/features/arcade/components/ArcadePlayer";
import { FallingBlocksCanvas } from "@/features/arcade/falling-blocks/components/FallingBlocksCanvas";
import { H, W } from "@/features/arcade/falling-blocks/engine/constants";
import type { Game } from "@/features/games/model/game";

/** The CRT takes the canvas proportion (420 / 600, 7:10). */
const ARENA = { width: W, height: H };

/**
 * SPEC 12: ← → move and ↓ soft-drops (auto-repeating while held), ↑ and A rotate, B hard-drops,
 * START pauses; SELECT stays dimmed (no skins yet, ArcadePlayer disables it on its own).
 */
const PAD: ArcadePadConfig = {
  brand: "FALLING BLOCKS",
  labels: {
    left: "Mover a la izquierda",
    right: "Mover a la derecha",
    down: "Bajar",
    up: "Rotar",
    a: "Rotar",
    b: "Caída rápida",
    start: "Pausa",
  },
  legend: "← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA",
};

export function FallingBlocksPlayer({ game }: { game: Game }) {
  return <ArcadePlayer game={game} Canvas={FallingBlocksCanvas} arena={ARENA} compact home hideLives pad={PAD} />;
}
