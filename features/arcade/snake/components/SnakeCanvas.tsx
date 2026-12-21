"use client";

import { useEffect, useEffectEvent, useRef, type PointerEvent } from "react";
import { hudScale } from "@/features/arcade/lib/hud-scale";
import { EMPTY_PAD_PRESSES, padPressDelta } from "@/features/arcade/lib/pad-presses";
import { DEFAULT_ARCADE_PALETTE, readArcadePalette } from "@/features/arcade/lib/palette";
import { useGameLoop } from "@/features/arcade/lib/use-game-loop";
import { createRng } from "@/features/arcade/lib/rng";
import { swipeDirection, SWIPE_THRESHOLD_PX } from "@/features/arcade/lib/swipe";
import { useKeyDown } from "@/features/arcade/lib/use-keys";
import type { ArcadeCanvasProps, GameStats, PadPresses } from "@/features/arcade/model/arcade-game";
import { closeSnakeAudio, getSnakeAudio, unlockSnakeAudio } from "@/features/arcade/snake/components/snake-audio";
import { H, W, type Direction } from "@/features/arcade/snake/engine/constants";
import { KEY_DIRS, snakeTurns } from "@/features/arcade/snake/engine/input";
import { buildFruitAtlas, drawSnakeGame, type FruitAtlas } from "@/features/arcade/snake/engine/render";
import { createSnakeState, snakeStats, stepSnake, type SnakeEvent, type SnakeState } from "@/features/arcade/snake/engine/state";

type Run = {
  state: SnakeState;
  rng: () => number;
  /** Last stats notified to React. */
  stats: GameStats;
  /** onGameOver already sent: the game no longer advances. */
  over: boolean;
};

/** Where the current swipe started (CSS px), and the pointer that draws it. */
type SwipeAnchor = { id: number; x: number; y: number };

const sameStats = (a: GameStats, b: GameStats) => a.score === b.score && a.lives === b.lives && a.level === b.level;

/** Synthesized beeps of the prototype: frequency (Hz), duration (s), wave, volume, slide target and delay. */
type Beep = [freq: number, dur: number, type?: OscillatorType, vol?: number, slideTo?: number | null, delay?: number];
const SOUNDS: Record<SnakeEvent, Beep[]> = {
  eat: [[660, 0.07]],
  bonus: [[784, 0.08], [1046, 0.12, "square", 0.05, null, 0.08]],
  die: [[300, 0.4, "sawtooth", 0.06, 60]],
  level: [523, 659, 784, 1046].map((f, i): Beep => [f, 0.09, "square", 0.05, null, i * 0.09]),
};

function playBeep(actx: AudioContext, [freq, dur, type = "square", vol = 0.05, slideTo = null, delay = 0]: Beep) {
  const t0 = actx.currentTime + delay;
  const osc = actx.createOscillator();
  const gain = actx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(actx.destination);
  osc.start(t0);
  osc.stop(t0 + dur);
}

/**
 * Neon Snake canvas: owns the game state, loop, keyboard, virtual gamepad and swipes (SPEC 14) and
 * WebAudio beeps; obeys the container through ArcadeCanvasProps. P and Escape belong to the
 * container's pause. Every input becomes a turn of SnakeInput.turns, so the engine's queue rules
 * (no repeat, no U-turn, at most 2 pending) apply to all of them alike.
 */
export function SnakeCanvas({ paused, runId, onStats, onGameOver, padBus }: ArcadeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<Run | null>(null);
  const paletteRef = useRef(DEFAULT_ARCADE_PALETTE);
  /** Enlarges the in-canvas texts when the canvas is displayed narrower than W (phones). */
  const hudScaleRef = useRef(1);
  const pausedRef = useRef(paused);
  const atlasRef = useRef<FruitAtlas | null>(null);
  /** Turn presses (keys and swipes) since the last frame, in order, consumed by the next step. */
  const turnsRef = useRef<Direction[]>([]);
  /** The gamepad bus (SPEC 16) and the press counters already consumed (see PadPresses). */
  const padBusRef = useRef(padBus);
  const padSeenRef = useRef<PadPresses>(EMPTY_PAD_PRESSES);
  const swipeRef = useRef<SwipeAnchor | null>(null);

  const paint = (state: SnakeState) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    // The fruit atlas is painted on the first frame drawn (always after mounting).
    const atlas = (atlasRef.current ??= buildFruitAtlas());
    if (atlas) drawSnakeGame(ctx, state, atlas, paletteRef.current, { paused: pausedRef.current, hudScale: hudScaleRef.current });
  };

  const repaint = useEffectEvent(() => {
    if (runRef.current) paint(runRef.current.state);
  });

  // The AudioContext (snake-audio.ts) is created or resumed inside a user gesture: a key, a swipe,
  // or a gamepad press (SnakePlayer passes unlockSnakeAudio as pad.onGesture). Closed on unmount.
  useEffect(() => closeSnakeAudio, []);

  const playSounds = (events: readonly SnakeEvent[]) => {
    const actx = getSnakeAudio();
    if (!actx) return;
    for (const event of events) for (const beep of SOUNDS[event]) playBeep(actx, beep);
  };

  useKeyDown(!paused, (code) => {
    unlockSnakeAudio();
    const dir = KEY_DIRS[code];
    if (dir) turnsRef.current.push(dir);
  });

  // The loop reads the bus and turns the new presses into turns.
  useEffect(() => {
    padBusRef.current = padBus;
  }, [padBus]);
  /** Latest press counters; without a gamepad, none. Never allocates. */
  const readPad = () => padBusRef.current?.read() ?? EMPTY_PAD_PRESSES;

  // Swipes on the canvas (secondary input): every SWIPE_THRESHOLD_PX travelled from the anchor along
  // the dominant axis is one turn, and the anchor moves there, so an "L" stroke gives two turns. A tap
  // without moving does nothing. Only the primary finger; ignored while paused or stopped.
  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    if (pausedRef.current || !e.isPrimary) return;
    unlockSnakeAudio();
    swipeRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    // Keeps the stroke when the finger leaves the canvas.
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const anchor = swipeRef.current;
    if (!anchor || anchor.id !== e.pointerId || pausedRef.current) return;
    const dir = swipeDirection(e.clientX - anchor.x, e.clientY - anchor.y, SWIPE_THRESHOLD_PX);
    if (!dir) return;
    turnsRef.current.push(dir);
    swipeRef.current = { id: anchor.id, x: e.clientX, y: e.clientY };
  };

  const endSwipe = (e: PointerEvent<HTMLCanvasElement>) => {
    if (swipeRef.current?.id === e.pointerId) swipeRef.current = null;
  };

  // On touch screens browsers count pointerup (not pointerdown) as the audio-unlocking gesture.
  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!pausedRef.current) unlockSnakeAudio();
    endSwipe(e);
  };

  // Follows the displayed width; repaints so a paused or finished game also updates its texts.
  const onResize = useEffectEvent((displayedWidth: number) => {
    const scale = hudScale(W, displayedWidth);
    if (scale === hudScaleRef.current) return;
    hudScaleRef.current = scale;
    repaint();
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
    repaint();
  }, []);

  // The loop is frozen while paused, so the dimmed board is painted (and removed) here.
  // Presses, pad presses and swipes made while paused are dropped.
  useEffect(() => {
    pausedRef.current = paused;
    turnsRef.current = [];
    padSeenRef.current = readPad();
    swipeRef.current = null;
    repaint();
  }, [paused]);

  // A new game on mount (also when the route is shown again) and on every "JUGAR DE NUEVO".
  const startRun = useEffectEvent((seed: number) => {
    const rng = createRng(seed);
    const state = createSnakeState(rng);
    const stats = snakeStats(state);
    runRef.current = { state, rng, stats, over: false };
    turnsRef.current = [];
    // A new game syncs the consumed pad counters without acting on them.
    padSeenRef.current = readPad();
    swipeRef.current = null;
    paint(state);
    onStats(stats);
  });

  useEffect(() => {
    startRun(Date.now() + runId);
  }, [runId]);

  useGameLoop((dt) => {
    const run = runRef.current;
    if (!run || run.over) return;
    // Keys and swipes in their order, then this frame's pad presses ordered by padTurns.
    let turns = turnsRef.current;
    turnsRef.current = [];
    const current = readPad();
    if (current !== padSeenRef.current) {
      turns = snakeTurns(turns, padPressDelta(current, padSeenRef.current), run.state);
      padSeenRef.current = current;
    }
    run.state = stepSnake(run.state, { turns }, dt, run.rng);
    paint(run.state);
    playSounds(run.state.events);

    const stats = snakeStats(run.state);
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
      aria-label="Partida en curso: desliza o usa la cruceta para girar"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={endSwipe}
      onLostPointerCapture={endSwipe}
      onContextMenu={(e) => e.preventDefault()}
      // Touches on the canvas never scroll, zoom or select the page (SPEC 14).
      style={{
        display: "block",
        width: "100%",
        height: "auto",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
        WebkitTapHighlightColor: "transparent",
      }}
    />
  );
}
