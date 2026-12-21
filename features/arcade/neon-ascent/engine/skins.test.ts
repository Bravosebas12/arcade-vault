import { describe, expect, it } from "vitest";
import { DEFAULT_ARCADE_PALETTE } from "@/features/arcade/lib/palette";
import {
  ASCENT_SKIN_IDS,
  ASCENT_SKINS,
  isAscentSkinId,
  nextAscentSkin,
  resolveAscentSkin,
  type AscentSkin,
} from "@/features/arcade/neon-ascent/engine/skins";

const COLOR_GROUPS = ["shaft", "wall", "slick", "void", "shock", "ledge", "player", "tide", "orb", "drone", "hud", "banner"] as const;
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGBA = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i;
const isCssColor = (v: string) => HEX.test(v) || RGBA.test(v);

/** Every color value of a skin (nested groups plus `chain`), except the edgeStyle keyword. */
function colors(skin: AscentSkin): string[] {
  const out = [skin.chain];
  for (const group of COLOR_GROUPS) {
    for (const [key, value] of Object.entries(skin[group])) {
      if (key !== "edgeStyle" && typeof value === "string") out.push(value);
    }
  }
  return out;
}

/** Colors of the things that kill or hinder: tide, drones, lit shock, void and slick walls. */
const hazards = (s: AscentSkin) => [s.tide.fill, s.tide.edge, s.drone.fill, s.shock.onBolt, s.shock.onEdge, s.shock.onFill, s.void.edge, s.slick.fill];

describe("ascent skins", () => {
  it("defines the three ids and validates them", () => {
    expect(Object.keys(ASCENT_SKINS).sort()).toEqual(["classic", "neon", "retro"]);
    for (const id of ASCENT_SKIN_IDS) {
      expect(isAscentSkinId(id)).toBe(true);
      expect(ASCENT_SKINS[id].id).toBe(id);
    }
    for (const bad of ["", "Neon", "otra", null, undefined, 3]) expect(isAscentSkinId(bad)).toBe(false);
  });

  it("cycles classic → neon → retro → classic", () => {
    expect(nextAscentSkin("classic")).toBe("neon");
    expect(nextAscentSkin("neon")).toBe("retro");
    expect(nextAscentSkin("retro")).toBe("classic");
  });

  it("every color key holds a valid CSS color in the three skins", () => {
    for (const id of ASCENT_SKIN_IDS) {
      const list = colors(ASCENT_SKINS[id]);
      expect(list.length).toBeGreaterThan(30);
      for (const c of list) expect(isCssColor(c), `${id}: ${c}`).toBe(true);
    }
  });

  it("classic follows DEFAULT_ARCADE_PALETTE", () => {
    const c = ASCENT_SKINS.classic;
    const p = DEFAULT_ARCADE_PALETTE;
    expect(c.wall.edge).toBe(p.cyan);
    expect(c.tide.edge).toBe(p.magenta);
    expect(c.drone.fill).toBe(p.magenta);
    expect(c.player.body).toBe(p.green);
    expect(c.orb.fill).toBe(p.yellow);
    expect(c.shaft.bg).toBe(p.bg);
    expect(c.shaft.line).toBe(p.line);
  });

  it("resolveAscentSkin follows the palette it receives for classic and neon, not for retro", () => {
    const palette = { ...DEFAULT_ARCADE_PALETTE, cyan: "#123456", green: "#00aa00" };
    expect(resolveAscentSkin("classic", palette).wall.edge).toBe("#123456");
    expect(resolveAscentSkin("classic", palette).player.body).toBe("#00aa00");
    expect(resolveAscentSkin("neon", palette).wall.edge).toBe("#123456");
    expect(resolveAscentSkin("retro", palette)).toEqual(ASCENT_SKINS.retro);
    expect(resolveAscentSkin("classic", DEFAULT_ARCADE_PALETTE)).toEqual(ASCENT_SKINS.classic);
  });

  it("retro draws on a pixel grid without glow and with at most 4 opaque colors", () => {
    const r = ASCENT_SKINS.retro;
    expect(r.pixel).toBeGreaterThan(0);
    expect(r.glow).toBe(0);
    expect(r.trail).toBe(false);
    const opaque = new Set(colors(r).filter((c) => HEX.test(c)).map((c) => c.toLowerCase()));
    expect(opaque.size).toBeLessThanOrEqual(4);
  });

  it("the player's color never matches a hazard's in classic and neon", () => {
    for (const id of ["classic", "neon"] as const) {
      const skin = ASCENT_SKINS[id];
      const body = skin.player.body.toLowerCase();
      for (const h of hazards(skin)) expect(h.toLowerCase(), id).not.toBe(body);
    }
  });

  it("only neon glows, and less on touch screens", () => {
    expect(ASCENT_SKINS.classic.glow).toBe(0);
    expect(ASCENT_SKINS.neon.glow).toBeGreaterThan(0);
    expect(ASCENT_SKINS.neon.glowMobile).toBe(0.5);
    expect(ASCENT_SKINS.neon.trail).toBe(true);
  });
});
