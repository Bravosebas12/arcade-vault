import { describe, expect, it } from "vitest";
import { MAX_HUD_SCALE } from "@/features/arcade/lib/hud-scale";
import { H, HUD_H, LEFT_X, RIGHT_X, W } from "@/features/arcade/neon-ascent/engine/constants";
import {
  BANNER_MAX_W,
  DEATH_TEXT,
  hudHeightFor,
  layoutAscentBanner,
  layoutAscentHud,
  START_HINT,
  START_TITLE,
  type BannerSubtitle,
  type HudItem,
} from "@/features/arcade/neon-ascent/engine/render";

// Press Start 2P is monospaced: every glyph advances 1em.
const measure = (text: string, px: number) => [...text].length * px;

const extent = (item: HudItem) => {
  const w = measure(item.text, item.size);
  const left = item.align === "left" ? item.x : item.align === "right" ? item.x - w : item.x - w / 2;
  return { left, right: left + w, top: item.y - item.size / 2, bottom: item.y + item.size / 2 };
};

describe("layoutAscentHud", () => {
  it("grows the band with hud-scale and never shrinks it", () => {
    expect(hudHeightFor(1)).toBe(HUD_H);
    expect(hudHeightFor(0.5)).toBe(HUD_H);
    expect(hudHeightFor(2)).toBe(HUD_H * 2);
  });

  for (const scale of [1, 1.3, 1.6, 2, MAX_HUD_SCALE]) {
    it(`keeps every text inside the canvas and the band without overlaps at scale ${scale}`, () => {
      const items = layoutAscentHud(999999, 99999, 99, scale, measure);
      const bandH = hudHeightFor(scale);
      expect(items.map((i) => i.role).sort()).toEqual(["label", "level", "meters", "value"]);
      const boxes = items.map(extent);
      for (const b of boxes) {
        expect(b.left).toBeGreaterThanOrEqual(0);
        expect(b.right).toBeLessThanOrEqual(W);
        expect(b.top).toBeGreaterThanOrEqual(0);
        expect(b.bottom).toBeLessThanOrEqual(bandH);
      }
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          expect(overlap, `${items[i].text} / ${items[j].text}`).toBe(false);
        }
      }
    });
  }

  it("uses one row at scale 1 and two rows at the maximum scale", () => {
    expect(new Set(layoutAscentHud(0, 0, 1, 1, measure).map((i) => i.y)).size).toBe(1);
    expect(new Set(layoutAscentHud(0, 0, 1, MAX_HUD_SCALE, measure).map((i) => i.y)).size).toBe(2);
  });
});

describe("layoutAscentBanner", () => {
  const longestCause = Object.values(DEATH_TEXT).reduce((a, b) => (b.length > a.length ? b : a));
  const banners: { name: string; title: string; titlePx: number; subs: BannerSubtitle[] }[] = [
    { name: "intro", title: START_TITLE, titlePx: 20, subs: [{ text: START_HINT, color: "c", px: 8 }] },
    { name: "level", title: "NIVEL 99", titlePx: 20, subs: [] },
    {
      name: "game over",
      title: "GAME OVER",
      titlePx: 26,
      subs: [
        { text: longestCause, color: "c", px: 9 },
        { text: "99999 m · 9999999 PUNTOS", color: "c", px: 8 },
      ],
    },
  ];

  for (const scale of [1, 1.3, 1.6, 2, MAX_HUD_SCALE]) {
    for (const b of banners) {
      it(`keeps the ${b.name} banner inside the shaft, over its panel, at scale ${scale}`, () => {
        const hudH = hudHeightFor(scale);
        const midY = hudH + (H - hudH) * 0.42;
        const { rows, panel } = layoutAscentBanner(b.title, "t", b.titlePx, b.subs, scale, midY, measure);
        // The panel spans the shaft (never over the walls) and stays under the HUD band.
        expect(panel.x).toBeGreaterThanOrEqual(LEFT_X);
        expect(panel.x + panel.w).toBeLessThanOrEqual(RIGHT_X);
        expect(panel.y).toBeGreaterThanOrEqual(hudH);
        expect(panel.y + panel.h).toBeLessThanOrEqual(H);
        expect(rows[0].text).toBe(b.title);
        for (const row of rows) {
          const w = measure(row.text, row.size);
          expect(w, row.text).toBeLessThanOrEqual(BANNER_MAX_W);
          expect(W / 2 - w / 2).toBeGreaterThanOrEqual(panel.x);
          expect(W / 2 + w / 2).toBeLessThanOrEqual(panel.x + panel.w);
          expect(row.y - row.size / 2).toBeGreaterThanOrEqual(panel.y);
          expect(row.y + row.size / 2).toBeLessThanOrEqual(panel.y + panel.h);
        }
        for (let i = 1; i < rows.length; i++) expect(rows[i].y - rows[i].size / 2).toBeGreaterThanOrEqual(rows[i - 1].y + rows[i - 1].size / 2);
        // Wrapping never drops words.
        const subWords = b.subs.flatMap((s) => s.text.split(" ")).filter(Boolean);
        expect(rows.slice(1).flatMap((r) => r.text.split(" "))).toEqual(subWords);
      });
    }
  }

  it("wraps the intro hint inside the shaft on phones", () => {
    const { rows } = layoutAscentBanner(START_TITLE, "t", 20, [{ text: START_HINT, color: "c", px: 8 }], MAX_HUD_SCALE, 300, measure);
    expect(rows.length).toBeGreaterThan(2);
  });
});
