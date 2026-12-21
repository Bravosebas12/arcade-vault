// Layout of NEON SNAKE's in-canvas HUD (SPEC 14): font size and texts for a HUD scale, so the texts
// are seen at ≥ 10 CSS px on phones and never overlap. Press Start 2P advances 1 em per character,
// so widths are estimated as characters × font; render.ts only paints what this returns (and keeps
// fitFont as a safety net).
import { MAX_HUD_SCALE } from "@/features/arcade/lib/hud-scale";
import { FRUITS_PER_MAP, START_LIVES, W } from "@/features/arcade/snake/engine/constants";

/** Logical HUD font at scale 1 (px). */
const BASE_FONT = 10;
/** Largest HUD font: 10 × MAX_HUD_SCALE, so the HUD reads at 10 CSS px down to 280 px wide; fits the 40 px strip. */
export const MAX_HUD_FONT = BASE_FONT * MAX_HUD_SCALE;
/** Left and right margins of the HUD strip. */
export const HUD_MARGIN = 12;
/** Space between the HUD groups (score, map, fruits, lives). */
export const HUD_SPACING = 16;
/** Gap between the "VIDAS" label and the life squares. */
export const LIVES_LABEL_GAP = 4;
/** Gap between the fruit icon and its counter. */
export const FRUIT_ICON_GAP = 4;

export type SnakeHudInput = { score: number; level: number; mapName: string; fruitsInMap: number };

export type SnakeHudLayout = {
  /** Font size in canvas px. */
  font: number;
  /** "PUNTOS 000120", or "000120" when the label does not fit. */
  scoreText: string;
  /** "MAPA N · NOMBRE", or "MAPA N" when the name does not fit. */
  mapText: string;
  fruitsText: string;
  /** Side of each life square and the gap after it. */
  box: number;
  gap: number;
  /** Side of the fruit icon of the counter. */
  icon: number;
  /** Estimated width of the whole row, margins included (≤ the canvas width whenever possible). */
  width: number;
};

/** Width of the life squares: START_LIVES squares of `box` with `gap` between them. */
export const livesWidth = (box: number, gap: number) => START_LIVES * box + (START_LIVES - 1) * gap;

/**
 * Decides the HUD font and texts for `scale` (hudScale of the displayed canvas). The map name goes
 * first (decorative), then the "PUNTOS" label (the yellow digits on the left still read as the
 * score); lives, "VIDAS" and the fruit counter always stay. Only if even the shortest texts overflow
 * (canvas shown under ≈ 292 px with a two-digit map) the font shrinks to fit.
 */
export function snakeHudLayout({ score, level, mapName, fruitsInMap }: SnakeHudInput, scale: number): SnakeHudLayout {
  const box = Math.min(BASE_FONT * scale, 16);
  const gap = box * 0.4;
  const icon = Math.min(16 * Math.max(1, scale * 0.8), 24);
  const digits = String(score).padStart(6, "0");
  const fruitsText = `${fruitsInMap}/${FRUITS_PER_MAP}`;
  // Everything that is not text: margins, the three spacings, the fruit icon and the life squares.
  const shapes = 2 * HUD_MARGIN + 3 * HUD_SPACING + icon + FRUIT_ICON_GAP + LIVES_LABEL_GAP + livesWidth(box, gap);
  const chars = (scoreText: string, mapText: string) => (scoreText + mapText + fruitsText + "VIDAS").length;

  let font = Math.min(BASE_FONT * scale, MAX_HUD_FONT);
  const candidates: [string, string][] = [
    ["PUNTOS " + digits, `MAPA ${level} · ${mapName}`],
    ["PUNTOS " + digits, `MAPA ${level}`],
    [digits, `MAPA ${level}`],
  ];
  let [scoreText, mapText] = candidates[candidates.length - 1];
  const fitting = candidates.find(([sc, mp]) => shapes + chars(sc, mp) * font <= W);
  if (fitting) [scoreText, mapText] = fitting;
  else font = (W - shapes) / chars(scoreText, mapText);
  return { font, scoreText, mapText, fruitsText, box, gap, icon, width: shapes + chars(scoreText, mapText) * font };
}
