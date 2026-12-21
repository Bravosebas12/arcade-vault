import { describe, expect, it } from "vitest";
import { DEFAULT_ARCADE_PALETTE } from "@/features/arcade/lib/palette";
import {
  CROSS_SKIN_IDS,
  CROSS_SKINS,
  isCrossSkinId,
  nextCrossSkin,
  resolveCrossSkin,
  type CrossSkin,
} from "@/features/arcade/circuit-cross/engine/skins";

const COLOR_GROUPS = ["board", "dock", "vehicle", "barge", "glitch", "bot", "packet", "hud", "battery", "banner"] as const;
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGBA = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i;
const isCssColor = (v: string) => HEX.test(v) || RGBA.test(v);

function colors(skin: CrossSkin): string[] {
  return COLOR_GROUPS.flatMap((group) => Object.values(skin[group]));
}

describe("cross skins", () => {
  it("defines the three ids and validates them", () => {
    expect(Object.keys(CROSS_SKINS).sort()).toEqual(["classic", "neon", "retro"]);
    for (const id of CROSS_SKIN_IDS) {
      expect(isCrossSkinId(id)).toBe(true);
      expect(CROSS_SKINS[id].id).toBe(id);
    }
    for (const bad of ["", "Neon", "otra", null, undefined, 3]) expect(isCrossSkinId(bad)).toBe(false);
  });

  it("cycles classic → neon → retro → classic", () => {
    expect(nextCrossSkin("classic")).toBe("neon");
    expect(nextCrossSkin("neon")).toBe("retro");
    expect(nextCrossSkin("retro")).toBe("classic");
  });

  it("every color of every skin is a valid CSS color", () => {
    for (const id of CROSS_SKIN_IDS) for (const c of colors(CROSS_SKINS[id])) expect(isCssColor(c), `${id}: ${c}`).toBe(true);
  });

  it("classic follows the default palette", () => {
    const p = DEFAULT_ARCADE_PALETTE;
    const s = resolveCrossSkin("classic", p);
    expect(s).toEqual(CROSS_SKINS.classic);
    expect([s.bot.body, s.vehicle.body, s.packet.fill, s.dock.frame]).toEqual([p.green, p.magenta, p.yellow, p.cyan]);
  });

  it("classic and neon follow the site palette when it changes", () => {
    const custom = { ...DEFAULT_ARCADE_PALETTE, magenta: "#ff0000", green: "#00ff00" };
    expect(resolveCrossSkin("classic", custom).vehicle.body).toBe("#ff0000");
    expect(resolveCrossSkin("neon", custom).vehicle.body).toBe("#ff0000");
    expect(resolveCrossSkin("classic", custom).bot.body).toBe("#00ff00");
  });

  it("retro snaps to a pixel grid, has no glow and at most 4 opaque colors", () => {
    const r = CROSS_SKINS.retro;
    expect(r.pixel).toBeGreaterThan(0);
    expect(r.glow).toBe(0);
    const opaque = new Set(colors(r).filter((c) => HEX.test(c)).map((c) => c.toLowerCase()));
    expect(opaque.size).toBeLessThanOrEqual(4);
  });

  it("BIT never shares its color with the vehicles", () => {
    for (const id of CROSS_SKIN_IDS) {
      const s = CROSS_SKINS[id];
      expect([s.vehicle.body, s.vehicle.cab]).not.toContain(s.bot.body);
    }
  });
});

/** WCAG relative luminance of an opaque #rrggbb color. */
function luminance(hex: string): number {
  const n = hex.replace("#", "");
  const full = n.length === 3 ? [...n].map((c) => c + c).join("") : n;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("cross skin contrast", () => {
  it("HUD texts reach 4.5:1 on the HUD band", () => {
    for (const id of CROSS_SKIN_IDS) {
      const s = CROSS_SKINS[id];
      expect(contrast(s.hud.label, s.hud.bg), `${id} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(s.hud.value, s.hud.bg), `${id} value`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("BIT's outline, visor and packet reach 3:1 against its body", () => {
    for (const id of CROSS_SKIN_IDS) {
      const s = CROSS_SKINS[id];
      expect(contrast(s.bot.outline, s.bot.body), `${id} outline`).toBeGreaterThanOrEqual(3);
      expect(contrast(s.bot.visor, s.bot.body), `${id} visor`).toBeGreaterThanOrEqual(3);
      expect(contrast(s.packet.fill, s.bot.outline), `${id} packet`).toBeGreaterThanOrEqual(3);
    }
  });

  it("every battery state reaches 3:1 on its track", () => {
    for (const id of CROSS_SKIN_IDS) {
      const b = CROSS_SKINS[id].battery;
      for (const c of [b.ok, b.low, b.critical]) expect(contrast(c, b.track), `${id} ${c}`).toBeGreaterThanOrEqual(3);
    }
  });
});
