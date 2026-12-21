// Skins of CIRCUIT CROSS as pure data (SPEC 15, Skins). No DOM: the canvas resolves the skin with
// the palette it reads after mounting, because classic and neon follow the site tokens.
// Meaning of the colors: cyan = safe support, magenta = kills, yellow = packet and battery,
// green = only BIT. Every piece is also told apart by its shape.
import { DEFAULT_ARCADE_PALETTE, type ArcadePalette } from "@/features/arcade/lib/palette";

export type CrossSkinId = "classic" | "neon" | "retro";
export const CROSS_SKIN_IDS: readonly CrossSkinId[] = ["classic", "neon", "retro"];

export function isCrossSkinId(value: unknown): value is CrossSkinId {
  return typeof value === "string" && (CROSS_SKIN_IDS as readonly string[]).includes(value);
}

/** classic → neon → retro → classic (COLORES button and SELECT). */
export function nextCrossSkin(id: CrossSkinId): CrossSkinId {
  return CROSS_SKIN_IDS[(CROSS_SKIN_IDS.indexOf(id) + 1) % CROSS_SKIN_IDS.length];
}

export type CrossSkin = {
  id: CrossSkinId;
  /** Base shadowBlur; 0 = no glow. */
  glow: number;
  /** Glow factor with pointer: coarse. */
  glowMobile: number;
  /** Drawing grid in px; 0 = no snapping (retro: 5). */
  pixel: number;
  /** Own scanlines on the canvas. */
  scanlines: boolean;
  board: { road: string; roadDeep: string; roadLine: string; stream: string; streamDeep: string; streamLine: string; land: string; landDot: string; curb: string; wall: string };
  dock: { frame: string; empty: string; filled: string };
  vehicle: { body: string; light: string; cab: string; window: string };
  barge: { fill: string; edge: string; rivet: string };
  glitch: { solid: string; warn: string; gone: string };
  /** outline: 2 px dark edge so BIT and the packet it carries read on any piece (≥ 3:1). */
  bot: { body: string; visor: string; eye: string; antenna: string; outline: string };
  packet: { fill: string; shine: string };
  hud: { bg: string; rule: string; label: string; value: string; life: string };
  battery: { ok: string; low: string; critical: string; track: string; edge: string };
  banner: { title: string; text: string; panel: string; over: string; cause: string; bonus: string };
};

/** --bg-3: ArcadePalette does not include it. */
const BG3 = "#15151f";

function classicSkin(p: ArcadePalette): CrossSkin {
  return {
    id: "classic",
    glow: 0,
    glowMobile: 1,
    pixel: 0,
    scanlines: false,
    board: { road: BG3, roadDeep: BG3, roadLine: p.inkDim, stream: "#061226", streamDeep: "#061226", streamLine: p.line, land: p.bg, landDot: BG3, curb: p.cyan, wall: BG3 },
    dock: { frame: p.cyan, empty: p.bg, filled: p.green },
    vehicle: { body: p.magenta, light: p.ink, cab: p.yellow, window: p.bg },
    barge: { fill: "#0b2a3a", edge: p.cyan, rivet: p.cyan },
    glitch: { solid: "rgba(0, 245, 255, 0.7)", warn: p.yellow, gone: p.inkDim },
    bot: { body: p.green, visor: p.bg, eye: p.green, antenna: p.ink, outline: p.bg },
    packet: { fill: p.yellow, shine: p.ink },
    hud: { bg: p.bg, rule: p.line, label: p.inkDim, value: p.ink, life: p.green },
    battery: { ok: p.green, low: p.yellow, critical: p.magenta, track: BG3, edge: p.inkDim },
    banner: { title: p.cyan, text: p.ink, panel: "rgba(10, 10, 15, 0.82)", over: p.magenta, cause: p.ink, bonus: p.yellow },
  };
}

function neonSkin(p: ArcadePalette): CrossSkin {
  return {
    id: "neon",
    glow: 12,
    glowMobile: 0.5,
    pixel: 0,
    scanlines: false,
    board: {
      road: "#1a0636",
      roadDeep: "#07020f",
      roadLine: "#b9a8ff",
      stream: "#14052c",
      streamDeep: "#07020f",
      streamLine: "rgba(0, 245, 255, 0.35)",
      land: "#07020f",
      landDot: "#1d0a3a",
      curb: p.cyan,
      wall: "#1d0a3a",
    },
    dock: { frame: p.cyan, empty: "#07020f", filled: p.green },
    vehicle: { body: p.magenta, light: "#ffffff", cab: p.yellow, window: "#07020f" },
    barge: { fill: "#1a0838", edge: p.cyan, rivet: "#d8fbff" },
    glitch: { solid: "rgba(0, 245, 255, 0.75)", warn: p.yellow, gone: "#9d6bff" },
    bot: { body: "#ffffff", visor: "#07020f", eye: p.green, antenna: p.green, outline: "#07020f" },
    packet: { fill: p.yellow, shine: "#ffffff" },
    hud: { bg: "#07020f", rule: "rgba(185, 168, 255, 0.3)", label: "#b9a8ff", value: p.ink, life: p.green },
    battery: { ok: p.green, low: p.yellow, critical: p.magenta, track: "#120424", edge: "#b9a8ff" },
    banner: { title: p.cyan, text: p.ink, panel: "rgba(7, 2, 15, 0.85)", over: p.magenta, cause: p.ink, bonus: p.yellow },
  };
}

/** «Fósforo»: four greens, no glow and no gradients. */
const F0 = "#031a09";
const F1 = "#0b4a1d";
const F2 = "#2fa84f";
const F3 = "#b6f5a0";

const RETRO: CrossSkin = {
  id: "retro",
  glow: 0,
  glowMobile: 1,
  pixel: 5,
  scanlines: true,
  board: { road: F0, roadDeep: F0, roadLine: F1, stream: F0, streamDeep: F0, streamLine: F1, land: F0, landDot: F1, curb: F2, wall: F1 },
  dock: { frame: F2, empty: F0, filled: F3 },
  vehicle: { body: F2, light: F3, cab: F2, window: F0 },
  barge: { fill: F1, edge: F2, rivet: F2 },
  glitch: { solid: F2, warn: F3, gone: F2 },
  bot: { body: F3, visor: F0, eye: F3, antenna: F3, outline: F0 },
  packet: { fill: F3, shine: F0 },
  hud: { bg: F0, rule: F1, label: F2, value: F3, life: F3 },
  battery: { ok: F3, low: F2, critical: F3, track: F0, edge: F2 },
  banner: { title: F3, text: F3, panel: "rgba(3, 26, 9, 0.88)", over: F3, cause: F2, bonus: F3 },
};

/** The skin with the site palette (classic and neon follow the tokens; retro is fixed). */
export function resolveCrossSkin(id: CrossSkinId, palette: ArcadePalette): CrossSkin {
  if (id === "neon") return neonSkin(palette);
  if (id === "retro") return RETRO;
  return classicSkin(palette);
}

/** The three skins resolved with the default palette. */
export const CROSS_SKINS: Record<CrossSkinId, CrossSkin> = {
  classic: classicSkin(DEFAULT_ARCADE_PALETTE),
  neon: neonSkin(DEFAULT_ARCADE_PALETTE),
  retro: RETRO,
};
