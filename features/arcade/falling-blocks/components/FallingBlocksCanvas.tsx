"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { H, W } from "@/features/arcade/falling-blocks/engine/constants";
import { INITIAL_PAD_REPEAT, KEY_ACTIONS, cutDownOnLock, runPadFrame, type PadRepeatState } from "@/features/arcade/falling-blocks/engine/controls";
import { drawFallingBlocks } from "@/features/arcade/falling-blocks/engine/render";
import {
  applyFallingBlocksAction,
  createFallingBlocksState,
  fallingBlocksStats,
  pieceLocked,
  stepFallingBlocks,
  type FallingBlocksState,
} from "@/features/arcade/falling-blocks/engine/state";
import { hudScale } from "@/features/arcade/lib/hud-scale";
import { EMPTY_PAD_HELD, EMPTY_PAD_PRESSES, padPressDelta } from "@/features/arcade/lib/pad-presses";
import { DEFAULT_ARCADE_PALETTE, readArcadePalette } from "@/features/arcade/lib/palette";
import { createRng } from "@/features/arcade/lib/rng";
import { useGameLoop } from "@/features/arcade/lib/use-game-loop";
import { useKeyDown } from "@/features/arcade/lib/use-keys";
import type { ArcadeCanvasProps, GameStats, PadPresses } from "@/features/arcade/model/arcade-game";

type Run = {
  state: FallingBlocksState;
  rng: () => number;
  /** Last stats notified to React. */
  stats: GameStats;
  /** onGameOver already sent: the game no longer advances. */
  over: boolean;
};

const sameStats = (a: GameStats, b: GameStats) => a.score === b.score && a.lives === b.lives && a.level === b.level;

/**
 * Falling blocks canvas: owns the game state, loop, keyboard and virtual gamepad (SPEC 12); obeys
 * the container through ArcadeCanvasProps. The gamepad's held ← → ↓ auto-repeat here, frame by frame
 * (see engine/controls.ts); the keyboard keeps the OS auto-repeat.
 */
export function FallingBlocksCanvas({ paused, runId, onStats, onGameOver, padBus }: ArcadeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<Run | null>(null);
  const paletteRef = useRef(DEFAULT_ARCADE_PALETTE);
  /** Enlarges the in-canvas texts when the canvas is displayed narrower than W (phones). */
  const hudScaleRef = useRef(1);
  const pausedRef = useRef(paused);
  /** The player shows the gamepad: the CONTROLS column names its buttons too. */
  const hasPad = padBus !== undefined;
  const hasPadRef = useRef(hasPad);
  /** The gamepad bus (SPEC 16), the press counters already consumed and the auto-repeat timers. */
  const padBusRef = useRef(padBus);
  const padSeenRef = useRef<PadPresses>(EMPTY_PAD_PRESSES);
  const repeatRef = useRef<PadRepeatState>(INITIAL_PAD_REPEAT);

  useEffect(() => {
    padBusRef.current = padBus;
  }, [padBus]);

  /** Latest press counters and held buttons; without a gamepad, none. Never allocates. */
  const readPad = () => padBusRef.current?.read() ?? EMPTY_PAD_PRESSES;
  const readHeld = () => padBusRef.current?.held() ?? EMPTY_PAD_HELD;

  const paint = (state: FallingBlocksState) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) drawFallingBlocks(ctx, state, paletteRef.current, { paused: pausedRef.current, hudScale: hudScaleRef.current, pad: hasPadRef.current });
  };

  /** Stores a new state, paints it and notifies React only of what changed. */
  const commit = (run: Run, state: FallingBlocksState) => {
    run.state = state;
    paint(state);
    const stats = fallingBlocksStats(state);
    if (!sameStats(stats, run.stats)) {
      run.stats = stats;
      onStats(stats);
    }
    if (state.phase === "gameover") {
      run.over = true;
      onGameOver(stats);
    }
  };

  // Follows the displayed width; repaints so a paused or finished game also updates its texts.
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
  const repaint = useEffectEvent(() => {
    if (runRef.current) paint(runRef.current.state);
  });

  useEffect(() => {
    paletteRef.current = readArcadePalette();
    repaint();
  }, []);

  useEffect(() => {
    hasPadRef.current = hasPad;
    repaint();
  }, [hasPad]);

  // The loop is frozen while paused, so the "PAUSA" screen is painted (and removed) here.
  // While paused the loop doesn't run: drop the presses made meanwhile (ArcadePlayer doesn't count
  // them either) and restart the auto-repeat, so a button still held on resume waits its delay again.
  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      padSeenRef.current = readPad();
      repeatRef.current = INITIAL_PAD_REPEAT;
    }
    repaint();
  }, [paused]);

  // A new game on mount (also when the route is shown again) and on every "JUGAR DE NUEVO".
  const startRun = useEffectEvent((seed: number) => {
    const rng = createRng(seed);
    const state = createFallingBlocksState(rng);
    const stats = fallingBlocksStats(state);
    runRef.current = { state, rng, stats, over: false };
    // A new game syncs the consumed pad counters without acting on them.
    padSeenRef.current = readPad();
    repeatRef.current = INITIAL_PAD_REPEAT;
    paint(state);
    onStats(stats);
  });

  useEffect(() => {
    startRun(Date.now() + runId);
  }, [runId]);

  // Every keydown, including the OS auto-repeat of a held key, is one action, as in the original.
  useKeyDown(!paused, (code) => {
    const run = runRef.current;
    const action = KEY_ACTIONS[code];
    if (!run || run.over || !action) return;
    commit(run, applyFallingBlocksAction(run.state, action, run.rng));
  });

  // Each frame: gamepad presses and auto-repeats first (fixed order), then the automatic drop. A piece
  // locked by either while ↓ is held cuts the ↓ repeat until it is released.
  useGameLoop((dt) => {
    const run = runRef.current;
    if (!run || run.over) return;
    const current = readPad();
    // Only allocates a delta on the frames that brought new presses.
    const pressed = current === padSeenRef.current ? EMPTY_PAD_PRESSES : padPressDelta(current, padSeenRef.current);
    padSeenRef.current = current;
    const held = readHeld();
    const pad = runPadFrame(run.state, held, pressed, repeatRef.current, dt, run.rng);
    const stepped = stepFallingBlocks(pad.state, dt, run.rng);
    repeatRef.current = cutDownOnLock(pad.repeat, held, pieceLocked(pad.state, stepped));
    commit(run, stepped);
  }, paused);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      aria-label="Partida en curso"
      // Touches on the board never scroll, zoom, select or open the context menu (SPEC 12).
      style={{ display: "block", width: "100%", height: "auto", touchAction: "none", userSelect: "none", WebkitUserSelect: "none" }}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
