// Constants of NEON ASCENT (SPEC 10, specs/10-neon-ascent-game.md → Modelo de datos → Juego).
// Coordinates: x from 0 to 420, left to right; y is altitude in px, upwards, with the base at 0.
// Speeds in px/s, times in s.

export const W = 420;
export const H = 640;
export const HUD_H = 36;
export const WALL_W = 40;
/** Inner face of the left wall. */
export const LEFT_X = WALL_W; // 40
/** Inner face of the right wall. */
export const RIGHT_X = W - WALL_W; // 380
/** The player's y is the altitude of its feet; its x is its left edge. */
export const PLAYER_W = 16;
export const PLAYER_H = 22;

export const GRAVITY = 1500;
/** Crosses 324 px in 0.6 s and rises ≈126 px (peak 145 px at 0.44 s). */
export const JUMP_VX = 540;
export const JUMP_VY = 660;
/** A tap in the air waits 0.12 s for the next grab. */
export const JUMP_BUFFER = 0.12;
/** Maximum falling speed in the air. */
export const MAX_FALL = 700;
export const SLIDE_SPEED = 60;
export const SLICK_SLIDE = 300;
/** Fraction of vx kept when bouncing off a void. */
export const VOID_BOUNCE = 0.5;

export const SEGMENT_H = 80;
/** Segments 0..2 are always normal. */
export const SAFE_SEGMENTS = 3;
export const LEDGE_W = 36;
export const LEDGE_H = 8;
/**
 * Altitude of a ledge's top inside its segment ("in the upper part of the segment"). Chosen so a
 * player standing on it (22 px tall) stays entirely inside the same (normal) segment.
 */
export const LEDGE_TOP = SEGMENT_H - PLAYER_H - 2; // 56
/** 30 % of the normal segments; never more than 4 segments in a row without a ledge. */
export const LEDGE_CHANCE = 0.3;
export const LEDGE_MAX_GAP = 4;
export const SHOCK_PERIOD = 1.8;
export const SHOCK_ON = 0.6;
export const SHOCK_WARN = 0.4;
export const DRONE_R = 9;
/** At least 4 segments between drones. */
export const DRONE_GAP = 4;
export const DRONE_SPEED_BASE = 70;
export const DRONE_SPEED_PER_LEVEL = 8;
export const DRONE_SPEED_MAX = 150;
export const ORB_R = 7;
export const ORB_POINTS = 50;
export const ORB_CHANCE = 0.35;
/** Orbs keep this distance from each wall face. */
export const ORB_MARGIN = 60;

/** Hazard chance per side: 0 on level 1, then min(0.10 + 0.04 × (L − 2), 0.45). */
export const HAZARD_BASE = 0.1;
export const HAZARD_PER_LEVEL = 0.04;
export const HAZARD_MAX = 0.45;
/** Drone chance per segment from level 5: min(0.08 + 0.02 × (L − 5), 0.25). */
export const DRONE_BASE = 0.08;
export const DRONE_PER_LEVEL = 0.02;
export const DRONE_MAX = 0.25;
/** First level of each hazard. */
export const SLICK_LEVEL = 2;
export const VOID_LEVEL = 3;
export const SHOCK_LEVEL = 4;
export const DRONE_LEVEL = 5;

export const QUICK_WINDOW = 0.3;
export const CHAIN_MAX = 10;
export const CHAIN_POINTS = 2;
/** 100 m per level. */
export const LEVEL_HEIGHT = 1000;
/** 1 point = 1 m = 10 px. */
export const PX_PER_POINT = 10;

export const TIDE_START = -240;
export const TIDE_GRACE = 1.0;
/** Gentle curve: the tide reaches its cap on level 16. */
export const TIDE_BASE = 40;
export const TIDE_PER_LEVEL = 7;
export const TIDE_MAX = 140;
/** The tide never stays more than 80 px below the screen. */
export const TIDE_LAG = 80;
/** The player stays at least 260 px above the bottom edge of the screen. */
export const CAMERA_LEAD = 260;
/** Segments, drones and orbs more than this far below the tide are dropped. */
export const DISCARD_BELOW_TIDE = 200;

export const INTRO_TIME = 1.5;
export const DYING_TIME = 1.0;
export const LEVEL_BANNER = 1.0;

/** Collisions are resolved in substeps of 1/120 s so a 0.05 s step crosses nothing. */
export const SUBSTEP = 1 / 120;

export type Side = "left" | "right";
export type WallKind = "normal" | "slick" | "void" | "shock";
export type DeathCause = "tide" | "shock" | "drone" | "fall";

export const OTHER_SIDE: Record<Side, Side> = { left: "right", right: "left" };
