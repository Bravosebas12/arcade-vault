// CIRCUIT CROSS constants (SPEC 15). Board coordinates: `x` in px inside the canvas (left edge of
// BIT, 0..420); `row` from 0 (docks) to 13 (start). Screen y of row r is TOP + r × CELL.
// Speeds in px/s, times in s.

export const W = 420;
export const H = 560;
export const CELL = 35;
export const COLS = 12;
export const ROWS = 14;
/** HUD band (one cell). */
export const TOP = 35;
/** 525: the battery band starts here. */
export const BOTTOM = TOP + ROWS * CELL;
/** BIT's hitbox, centered in its cell. */
export const BOT_SIZE = 25;

export const DOCK_ROW = 0;
export const STREAM_ROWS: readonly number[] = [1, 2, 3, 4, 5];
export const MEDIAN_ROW = 6;
export const ROAD_ROWS: readonly number[] = [7, 8, 9, 10, 11, 12];
export const START_ROW = 13;
export const DOCK_COLS: readonly number[] = [1, 4, 7, 10];
export const START_COL = 5;
/** Largest distance (px) between BIT's center and a dock's center to enter it. */
export const DOCK_TOLERANCE = CELL / 2;

export const HOP_TIME = 0.1;
/** Collisions are solved in substeps of 1/120 s. */
export const SUBSTEP = 1 / 120;

export const LIVES = 3;
export const BATTERY_BASE = 30;
export const BATTERY_PER_LEVEL = 2;
export const BATTERY_MIN = 20;
export const SPEED_PER_LEVEL = 0.12;
export const SPEED_MAX = 2;

/** Glitch cycle: solid 3 s, warning 0.8 s (still a support), gone 1.2 s. */
export const GLITCH_CYCLE = 5;
export const GLITCH_SOLID = 3;
export const GLITCH_WARN = 0.8;

export const ROW_POINTS = 10;
export const DELIVERY_POINTS = 50;
export const BATTERY_POINTS = 10;
export const ROUND_BONUS = 250;
export const PACKET_MULTIPLIER = 2;

export const INTRO_TIME = 1.5;
export const DYING_TIME = 1.0;
export const ROUND_TIME = 1.5;
/** "+N" after a delivery. */
export const BONUS_TIME = 1.0;
/** CSS px a drag needs to count as a swipe; below it, a tap (= up). */
export const SWIPE_MIN_PX = 20;
/** Inset (px) of a vehicle's hitbox on each side. */
export const VEHICLE_MARGIN = 3;

export type Dir = "up" | "down" | "left" | "right";
export type VehicleKind = "car" | "van" | "truck";
export type FloatKind = "barge" | "glitch";
export type PieceKind = VehicleKind | FloatKind;
export type DeathCause = "vehicle" | "stream" | "glitch" | "edge" | "battery";

export const isStreamRow = (row: number) => row >= 1 && row <= 5;
export const isRoadRow = (row: number) => row >= 7 && row <= 12;
/** Median, highway and start: BIT snaps to the columns there. */
export const isLandRow = (row: number) => row >= MEDIAN_ROW;
