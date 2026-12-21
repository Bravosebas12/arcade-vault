import { describe, expect, it } from "vitest";
import { arcadeArenaFit, COMPACT_CHROME_HEIGHT_PX, fitArenaScreen } from "@/features/arcade/lib/arena-fit";

const ASTEROIDS = { width: 800, height: 600 };
const FALLING_BLOCKS = { width: 420, height: 600 };

describe("fitArenaScreen", () => {
  it("keeps the 4:3 Asteroids screen size of before", () => {
    expect(fitArenaScreen(ASTEROIDS, { width: 1440, height: 900 })).toEqual({ width: 800, height: 600 });
    expect(fitArenaScreen(ASTEROIDS, { width: 1280, height: 720 })).toEqual({ width: 560, height: 420 });
  });

  it("fits a 7:10 canvas to the available height", () => {
    expect(fitArenaScreen(FALLING_BLOCKS, { width: 1440, height: 900 })).toEqual({ width: 420, height: 600 });
    expect(fitArenaScreen(FALLING_BLOCKS, { width: 1280, height: 720 })).toEqual({ width: 294, height: 420 });
  });

  it("never exceeds the logical canvas size", () => {
    expect(fitArenaScreen(ASTEROIDS, { width: 2560, height: 1440 })).toEqual({ width: 800, height: 600 });
    expect(fitArenaScreen(FALLING_BLOCKS, { width: 2560, height: 1440 })).toEqual({ width: 420, height: 600 });
  });

  it("is limited by the available width too", () => {
    expect(fitArenaScreen(ASTEROIDS, { width: 400, height: 900 })).toEqual({ width: 400, height: 300 });
    expect(fitArenaScreen(FALLING_BLOCKS, { width: 210, height: 900 })).toEqual({ width: 210, height: 300 });
  });

  it("keeps a minimum screen height on very short viewports", () => {
    expect(fitArenaScreen(ASTEROIDS, { width: 1440, height: 400 })).toEqual({ width: 320, height: 240 });
    expect(fitArenaScreen(FALLING_BLOCKS, { width: 1440, height: 400 })).toEqual({ width: 168, height: 240 });
  });
});

describe("arcadeArenaFit", () => {
  it("builds the CRT frame and screen styles from the canvas proportion", () => {
    const fit = arcadeArenaFit(FALLING_BLOCKS);
    expect(fit.frame).toEqual({
      maxWidth: "calc(min(420px, max(168px, calc((100dvh - 300px) * 420 / 600))) + 48px)",
      marginInline: "auto",
    });
    expect(fit.screen).toEqual({ aspectRatio: "420 / 600" });
  });

  it("keeps the Asteroids formula (4:3, capped at 800px)", () => {
    expect(arcadeArenaFit(ASTEROIDS).frame.maxWidth).toBe("calc(min(800px, max(320px, calc((100dvh - 300px) * 800 / 600))) + 48px)");
  });
});

describe("compact mode (SPEC 10, narrow portrait screens)", () => {
  const NEON_ASCENT = { width: 420, height: 640 };

  it("reserves COMPACT_CHROME_HEIGHT_PX (354) instead of the desktop chrome", () => {
    expect(COMPACT_CHROME_HEIGHT_PX).toBe(354);
    // 390×844 phone: 390 − 2 × 8 (player margins) − 2 × 6 (CRT padding) = 362 px of room.
    const screen = fitArenaScreen(NEON_ASCENT, { width: 362, height: 844 }, { compact: true });
    expect(screen.height).toBe(490);
    expect(screen.width).toBeCloseTo(321.56, 2);
    expect(screen.width).toBeGreaterThanOrEqual(310);
  });

  it("shrinks with Safari's toolbar visible (≈660 px of height)", () => {
    const screen = fitArenaScreen(NEON_ASCENT, { width: 362, height: 660 }, { compact: true });
    expect(screen.height).toBe(306);
    expect(screen.width).toBeCloseTo(200.8, 1);
  });

  it("never exceeds the logical canvas nor the available width", () => {
    expect(fitArenaScreen(NEON_ASCENT, { width: 600, height: 2000 }, { compact: true })).toEqual({ width: 420, height: 640 });
    expect(fitArenaScreen(NEON_ASCENT, { width: 210, height: 2000 }, { compact: true })).toEqual({ width: 210, height: 320 });
  });

  it("without the option, keeps the desktop formula", () => {
    expect(fitArenaScreen(FALLING_BLOCKS, { width: 1280, height: 720 }, { compact: false })).toEqual({ width: 294, height: 420 });
  });

  it("arcadeArenaFit passes the arena size as CSS variables instead of an inline width", () => {
    const fit = arcadeArenaFit(NEON_ASCENT, { compact: true });
    expect(fit.frame).toEqual({ "--arena-w": "420", "--arena-h": "640" });
    expect(fit.screen).toEqual({ aspectRatio: "420 / 640" });
  });
});

describe("compact mode for landscape 4:3 games in portrait (SPEC 11, METEOR STORM)", () => {
  const ASTEROIDS = { width: 800, height: 600 };

  it("is limited by the width on common phones", () => {
    expect(fitArenaScreen(ASTEROIDS, { width: 362, height: 844 }, { compact: true })).toEqual({ width: 362, height: 271.5 });
    expect(fitArenaScreen(ASTEROIDS, { width: 362, height: 664 }, { compact: true })).toEqual({ width: 362, height: 271.5 });
    expect(fitArenaScreen(ASTEROIDS, { width: 332, height: 640 }, { compact: true })).toEqual({ width: 332, height: 249 });
  });

  it("keeps the 240 px minimum height on very short screens (so the width still limits)", () => {
    // 568 − 354 = 214 < 240, so the height fit is 240 × 4/3 = 320 and the 292 px of room win.
    expect(fitArenaScreen(ASTEROIDS, { width: 292, height: 568 }, { compact: true })).toEqual({ width: 292, height: 219 });
  });
});

describe("compact mode for NEON SNAKE (672×520) in portrait (SPEC 14)", () => {
  const SNAKE = { width: 672, height: 520 };

  it("is limited by the width: 362×280 at 390 px and 332×≈257 at 360 px", () => {
    const at390 = fitArenaScreen(SNAKE, { width: 362, height: 844 }, { compact: true });
    expect(at390.width).toBe(362);
    expect(at390.height).toBeCloseTo(280.1, 1);
    const at360 = fitArenaScreen(SNAKE, { width: 332, height: 640 }, { compact: true });
    expect(at360.width).toBe(332);
    expect(at360.height).toBeCloseTo(256.9, 1);
  });

  it("keeps 362 px of width with Safari's toolbar visible (≈660 px of height)", () => {
    expect(fitArenaScreen(SNAKE, { width: 362, height: 660 }, { compact: true }).width).toBe(362);
  });
});
