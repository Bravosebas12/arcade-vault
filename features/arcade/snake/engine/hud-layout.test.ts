import { describe, expect, it } from "vitest";
import { hudScale } from "@/features/arcade/lib/hud-scale";
import { W } from "@/features/arcade/snake/engine/constants";
import { MAX_HUD_FONT, snakeHudLayout, type SnakeHudInput } from "@/features/arcade/snake/engine/hud-layout";

const START: SnakeHudInput = { score: 0, level: 1, mapName: "ARENA", fruitsInMap: 0 };
/** Longest realistic texts: 6-digit score, two-digit map, "9/10". */
const WORST: SnakeHudInput = { score: 999_990, level: 12, mapName: "LABERINTO", fruitsInMap: 9 };

describe("snakeHudLayout", () => {
  it("at scale 1 uses a 10 px font and the full texts", () => {
    const layout = snakeHudLayout(START, 1);
    expect(layout.font).toBe(10);
    expect(layout.scoreText).toBe("PUNTOS 000000");
    expect(layout.mapText).toBe("MAPA 1 · ARENA");
  });

  it("caps the font at 24 (10 × MAX_HUD_SCALE)", () => {
    expect(MAX_HUD_FONT).toBe(24);
    expect(snakeHudLayout(START, 2.4).font).toBe(24);
  });

  it("shows the texts at ≥ 10 CSS px on the compact boards (332 and 362 px wide)", () => {
    for (const shown of [332, 362, 280]) {
      const layout = snakeHudLayout(START, hudScale(W, shown));
      expect((layout.font * shown) / W).toBeGreaterThanOrEqual(10 - 1e-9);
    }
  });

  it("the estimated width of every text (1 em per char) fits in 672", () => {
    for (const shown of [672, 600, 500, 400, 362, 332, 300, 280, 240]) {
      for (const input of [START, WORST]) {
        const layout = snakeHudLayout(input, hudScale(W, shown));
        expect(layout.width).toBeLessThanOrEqual(W);
      }
    }
  });

  it("drops 'PUNTOS' only when it does not fit", () => {
    const wide = snakeHudLayout(WORST, 1);
    expect(wide.scoreText).toBe("PUNTOS 999990");
    const narrow = snakeHudLayout(WORST, hudScale(W, 332));
    expect(narrow.scoreText).toBe("999990");
    expect(narrow.mapText).toBe("MAPA 12");
    // With the label it would overflow.
    const withLabel = narrow.width + "PUNTOS ".length * narrow.font;
    expect(withLabel).toBeGreaterThan(W);
  });

  it("drops the map name before PUNTOS (PUNTOS only goes when even \"MAPA N\" does not fit)", () => {
    const layout = snakeHudLayout(START, 1.5);
    expect(layout.scoreText).toBe("PUNTOS 000000");
    expect(layout.mapText).toBe("MAPA 1");
  });
});
