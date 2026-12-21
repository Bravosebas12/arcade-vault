"use client";

import { use, useEffect, useEffectEvent, useRef, type PointerEvent } from "react";
import { hudScale } from "@/features/arcade/lib/hud-scale";
import { EMPTY_PAD_PRESSES, padPressDelta } from "@/features/arcade/lib/pad-presses";
import { readArcadePalette } from "@/features/arcade/lib/palette";
import { createRng } from "@/features/arcade/lib/rng";
import { useGameLoop } from "@/features/arcade/lib/use-game-loop";
import { useKeyDown } from "@/features/arcade/lib/use-keys";
import { PAD_BUTTONS, type ArcadeCanvasProps, type GameStats, type PadPresses } from "@/features/arcade/model/arcade-game";
import { closeCrossAudio, getCrossAudio, setCrossAudioPaused, unlockCrossAudio } from "@/features/arcade/circuit-cross/components/cross-audio";
import { CrossSkinContext } from "@/features/arcade/circuit-cross/components/skin-context";
import { H, SWIPE_MIN_PX, W, type Dir } from "@/features/arcade/circuit-cross/engine/constants";
import { createCrossRenderCache, renderCross, type RenderOptions } from "@/features/arcade/circuit-cross/engine/render";
import { CROSS_SKINS, resolveCrossSkin, type CrossSkin, type CrossSkinId } from "@/features/arcade/circuit-cross/engine/skins";
import {
  advanceCross,
  createCrossState,
  crossStats,
  keyToDir,
  padToDir,
  swipeToDir,
  type CrossEvent,
  type CrossState,
} from "@/features/arcade/circuit-cross/engine/state";

type Run = {
  state: CrossState;
  rng: () => number;
  /** Last stats notified to React. */
  stats: GameStats;
  /** onGameOver already sent: the game no longer advances. */
  over: boolean;
};

/** Stats changed since the last notification (compared field by field: no object per frame). */
const statsChanged = (state: CrossState, last: GameStats) => state.score !== last.score || state.lives !== last.lives || state.level !== last.level;

/** Synthesized beep: frequency (Hz), duration (s), wave, volume, slide target and delay. */
type Beep = [freq: number, dur: number, type?: OscillatorType, vol?: number, slideTo?: number | null, delay?: number];
const SOUNDS: Record<CrossEvent, Beep[]> = {
  hop: [[440, 0.05, "square", 0.035, 660]],
  bump: [[140, 0.06, "triangle", 0.05]],
  packet: [[880, 0.06, "square", 0.04], [1175, 0.08, "square", 0.04, null, 0.06]],
  deliver: [[659, 0.07, "square", 0.045], [988, 0.12, "square", 0.045, null, 0.07]],
  round: [523, 659, 784, 1046, 1318].map((f, i): Beep => [f, 0.09, "square", 0.05, null, i * 0.09]),
  die: [[300, 0.45, "sawtooth", 0.06, 60]],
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

type CircuitCrossCanvasProps = ArcadeCanvasProps & {
  /** Visual skin (SPEC 15, Skins). Never changes physics or score. Defaults to CrossSkinContext. */
  skin?: CrossSkinId;
};

/**
 * CIRCUIT CROSS canvas: owns the game state, loop, input (keys, swipes and virtual pad) and
 * WebAudio beeps; obeys the container through ArcadeCanvasProps. P and Escape belong to the
 * container's pause.
 */
export function CircuitCrossCanvas({ paused, runId, onStats, onGameOver, padPresses, padBus, skin: skinProp }: CircuitCrossCanvasProps) {
  const contextSkin = use(CrossSkinContext);
  const skin = skinProp ?? contextSkin;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<Run | null>(null);
  /** Resolved skin (classic and neon follow the site tokens, read after mounting). */
  const skinRef = useRef<CrossSkin>(CROSS_SKINS[skin]);
  /** Board, sprites, HUD and scanlines painted once (SPEC 16); emptied by renderCross when the skin, glow or text scale change. */
  const cacheRef = useRef(createCrossRenderCache());
  const renderOptsRef = useRef<RenderOptions>({ hudScale: 1, glowScale: 1, reducedMotion: false, paused: false });
  /** Enlarges the in-canvas texts when the canvas is displayed narrower than W. */
  const hudScaleRef = useRef(1);
  const coarseRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const pausedRef = useRef(paused);
  /**
   * Directions since the last frame (keys, swipes and pad), consumed by the next step. The input
   * object is reused on every frame (SPEC 16): its array is emptied in place, never replaced.
   */
  const inputRef = useRef<{ dirs: Dir[] }>({ dirs: [] });
  /** Pad counters from props (legacy `padPresses`) and the bus (SPEC 16), and the ones already consumed (see PadPresses). */
  const padRef = useRef<PadPresses>(EMPTY_PAD_PRESSES);
  const padBusRef = useRef(padBus);
  const padSeenRef = useRef<PadPresses>(EMPTY_PAD_PRESSES);
  /** Start of the current drag on the canvas (CSS px). */
  const dragRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const paint = (state: CrossState) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const s = skinRef.current;
    // One options object, refreshed in place on each paint (no object per frame).
    const opts = renderOptsRef.current;
    opts.hudScale = hudScaleRef.current;
    opts.glowScale = coarseRef.current ? s.glowMobile : 1;
    opts.reducedMotion = reducedMotionRef.current;
    opts.paused = pausedRef.current;
    renderCross(ctx, state, s, opts, cacheRef.current);
  };

  const repaint = useEffectEvent(() => {
    if (runRef.current) paint(runRef.current.state);
  });

  // The AudioContext (cross-audio.ts) is created or resumed inside a user gesture; closed on unmount.
  useEffect(() => closeCrossAudio, []);

  const playSounds = (events: readonly CrossEvent[]) => {
    const actx = getCrossAudio();
    if (!actx) return;
    for (const event of events) for (const beep of SOUNDS[event]) playBeep(actx, beep);
  };

  // Arrows / WASD hop; Space hops up. One cell per physical press (no auto-repeat).
  useKeyDown(
    !paused,
    (code) => {
      const dir = keyToDir(code);
      if (!dir) return;
      unlockCrossAudio();
      inputRef.current.dirs.push(dir);
    },
    { ignoreRepeat: true },
  );

  // Swipe on the canvas: the dominant axis of the drag; a short touch hops up. No zoom or scroll.
  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    if (pausedRef.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== e.pointerId) return;
    dragRef.current = null;
    if (pausedRef.current) return;
    // Browsers count pointerup (not pointerdown) as the audio-unlocking gesture on touch screens.
    unlockCrossAudio();
    inputRef.current.dirs.push(swipeToDir(e.clientX - drag.x, e.clientY - drag.y, SWIPE_MIN_PX));
  };
  const onPointerCancel = () => {
    dragRef.current = null;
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

  // Touch screens halve the neon glow; prefers-reduced-motion stops waves and pulses.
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
    skinRef.current = resolveCrossSkin(skin, readArcadePalette());
    repaint();
  }, [skin]);

  // The loop is frozen while paused, so the dimmed board is painted (and removed) here. Input made
  // while paused is dropped, and the beeps are suspended until play continues.
  useEffect(() => {
    pausedRef.current = paused;
    setCrossAudioPaused(paused);
    inputRef.current.dirs.length = 0;
    dragRef.current = null;
    padSeenRef.current = readPad();
    repaint();
  }, [paused]);

  // A new game on mount (also when the route is shown again) and on every "JUGAR DE NUEVO".
  const startRun = useEffectEvent((seed: number) => {
    const rng = createRng(seed);
    const state = createCrossState(rng);
    const stats = crossStats(state);
    runRef.current = { state, rng, stats, over: false };
    inputRef.current.dirs.length = 0;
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

    // Pad presses since the last frame become directions.
    const current = readPad();
    if (current !== padSeenRef.current) {
      const delta = padPressDelta(current, padSeenRef.current);
      padSeenRef.current = current;
      for (const button of PAD_BUTTONS) {
        const dir = padToDir(button);
        for (let i = 0; dir && i < delta[button]; i++) inputRef.current.dirs.push(dir);
      }
    }

    // The canvas owns its state: advance it in place (SPEC 16), then empty the consumed directions.
    advanceCross(run.state, inputRef.current, dt, run.rng);
    inputRef.current.dirs.length = 0;

    paint(run.state);
    playSounds(run.state.events);

    if (statsChanged(run.state, run.stats)) {
      run.stats = crossStats(run.state);
      onStats(run.stats);
    }
    if (run.state.phase === "gameover") {
      run.over = true;
      onGameOver(run.stats);
    }
  }, paused);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      aria-label="Partida en curso: desliza o usa las flechas para moverte"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel}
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
