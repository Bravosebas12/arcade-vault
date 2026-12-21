"use client";

import { ArcadePlayer, type ArcadePadConfig } from "@/features/arcade/components/ArcadePlayer";
import { H, W } from "@/features/arcade/snake/engine/constants";
import { SnakeCanvas } from "@/features/arcade/snake/components/SnakeCanvas";
import { unlockSnakeAudio } from "@/features/arcade/snake/components/snake-audio";
import type { Game } from "@/features/games/model/game";

/** Logical size of the prototype canvas: 28×20 cells of 24 px plus the 40 px HUD. */
const ARENA = { width: W, height: H };

/**
 * SPEC 14: the d-pad turns through the same queue as the keyboard, START pauses; A and B have no
 * function and SELECT stays dimmed (no skins yet). The gamepad unlocks the WebAudio inside its
 * gesture, so the game sounds with the gamepad alone (iOS).
 */
const PAD: ArcadePadConfig = {
  disabled: ["a", "b"],
  labels: {
    up: "Girar arriba",
    down: "Girar abajo",
    left: "Girar a la izquierda",
    right: "Girar a la derecha",
    start: "Pausa",
  },
  brand: "NEON SNAKE",
  legend: "FLECHAS / WASD GIRAR · P PAUSA",
  onGesture: unlockSnakeAudio,
};

export function SnakePlayer({ game }: { game: Game }) {
  return <ArcadePlayer game={game} Canvas={SnakeCanvas} arena={ARENA} compact home pad={PAD} />;
}
