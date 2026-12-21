"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { H, W } from "@/features/arcade/asteroids/engine/constants";
import { asteroidsInput } from "@/features/arcade/asteroids/engine/input";
import { drawAsteroids } from "@/features/arcade/asteroids/engine/render";
import { asteroidsStats, createAsteroidsState, stepAsteroids, type AsteroidsState } from "@/features/arcade/asteroids/engine/state";
import { hudScale } from "@/features/arcade/lib/hud-scale";
import { EMPTY_PAD_HELD, EMPTY_PAD_PRESSES, padPressDelta } from "@/features/arcade/lib/pad-presses";
import { DEFAULT_ARCADE_PALETTE, readArcadePalette } from "@/features/arcade/lib/palette";
import { createRng } from "@/features/arcade/lib/rng";
import { useGameLoop } from "@/features/arcade/lib/use-game-loop";
import { useKeys } from "@/features/arcade/lib/use-keys";
import type { ArcadeCanvasProps, GameStats, PadPresses } from "@/features/arcade/model/arcade-game";

type Run = {
  state: AsteroidsState;
  rng: () => number;
  /** Last stats notified to React. */
  stats: GameStats;
  /** onGameOver already sent: the game no longer advances. */
  over: boolean;
};

const sameStats = (a: GameStats, b: GameStats) => a.score === b.score && a.lives === b.lives && a.level === b.level;

/**
 * Asteroids canvas: owns the game state, loop, keyboard and virtual gamepad (SPEC 11); obeys the
 * container through ArcadeCanvasProps.
 */
export function AsteroidsCanvas({ paused, runId, onStats, onGameOver, padBus }: ArcadeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<Run | null>(null);
  const paletteRef = useRef(DEFAULT_ARCADE_PALETTE);
  /** Enlarges the in-canvas HUD when the canvas is displayed narrower than W (phones). */
  const hudScaleRef = useRef(1);
  const keys = useKeys(!paused);
  /** The gamepad bus (SPEC 16) and the press counters already consumed (see PadPresses). */
  const padBusRef = useRef(padBus);
  const padSeenRef = useRef<PadPresses>(EMPTY_PAD_PRESSES);

  useEffect(() => {
    padBusRef.current = padBus;
  }, [padBus]);

  /** Latest press counters and held buttons; without a gamepad, none. Never allocates. */
  const readPad = () => padBusRef.current?.read() ?? EMPTY_PAD_PRESSES;
  const readHeld = () => padBusRef.current?.held() ?? EMPTY_PAD_HELD;

  // While paused the loop doesn't run: drop the presses made meanwhile (ArcadePlayer doesn't count
  // them either), so resuming never replays them.
  useEffect(() => {
    if (paused) padSeenRef.current = readPad();
  }, [paused]);

  const paint = (state: AsteroidsState) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) drawAsteroids(ctx, state, paletteRef.current, hudScaleRef.current);
  };

  // Follows the displayed width; repaints so a paused or finished game also updates its HUD.
  const onResize = useEffectEvent((displayedWidth: number) => {
    const scale = hudScale(W, displayedWidth);
    if (scale === hudScaleRef.current) return;
    hudScaleRef.current = scale;
    if (runRef.current) paint(runRef.current.state);
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onResize(canvas.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => onResize(entry.contentRect.width));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  // The CSS tokens are only reliable after mounting.
  useEffect(() => {
    paletteRef.current = readArcadePalette();
  }, []);

  // A new game on mount (also when the route is shown again) and on every "JUGAR DE NUEVO".
  const startRun = useEffectEvent((seed: number) => {
    const rng = createRng(seed);
    const state = createAsteroidsState(rng);
    const stats = asteroidsStats(state);
    runRef.current = { state, rng, stats, over: false };
    // A new game syncs the consumed pad counters without acting on them.
    padSeenRef.current = readPad();
    paint(state);
    onStats(stats);
  });

  useEffect(() => {
    startRun(Date.now() + runId);
  }, [runId]);

  useGameLoop((dt) => {
    const run = runRef.current;
    if (!run || run.over) return;
    const keyboard = {
      left: keys.isDown("ArrowLeft"),
      right: keys.isDown("ArrowRight"),
      thrust: keys.isDown("ArrowUp"),
      fire: keys.consumePressed("Space"),
    };
    const current = readPad();
    // Only allocates a delta on the frames that brought new presses.
    const pressed = current === padSeenRef.current ? EMPTY_PAD_PRESSES : padPressDelta(current, padSeenRef.current);
    padSeenRef.current = current;
    const input = asteroidsInput(keyboard, readHeld(), pressed);
    run.state = stepAsteroids(run.state, input, dt, run.rng);
    paint(run.state);

    const stats = asteroidsStats(run.state);
    if (!sameStats(stats, run.stats)) {
      run.stats = stats;
      onStats(stats);
    }
    if (run.state.phase === "gameover") {
      run.over = true;
      onGameOver(stats);
    }
  }, paused);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      aria-label="Partida en curso"
      // Touches on the canvas never scroll, zoom or select the page (SPEC 11).
      style={{ display: "block", width: "100%", height: "auto", touchAction: "none", userSelect: "none", WebkitUserSelect: "none" }}
    />
  );
}
