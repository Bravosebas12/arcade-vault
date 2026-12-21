import type { CSSProperties } from "react";

// Real games render their canvas inside the prototype CRT, whose .crt-screen is 4:3 and as wide as
// the player (up to 1004px), so the arena outgrew the viewport. ArcadePlayer narrows the CRT frame
// to the game's canvas proportion instead, so every real game inherits the fit; the simulated
// player keeps the prototype size.

/** Logical canvas size of a real game: the screen keeps its proportion and is never upscaled past it. */
export type ArenaSize = { width: number; height: number };

/** Logical canvas size of the first real game (Asteroids, 4:3); the default proportion. */
export const DEFAULT_ARENA_SIZE: ArenaSize = { width: 800, height: 600 };

/**
 * Vertical space around the CRT screen on desktop: nav (70 at 1440px, 85 at 1280px) + player top
 * margin (32) + player HUD (73) + HUD margin (18) + CRT padding (2 × 24) + bottom bar margin and
 * line (14 + 12) + the CRT outer shadow (7) and a little slack.
 */
const CHROME_HEIGHT_PX = 300;

/**
 * Vertical space around the CRT screen in compact mode (SPEC 10), on narrow portrait screens of an
 * immersive game (no nav bar), vertical (NEON ASCENT) or landscape 4:3 played in portrait (METEOR
 * STORM, SPEC 11): player margin (8) + HUD with only its buttons, in two rows at most
 * (≈112) + HUD margin (8) + CRT padding (2 × 6, no bottom bar) + gap to the gamepad (16) + compact
 * gamepad (≈190) + bottom margin (8). Mirrored by `.av-arena-compact` in globals.css.
 */
export const COMPACT_CHROME_HEIGHT_PX = 354;

/** Smallest screen height, so very short viewports (landscape phones) keep a playable arena. */
const MIN_SCREEN_HEIGHT_PX = 240;

/** CRT padding on each side (.crt in globals.css). */
const CRT_PADDING_PX = 24;

/** CRT padding on each side in compact mode (.av-arena-compact in globals.css). */
export const COMPACT_CRT_PADDING_PX = 6;

/** Class that ArcadePlayer adds to `.av-player` in compact mode; its CSS lives in globals.css. */
export const COMPACT_ARENA_CLASS = "av-arena-compact";

export type ArenaFitOptions = {
  /**
   * Compact layout of narrow portrait screens (≤ 620px): reserves COMPACT_CHROME_HEIGHT_PX instead
   * of the desktop chrome. Only the formula changes; the caller decides when it applies (the CSS
   * does it with a media query).
   */
  compact?: boolean;
};

/**
 * Screen size for a viewport, with the same formula as the CSS of arcadeArenaFit: as tall as the
 * viewport height minus the chrome allows (at least MIN_SCREEN_HEIGHT_PX), never wider than the
 * available width nor larger than the logical canvas. `available.width` is the room for the screen
 * (inside the CRT padding) and `available.height` the viewport height.
 */
export function fitArenaScreen(arena: ArenaSize, available: ArenaSize, options: ArenaFitOptions = {}): ArenaSize {
  const chrome = options.compact ? COMPACT_CHROME_HEIGHT_PX : CHROME_HEIGHT_PX;
  const heightFit = (Math.max(MIN_SCREEN_HEIGHT_PX, available.height - chrome) * arena.width) / arena.height;
  const width = Math.min(arena.width, heightFit, available.width);
  return { width, height: (width * arena.height) / arena.width };
}

/**
 * Inline styles for the real games' CRT: the frame is centered and as wide as the fitted screen
 * plus its padding (a block element, so the available width limits it too), and the screen takes
 * the canvas proportion instead of the prototype 4:3.
 *
 * With `compact`, the frame width can't be inline (a media query must switch it), so the frame only
 * gets the arena size as the CSS variables `--arena-w` / `--arena-h`, and `.av-arena-compact .crt`
 * (globals.css) applies the desktop formula above and the compact one at ≤ 620px portrait. The
 * caller adds COMPACT_ARENA_CLASS to the player root.
 */
export function arcadeArenaFit(arena: ArenaSize, options: ArenaFitOptions = {}): { frame: CSSProperties; screen: CSSProperties } {
  const screen: CSSProperties = { aspectRatio: `${arena.width} / ${arena.height}` };
  if (options.compact) {
    const frame = { "--arena-w": String(arena.width), "--arena-h": String(arena.height) } as CSSProperties;
    return { frame, screen };
  }
  const minWidth = (MIN_SCREEN_HEIGHT_PX * arena.width) / arena.height;
  const screenWidth = `min(${arena.width}px, max(${minWidth}px, calc((100dvh - ${CHROME_HEIGHT_PX}px) * ${arena.width} / ${arena.height})))`;
  return {
    frame: { maxWidth: `calc(${screenWidth} + ${2 * CRT_PADDING_PX}px)`, marginInline: "auto" },
    screen,
  };
}
