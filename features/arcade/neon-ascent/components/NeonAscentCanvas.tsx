"use client";

import { use, useEffect, useEffectEvent, useRef, type PointerEvent } from "react";
import { hudScale } from "@/features/arcade/lib/hud-scale";
import { EMPTY_PAD_PRESSES, padPressDelta } from "@/features/arcade/lib/pad-presses";
import { readArcadePalette } from "@/features/arcade/lib/palette";
import { createRng } from "@/features/arcade/lib/rng";
import { useGameLoop } from "@/features/arcade/lib/use-game-loop";
import { useKeyDown } from "@/features/arcade/lib/use-keys";
import { PAD_BUTTONS, type ArcadeCanvasProps, type GameStats, type PadPresses } from "@/features/arcade/model/arcade-game";
import { closeAscentAudio, getAscentAudio, unlockAscentAudio } from "@/features/arcade/neon-ascent/components/ascent-audio";
import { AscentSkinContext } from "@/features/arcade/neon-ascent/components/skin-context";
import { H, W } from "@/features/arcade/neon-ascent/engine/constants";
import { createAscentRenderCache, renderAscent, type TrailPoint } from "@/features/arcade/neon-ascent/engine/render";
import { ASCENT_SKINS, resolveAscentSkin, type AscentSkin, type AscentSkinId } from "@/features/arcade/neon-ascent/engine/skins";
import {
  ascentStats,
  createAscentState,
  keyToTaps,
  padToTaps,
  stepAscent,
  type AscentEvent,
  type AscentState,
} from "@/features/arcade/neon-ascent/engine/state";

type Run = {
  state: AscentState;
  rng: () => number;
  /** Last stats notified to React. */
  stats: GameStats;
  /** onGameOver already sent: the game no longer advances. */
  over: boolean;
};

/** Spark trail of the neon skin: 8 positions, 3 with prefers-reduced-motion. */
const TRAIL_LENGTH = 8;
const TRAIL_LENGTH_REDUCED = 3;

const sameStats = (a: GameStats, b: GameStats) => a.score === b.score && a.lives === b.lives && a.level === b.level;

/** Synthesized beep: frequency (Hz), duration (s), wave, volume, slide target and delay. */
type Beep = [freq: number, dur: number, type?: OscillatorType, vol?: number, slideTo?: number | null, delay?: number];
const SOUNDS: Record<AscentEvent, Beep[]> = {
  jump: [[520, 0.08, "square", 0.04, 880]],
  grab: [[220, 0.04, "triangle", 0.05]],
  orb: [[988, 0.06, "square", 0.04], [1318, 0.09, "square", 0.04, null, 0.06]],
  level: [523, 659, 784, 1046].map((f, i): Beep => [f, 0.09, "square", 0.05, null, i * 0.09]),
  die: [[320, 0.5, "sawtooth", 0.06, 50]],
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

type NeonAscentCanvasProps = ArcadeCanvasProps & {
  /**
   * Visual skin (SPEC 10, Skins). Never changes physics, hitboxes or score. Defaults to the
   * AscentSkinContext value (NeonAscentPlayer), which defaults to "classic".
   */
  skin?: AscentSkinId;
};

/**
 * NEON ASCENT canvas: owns the game state, loop, taps (pointer, keyboard and virtual pad) and
 * WebAudio beeps; obeys the container through ArcadeCanvasProps. P and Escape belong to the
 * container's pause.
 */
export function NeonAscentCanvas({ paused, runId, onStats, onGameOver, padPresses, padBus, skin: skinProp }: NeonAscentCanvasProps) {
  const contextSkin = use(AscentSkinContext);
  const skin = skinProp ?? contextSkin;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<Run | null>(null);
  /** Resolved skin (classic and neon follow the site tokens, read after mounting). */
  const skinRef = useRef<AscentSkin>(ASCENT_SKINS[skin]);
  const cacheRef = useRef(createAscentRenderCache());
  /** Enlarges the in-canvas texts (and the HUD band) when the canvas is displayed narrower than W. */
  const hudScaleRef = useRef(1);
  const coarseRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const pausedRef = useRef(paused);
  /** Taps since the last frame (pointer, keys and pad), consumed by the next step. */
  const tapsRef = useRef(0);
  /** Pad counters from props (legacy `padPresses`) and the bus (SPEC 16), and the ones already consumed (see PadPresses). */
  const padRef = useRef<PadPresses>(EMPTY_PAD_PRESSES);
  const padBusRef = useRef(padBus);
  const padSeenRef = useRef<PadPresses>(EMPTY_PAD_PRESSES);
  const trailRef = useRef<TrailPoint[]>([]);


  const paint = (state: AscentState) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const s = skinRef.current;
    renderAscent(
      ctx,
      state,
      s,
      {
        hudScale: hudScaleRef.current,
        glowScale: coarseRef.current ? s.glowMobile : 1,
        reducedMotion: reducedMotionRef.current,
        trail: trailRef.current,
        paused: pausedRef.current,
      },
      cacheRef.current,
    );
  };

  const repaint = useEffectEvent(() => {
    if (runRef.current) paint(runRef.current.state);
  });

  // The AudioContext (ascent-audio.ts) is created or resumed inside a user gesture: a tap, a key, or
  // a gamepad press (NeonAscentPlayer passes unlockAscentAudio as pad.onGesture). Closed on unmount.
  useEffect(() => closeAscentAudio, []);

  const playSounds = (events: readonly AscentEvent[]) => {
    const actx = getAscentAudio();
    if (!actx) return;
    for (const event of events) for (const beep of SOUNDS[event]) playBeep(actx, beep);
  };

  // Space, ↑ and W jump; ←/A and →/D only towards the opposite wall. No auto-repeat.
  useKeyDown(
    !paused,
    (code) => {
      const run = runRef.current;
      if (!run) return;
      const taps = keyToTaps(code, run.state.player);
      if (taps === 0) return;
      unlockAscentAudio();
      tapsRef.current += taps;
    },
    { ignoreRepeat: true },
  );

  // A tap anywhere on the canvas jumps (every finger counts); no zoom, scroll or selection.
  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    if (pausedRef.current) return;
    unlockAscentAudio();
    tapsRef.current += 1;
  };
  // On touch screens browsers count pointerup (not pointerdown) as the audio-unlocking gesture.
  const onPointerUp = () => {
    if (!pausedRef.current) unlockAscentAudio();
  };

  // Pad counters: keep the latest (the gamepad unlocks the audio itself, via pad.onGesture).
  useEffect(() => {
    padRef.current = padPresses ?? EMPTY_PAD_PRESSES;
  }, [padPresses]);
  useEffect(() => {
    padBusRef.current = padBus;
  }, [padBus]);
  /** Latest pad counters: the bus when the player passes one, else the props. Never allocates. */
  const readPad = () => padBusRef.current?.read() ?? padRef.current;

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

  // Touch screens halve the neon glow; prefers-reduced-motion stops glints, pulses and blade spin.
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      coarseRef.current = coarse.matches;
      reducedMotionRef.current = reduced.matches;
      repaint();
    };
    sync();
    coarse.addEventListener("change", sync);
    reduced.addEventListener("change", sync);
    return () => {
      coarse.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  // The CSS tokens are only reliable after mounting: the skin is resolved with the palette here,
  // and again whenever the skin changes (COLORES / SELECT), without pausing or restarting.
  useEffect(() => {
    skinRef.current = resolveAscentSkin(skin, readArcadePalette());
    trailRef.current = [];
    repaint();
  }, [skin]);

  // The loop is frozen while paused, so the dimmed shaft is painted (and removed) here. Taps and
  // pad presses made while paused are dropped.
  useEffect(() => {
    pausedRef.current = paused;
    tapsRef.current = 0;
    padSeenRef.current = readPad();
    repaint();
  }, [paused]);

  // A new game on mount (also when the route is shown again) and on every "JUGAR DE NUEVO".
  const startRun = useEffectEvent((seed: number) => {
    const rng = createRng(seed);
    const state = createAscentState(rng);
    const stats = ascentStats(state);
    runRef.current = { state, rng, stats, over: false };
    tapsRef.current = 0;
    padSeenRef.current = readPad();
    trailRef.current = [];
    paint(state);
    onStats(stats);
  });

  useEffect(() => {
    startRun(Date.now() + runId);
  }, [runId]);

  useGameLoop((dt) => {
    const run = runRef.current;
    if (!run || run.over) return;

    // Pad presses since the last frame become taps with the same rule as the keyboard.
    const current = readPad();
    if (current !== padSeenRef.current) {
      const delta = padPressDelta(current, padSeenRef.current);
      padSeenRef.current = current;
      for (const button of PAD_BUTTONS) {
        if (delta[button] > 0) tapsRef.current += delta[button] * padToTaps(button, run.state.player);
      }
    }

    const taps = tapsRef.current;
    tapsRef.current = 0;
    run.state = stepAscent(run.state, { taps }, dt, run.rng);

    const s = skinRef.current;
    if (s.trail && run.state.phase === "playing") {
      const max = reducedMotionRef.current ? TRAIL_LENGTH_REDUCED : TRAIL_LENGTH;
      const trail = trailRef.current;
      trail.push({ x: run.state.player.x, y: run.state.player.y });
      while (trail.length > max) trail.shift();
    } else if (trailRef.current.length) {
      trailRef.current = [];
    }

    paint(run.state);
    playSounds(run.state.events);

    const stats = ascentStats(run.state);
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
      aria-label="Partida en curso: toca para saltar"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onContextMenu={(e) => e.preventDefault()}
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
