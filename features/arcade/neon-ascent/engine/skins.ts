// Skins of NEON ASCENT as pure data (SPEC 10, Skins; design in
// references/templates/games with themes/neon-ascent/README.md). No DOM: the canvas resolves the
// skin with the palette it reads after mounting, because classic and neon follow the site tokens.
import { DEFAULT_ARCADE_PALETTE, type ArcadePalette } from "@/features/arcade/lib/palette";

export type AscentSkinId = "classic" | "neon" | "retro";
export const ASCENT_SKIN_IDS: readonly AscentSkinId[] = ["classic", "neon", "retro"];

export function isAscentSkinId(value: unknown): value is AscentSkinId {
  return typeof value === "string" && (ASCENT_SKIN_IDS as readonly string[]).includes(value);
}

/** classic → neon → retro → classic (COLORES button and SELECT). */
export function nextAscentSkin(id: AscentSkinId): AscentSkinId {
  return ASCENT_SKIN_IDS[(ASCENT_SKIN_IDS.indexOf(id) + 1) % ASCENT_SKIN_IDS.length];
}

export type AscentSkin = {
  id: AscentSkinId;
  /** Base shadowBlur; 0 = no glow. */
  glow: number;
  /** Glow factor with pointer: coarse. */
  glowMobile: number;
  /** Trail of the spark and ghosts of the drones. */
  trail: boolean;
  /** Drawing grid; 0 = no snapping. */
  pixel: number;
  /** Own scanlines on the canvas (on top of the CRT's). */
  scanlines: boolean;
  backdrop: "altitude" | "tunnel" | "ticks";
  shaft: { bg: string; bgTop?: string; line: string; label: string };
  wall: { fill: string; edge: string; inner?: string; mortar?: string };
  slick: { fill: string; stripe: string; edge: string; glint?: string };
  void: { fill: string; edge: string; edgeStyle: "dashed" | "dotted" };
  shock: {
    offFill: string;
    offBolt: string;
    offEdge: string;
    warnBolt: string;
    onFill: string;
    onBolt: string;
    onEdge: string;
    spark: string;
  };
  ledge: { fill: string; edge?: string; top?: string; bracket?: string };
  player: { body: string; core: string; outline: string; trail?: string; glow?: string };
  chain: string;
  tide: { fill: string; fillBottom?: string; edge: string; crest: string; dither?: string };
  orb: { fill: string; core: string; halo?: string; blink?: string };
  drone: { fill: string; blade: string; hub: string };
  hud: { bg: string; rule: string; label: string; value: string; meters: string; level: string };
  /** panel: translucent band behind the banner rows (inside the shaft), so they never mix with walls, ledges or markers. */
  banner: { title: string; text: string; overlay: string; panel: string; over: string; cause: string; shadow?: string };
};

/** --bg-3: ArcadePalette does not include it yet. */
const BG3 = "#15151f";

function classicSkin(p: ArcadePalette): AscentSkin {
  return {
    id: "classic",
    glow: 0,
    glowMobile: 1,
    trail: false,
    pixel: 0,
    scanlines: false,
    backdrop: "altitude",
    shaft: { bg: p.bg, line: p.line, label: p.inkDim },
    wall: { fill: BG3, edge: p.cyan },
    slick: { fill: p.ink, stripe: BG3, edge: p.ink },
    void: { fill: "#000000", edge: p.inkDim, edgeStyle: "dashed" },
    shock: {
      offFill: BG3,
      offBolt: p.inkDim,
      offEdge: p.inkDim,
      warnBolt: p.yellow,
      onFill: "#2a0016",
      onBolt: p.yellow,
      onEdge: p.magenta,
      spark: p.yellow,
    },
    ledge: { fill: p.cyan, bracket: BG3 },
    player: { body: p.green, core: p.ink, outline: p.bg },
    chain: p.yellow,
    tide: { fill: "rgba(255,0,110,0.55)", edge: p.magenta, crest: p.ink },
    orb: { fill: p.yellow, core: p.ink },
    drone: { fill: p.magenta, blade: p.ink, hub: p.bg },
    hud: { bg: "rgba(10,10,15,0.92)", rule: p.line, label: p.inkDim, value: p.ink, meters: p.yellow, level: p.cyan },
    banner: { title: p.cyan, text: p.ink, overlay: "rgba(10,10,15,0.72)", panel: "rgba(10,10,15,0.7)", over: p.magenta, cause: p.ink },
  };
}

function neonSkin(p: ArcadePalette): AscentSkin {
  return {
    id: "neon",
    glow: 14,
    glowMobile: 0.5,
    trail: true,
    pixel: 0,
    scanlines: false,
    backdrop: "tunnel",
    shaft: { bg: "#07020f", bgTop: "#14052c", line: "rgba(0,245,255,0.10)", label: "rgba(0,245,255,0.35)" },
    wall: { fill: "#0b0418", edge: p.cyan, inner: "rgba(0,245,255,0.45)" },
    slick: { fill: "#0b0418", stripe: "rgba(216,251,255,0.35)", edge: "#d8fbff", glint: "#ffffff" },
    void: { fill: "#07020f", edge: p.magenta, edgeStyle: "dashed" },
    shock: {
      offFill: "#0b0418",
      offBolt: "#9d6bff",
      offEdge: "#9d6bff",
      warnBolt: p.yellow,
      onFill: "#1a0420",
      onBolt: p.yellow,
      onEdge: p.magenta,
      spark: "#ffffff",
    },
    ledge: { fill: "#0b0418", edge: p.cyan },
    player: { body: "#ffffff", core: p.green, outline: "#07020f", trail: p.green, glow: p.green },
    chain: p.yellow,
    tide: { fill: "rgba(255,0,110,0.85)", fillBottom: "rgba(60,0,30,0.95)", edge: p.magenta, crest: "#ffd1e4" },
    orb: { fill: p.yellow, core: "#ffffff", halo: "rgba(245,255,0,0.25)" },
    drone: { fill: p.magenta, blade: "#ffd1e4", hub: "#07020f" },
    hud: { bg: "rgba(7,2,15,0.9)", rule: p.cyan, label: "#b9a8ff", value: "#ffffff", meters: p.yellow, level: p.cyan },
    banner: { title: p.cyan, text: "#ffffff", overlay: "rgba(7,2,15,0.72)", panel: "rgba(7,2,15,0.7)", over: p.magenta, cause: p.cyan },
  };
}

/** «Fósforo de pozo»: 4 fixed tones, independent of the site tokens. */
const F0 = "#031a09";
const F1 = "#0b4a1d";
const F2 = "#2fa84f";
const F3 = "#b6f5a0";

const RETRO: AscentSkin = {
  id: "retro",
  glow: 0,
  glowMobile: 1,
  trail: false,
  pixel: 4,
  scanlines: true,
  backdrop: "ticks",
  shaft: { bg: F0, line: F1, label: F1 },
  wall: { fill: F1, edge: F2, mortar: F0 },
  slick: { fill: F3, stripe: F1, edge: F3 },
  void: { fill: F0, edge: F2, edgeStyle: "dotted" },
  shock: { offFill: F0, offBolt: F2, offEdge: F2, warnBolt: F3, onFill: F0, onBolt: F3, onEdge: F3, spark: F3 },
  ledge: { fill: F2, top: F3 },
  player: { body: F3, core: F2, outline: F0 },
  chain: F3,
  tide: { fill: F0, dither: F2, edge: F3, crest: F3 },
  orb: { fill: F3, core: F3, blink: F2 },
  drone: { fill: F3, blade: F3, hub: F0 },
  hud: { bg: F0, rule: F2, label: F2, value: F3, meters: F3, level: F3 },
  banner: { title: F3, text: F3, overlay: "rgba(3,26,9,0.82)", panel: F0, over: F3, cause: F2, shadow: F1 },
};

export function resolveAscentSkin(id: AscentSkinId, palette: ArcadePalette): AscentSkin {
  if (id === "classic") return classicSkin(palette);
  if (id === "neon") return neonSkin(palette);
  return RETRO;
}

/** The three skins resolved with DEFAULT_ARCADE_PALETTE, for tests and the first frame. */
export const ASCENT_SKINS: Record<AscentSkinId, AscentSkin> = {
  classic: classicSkin(DEFAULT_ARCADE_PALETTE),
  neon: neonSkin(DEFAULT_ARCADE_PALETTE),
  retro: RETRO,
};
