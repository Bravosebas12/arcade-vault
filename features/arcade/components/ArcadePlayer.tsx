"use client";

import { useRouter } from "next/navigation";
import { useEffect, useReducer, useState, useSyncExternalStore, type ReactNode } from "react";
import { arcadeArenaFit, COMPACT_ARENA_CLASS, DEFAULT_ARENA_SIZE, type ArenaSize } from "@/features/arcade/lib/arena-fit";
import { createPadBus } from "@/features/arcade/lib/pad-bus";
import { arcadePlayReducer, initialArcadePlayState, isStopped } from "@/features/arcade/lib/play-state";
import { useBlockGameKeys } from "@/features/arcade/lib/use-keys";
import type { ArcadeCanvas, GameStats, PadButton } from "@/features/arcade/model/arcade-game";
import type { Game } from "@/features/games/model/game";
import { submitScore } from "@/features/leaderboard/actions/submit-score";
import { toPlayerName } from "@/features/leaderboard/lib/score-input";
import { CrtScreen } from "@/features/player/components/CrtScreen";
import { GameOverModal } from "@/features/player/components/GameOverModal";
import { Gamepad, type GamepadTheme } from "@/features/player/components/Gamepad";
import { Hud } from "@/features/player/components/Hud";
import { appendScore, readPlayerName, renameLastScore, savePlayerName } from "@/features/player/lib/score-storage";
import { useSession } from "@/features/session/SessionProvider";

/** Virtual gamepad under the CRT (SPEC 10). */
export type ArcadePadConfig = {
  /** Buttons without a function in this game: dimmed and `aria-disabled` (e.g. ["down"]). */
  disabled?: readonly PadButton[];
  /** Accessible names per button ("Saltar", "Saltar a la izquierda", ...). */
  labels?: Partial<Record<PadButton, string>>;
  /** Game name in the top strip: "ARCADE VAULT ◆ <brand>". Defaults to the game title. */
  brand?: string;
  /** Keyboard reminder under the gamepad (hidden in compact mode). */
  legend?: ReactNode;
  /** Gamepad look when there is no `skin` prop (default "classic"); `skin.theme` wins. */
  theme?: GamepadTheme;
  /** Called inside the user gesture of each gamepad press (e.g. to unlock the game's WebAudio on iOS). */
  onGesture?: () => void;
};

/** Current skin and the COLORES button / SELECT (SPEC 10). The game owns the skin state. */
export type ArcadeSkinControl = {
  /** Shown as "COLORES: <label>" on desktop ("CLASSIC", "NEON", "RETRO"). */
  label: string;
  /** Gamepad look for this skin. */
  theme: GamepadTheme;
  /** Switch to the next skin, without pausing or restarting. */
  onCycle: () => void;
};

type ArcadePlayerProps = {
  game: Game;
  Canvas: ArcadeCanvas;
  /** Logical canvas size: the CRT takes its proportion and never grows past it (default 800×600, 4:3). */
  arena?: ArenaSize;
  /**
   * Compact layout on narrow portrait screens (≤ 620px), for any game played in portrait on phones
   * (vertical games and, since SPEC 11 and 14, landscape games such as METEOR STORM 800×600 and NEON
   * SNAKE 672×520, limited by the width, with the gamepad below): HUD with buttons
   * only, 6px CRT frame without its footer, compact gamepad, and the "GIRA EL MÓVIL" notice (which
   * pauses) on touch phones in landscape. Default false.
   */
  compact?: boolean;
  /**
   * Shows the virtual gamepad under the CRT. START toggles the pause, SELECT calls `skin.onCycle`,
   * and the d-pad, A and B reach the canvas through `padBus`: presses (ignored while paused or
   * stopped) and, since SPEC 11, the buttons held right now.
   */
  pad?: ArcadePadConfig;
  /** Shows the COLORES button in the HUD and enables SELECT. */
  skin?: ArcadeSkinControl;
  /** Shows "REGRESAR AL ARCADE VAULT" (with a back arrow) in the HUD: resets the player and goes to the Home. */
  home?: boolean;
  /** Hides the HUD's "Vidas" stat, for games without lives that don't want "—" (NEON ASCENT). Default false. */
  hideLives?: boolean;
};

function isTextInput(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
}

// av_player_name is read through useSyncExternalStore with a null server snapshot, so it is only
// read after mount (never during SSR/hydration); the snapshot is a string, so it stays stable.
const subscribeNoop = () => () => {};
const getServerName = () => null;

// Phones only: a screen whose short side is ≤ 620px (the compact-mode cut). Tablets in landscape
// have room for the vertical shaft, so they play without the notice.
const PHONE_MAX_SHORT_SIDE_PX = 620;

// Touch phone held in landscape. Uses screen.orientation.type rather than the `orientation` media
// query, which also flips when the Android keyboard opens. Read only after mount (false on the
// server and during hydration).
const COARSE_QUERY = "(pointer: coarse)";
function subscribeLandscapeTouch(onChange: () => void) {
  const coarse = window.matchMedia(COARSE_QUERY);
  const orientation = window.screen.orientation;
  coarse.addEventListener("change", onChange);
  orientation?.addEventListener("change", onChange);
  window.addEventListener("resize", onChange);
  return () => {
    coarse.removeEventListener("change", onChange);
    orientation?.removeEventListener("change", onChange);
    window.removeEventListener("resize", onChange);
  };
}
function getLandscapeTouch() {
  const type = window.screen.orientation?.type;
  return (
    window.matchMedia(COARSE_QUERY).matches &&
    type !== undefined &&
    type.startsWith("landscape") &&
    Math.min(window.screen.width, window.screen.height) <= PHONE_MAX_SHORT_SIDE_PX
  );
}
const getServerLandscapeTouch = () => false;

/** Time the canvas "GAME OVER" stays visible before the save-score modal opens. */
const GAME_OVER_MODAL_DELAY_MS = 1500;

/** Player for real games: owns pause, FIN, restart and the save-score modal; the canvas obeys through props. */
export function ArcadePlayer({ game, Canvas, arena = DEFAULT_ARENA_SIZE, compact = false, pad, skin, home = false, hideLives = false }: ArcadePlayerProps) {
  const router = useRouter();
  const { user } = useSession();
  const [state, dispatch] = useReducer(arcadePlayReducer, initialArcadePlayState);
  // null until the player edits it, so the default follows the remembered name or the session once hydrated.
  const [editedName, setEditedName] = useState<string | null>(null);
  const rememberedName = useSyncExternalStore(subscribeNoop, readPlayerName, getServerName);
  // An account always signs with its own name, unless the server no longer knows the session (nameTaken).
  const accountName = user && !state.nameTaken ? user.name : null;
  const name = accountName ?? editedName ?? rememberedName ?? "INVITADO";
  // Gamepad presses outside React state (SPEC 16): a press never re-renders the player, the HUD or
  // the CRT. Monotonic counters (see PadPresses); never reset, the canvas syncs its copy on each runId.
  const [padBus] = useState(createPadBus);
  const landscapeTouch = useSyncExternalStore(subscribeLandscapeTouch, getLandscapeTouch, getServerLandscapeTouch);

  const stopped = isStopped(state);
  const fit = arcadeArenaFit(arena, { compact });
  const showRotateNotice = compact && landscapeTouch && !stopped;

  // P and Escape toggle the pause while the game is running (no game over, no modal).
  useEffect(() => {
    if (stopped) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isTextInput(e.target)) return;
      if (e.code === "KeyP" || e.code === "Escape") dispatch({ type: "togglePause" });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stopped]);

  // Turning the phone to landscape pauses (never resumes); the player resumes by hand afterwards.
  useEffect(() => {
    if (showRotateNotice) dispatch({ type: "pause" });
  }, [showRotateNotice]);

  // A natural game over shows the canvas "GAME OVER" first and opens the modal afterwards. The
  // cleanup cancels the timer on restart, on FIN (which opens the modal itself) and when the route
  // is hidden (Cache Components keeps it mounted but cleans up its effects; showing it again
  // re-runs the effect, so the pending modal still opens after the delay).
  useEffect(() => {
    if (!state.gameOverPending) return;
    const timer = window.setTimeout(() => dispatch({ type: "revealGameOver" }), GAME_OVER_MODAL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state.gameOverPending]);

  // During that delay the canvas no longer reads the keyboard, so keep arrows/space from scrolling.
  useBlockGameKeys(state.gameOverPending);

  // No button stays "stuck" if the system steals the finger without pointercancel (incoming call,
  // app switch): losing the window focus or hiding the tab releases every held button (SPEC 11).
  const hasPad = pad !== undefined;
  useEffect(() => {
    if (!hasPad) return;
    const releaseAll = () => padBus.releaseAll();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") releaseAll();
    };
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hasPad, padBus]);

  const restart = () => {
    dispatch({ type: "restart" });
    setEditedName(null);
    padBus.releaseAll();
  };

  // Cache Components keeps the route state alive after navigating away, so reset before leaving.
  const leaveTo = (href: string) => {
    restart();
    router.push(href);
  };

  // START and SELECT are the HUD's PAUSA and COLORES. Game buttons are always marked as held (the
  // canvas ignores them while paused, and a button still held on resume acts from then on, like a
  // key), but their presses only count while the game runs. Neither re-renders the player.
  const onPad = (button: PadButton) => {
    if (button === "start") dispatch({ type: "togglePause" });
    else if (button === "select") skin?.onCycle();
    else {
      padBus.hold(button, true);
      if (!state.paused && !stopped) padBus.press(button);
    }
  };

  // Idempotent: pointerup is followed by lostpointercapture.
  const onPadRelease = (button: PadButton) => {
    if (button !== "start" && button !== "select") padBus.hold(button, false);
  };

  // Local copy first and "saved" right away: the remote save never blocks the player,
  // and its failures are only logged on the server. The exception is a guest using the name of an
  // account: the modal asks for another one, and the retry renames the entry already saved here.
  const save = () => {
    const playerName = toPlayerName(name);
    const score = state.stats.score;
    const { runId } = state;
    if (state.nameTaken) renameLastScore(game.id, score, playerName);
    else appendScore({ game: game.id, score, name: playerName });
    if (accountName === null) savePlayerName(playerName);
    dispatch({ type: "saved" });
    submitScore({ gameId: game.id, score, name: playerName })
      .then((result) => {
        if (result.status === "error" && result.reason === "name_taken") dispatch({ type: "nameTaken", runId });
      })
      .catch(() => {});
  };

  const padDisabled: readonly PadButton[] = pad ? [...(pad.disabled ?? []), ...(skin ? [] : ["select" as const])] : [];

  return (
    <div className={"av-player fade-in" + (compact ? " " + COMPACT_ARENA_CLASS : "")}>
      <Hud
        name={name}
        score={state.stats.score}
        lives={state.stats.lives}
        hideLives={hideLives}
        level={state.stats.level}
        paused={state.paused}
        onTogglePause={() => dispatch({ type: "togglePause" })}
        onEnd={() => dispatch({ type: "end" })}
        onExit={() => leaveTo(`/juegos/${game.id}`)}
        skinLabel={skin?.label}
        onCycleSkin={skin?.onCycle}
        onHome={home ? () => leaveTo("/") : undefined}
      />

      <CrtScreen title={game.title} paused={state.paused} frameStyle={fit.frame} screenStyle={fit.screen}>
        <Canvas
          paused={state.paused || stopped}
          runId={state.runId}
          onStats={(stats: GameStats) => dispatch({ type: "stats", stats })}
          onGameOver={(stats: GameStats) => dispatch({ type: "gameOver", stats })}
          {...(pad ? { padBus } : {})}
        />
      </CrtScreen>

      {pad && (
        <Gamepad
          onPress={onPad}
          onRelease={onPadRelease}
          disabled={padDisabled}
          theme={skin?.theme ?? pad.theme ?? "classic"}
          brand={pad.brand ?? game.title}
          legend={pad.legend}
          labels={pad.labels}
          compact={compact}
          onGesture={pad.onGesture}
        />
      )}

      {showRotateNotice && (
        <div className="av-rotate-notice" role="alert">
          <div className="pixel neon-magenta" style={{ fontSize: 18 }}>GIRA EL MÓVIL</div>
          <div className="mono" style={{ fontSize: 12, color: "var(--ink-dim)", letterSpacing: "0.14em" }}>{game.title} SE JUEGA EN VERTICAL</div>
        </div>
      )}

      {state.over && (
        <GameOverModal
          score={state.stats.score}
          name={name}
          nameLocked={accountName !== null}
          nameTaken={state.nameTaken}
          saved={state.saved}
          onNameChange={(value) => setEditedName(value.toUpperCase().slice(0, 10))}
          onSave={save}
          onRestart={restart}
          onBackToVault={() => leaveTo("/biblioteca")}
        />
      )}
    </div>
  );
}
