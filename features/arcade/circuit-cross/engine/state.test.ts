import { describe, expect, it } from "vitest";
import { createRng } from "@/features/arcade/lib/rng";
import {
  CELL,
  DOCK_COLS,
  DYING_TIME,
  INTRO_TIME,
  ROUND_BONUS,
  ROUND_TIME,
  START_COL,
  START_ROW,
  W,
  type Dir,
  type PieceKind,
} from "@/features/arcade/circuit-cross/engine/constants";
import { LANE_SPECS, type Lane, type Piece } from "@/features/arcade/circuit-cross/engine/lanes";
import {
  advanceCross,
  batteryFor,
  createCrossState,
  crossStats,
  keyToDir,
  padToDir,
  stepCross,
  swipeToDir,
  type Bot,
  type CrossEvent,
  type CrossState,
} from "@/features/arcade/circuit-cross/engine/state";

const DT = 1 / 60;
const rng = createRng(7);
let nextId = 100;

const piece = (x: number, len: number, kind: PieceKind, phase = 0): Piece => ({ id: nextId++, x, len, kind, phase });

/** Every lane empty and still, except the given pieces and speeds. */
function lanes(pieces: Record<number, Piece[]> = {}, speeds: Record<number, number> = {}): Lane[] {
  return LANE_SPECS.map((s) => ({ row: s.row, dir: s.dir, speed: speeds[s.row] ?? 0, period: 16 * CELL, pieces: pieces[s.row] ?? [] }));
}

/** A game already playing on a controlled board, without packet unless asked. */
function playing(patch: Partial<CrossState> = {}, bot: Partial<Bot> = {}, world: Lane[] = lanes()): CrossState {
  const base = createCrossState(rng);
  return { ...base, phase: "playing", timer: 0, packetCol: null, lanes: world, ...patch, bot: { ...base.bot, ...bot } };
}

/** Steps `seconds` at 60 fps; `dirs` arrive on the first step. Collects every event. */
function run(state: CrossState, seconds: number, dirs: Dir[] = [], dt = DT) {
  const events: CrossEvent[] = [];
  let s = state;
  let first = true;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    s = stepCross(s, { dirs: first ? dirs : [] }, dt, rng);
    first = false;
    events.push(...s.events);
  }
  return { s, events };
}

/** One hop (0.1 s) plus a little margin. */
const HOP = 0.12;

describe("createCrossState", () => {
  it("starts in the intro at the start cell with 3 lives, 30 s of battery, empty docks and a packet", () => {
    const s = createCrossState(createRng(1));
    expect(s.phase).toBe("intro");
    expect(s.bot).toMatchObject({ x: START_COL * CELL, row: START_ROW, hop: null, carrying: false });
    expect(crossStats(s)).toEqual({ score: 0, lives: 3, level: 1 });
    expect(s.battery).toBe(30);
    expect(s.docks).toEqual([false, false, false, false]);
    expect(s.packetCol).not.toBeNull();
  });

  it("ignores presses during the 1.5 s intro and then plays", () => {
    let s = createCrossState(createRng(1));
    s = stepCross(s, { dirs: ["up"] }, DT, rng);
    expect(s.bot.hop).toBeNull();
    s = run(s, INTRO_TIME - DT - 0.02).s;
    expect(s.phase).toBe("intro");
    s = run(s, 0.05).s;
    expect(s.phase).toBe("playing");
  });
});

describe("hops", () => {
  it("up moves one row in 0.1 s, scores 10 and emits hop", () => {
    const { s, events } = run(playing(), HOP, ["up"]);
    expect(s.bot.row).toBe(12);
    expect(s.bot.hop).toBeNull();
    expect(s.score).toBe(10);
    expect(events).toContain("hop");
  });

  it("does not score twice for the same row on a trip", () => {
    let s = run(playing(), HOP, ["up"]).s;
    s = run(s, HOP, ["down"]).s;
    s = run(s, HOP, ["up"]).s;
    expect(s.bot.row).toBe(12);
    expect(s.score).toBe(10);
  });

  it("a press during a hop runs on landing, and only the last one", () => {
    let s = stepCross(playing(), { dirs: ["up"] }, DT, rng);
    s = stepCross(s, { dirs: ["left", "up"] }, DT, rng);
    s = run(s, 0.3).s;
    expect(s.bot.row).toBe(11);
    expect(s.bot.x).toBe(START_COL * CELL);
  });

  it("blocks left at column 0 and down at the start row with a bump", () => {
    const left = run(playing({}, { x: 0 }), HOP, ["left"]);
    expect(left.s.bot.x).toBe(0);
    expect(left.events).toEqual(["bump"]);
    const down = run(playing(), HOP, ["down"]);
    expect(down.s.bot.row).toBe(START_ROW);
    expect(down.events).toEqual(["bump"]);
  });
});

describe("highway", () => {
  it("a vehicle on the target cell kills; after 1 s BIT is back at the start with a full battery", () => {
    const world = lanes({ 12: [piece(START_COL * CELL, 1, "car")] });
    const { s: died, events } = run(playing({ battery: 12 }, {}, world), HOP, ["up"]);
    let s = died;
    expect(events).toContain("die");
    expect(s.phase).toBe("dying");
    expect(s.cause).toBe("vehicle");
    expect(s.lives).toBe(2);
    s = run(s, DYING_TIME + 0.05).s;
    expect(s.phase).toBe("playing");
    expect(s.bot).toMatchObject({ x: START_COL * CELL, row: START_ROW });
    expect(s.battery).toBeCloseTo(30, 0);
  });

  it("a fast car never passes through BIT with dt = 0.05", () => {
    // BIT waits on row 12; a car at 260 px/s comes from the right.
    const world = lanes({ 12: [piece(W, 1, "car")] }, { 12: 260 });
    const { s } = run(playing({}, { row: 12, x: 4 * CELL }, world), 1.5, [], 0.05);
    expect(s.cause).toBe("vehicle");
  });
});

describe("data stream", () => {
  const atMedian = { row: 6, x: 5 * CELL };

  it("hopping onto the stream without a piece drowns BIT", () => {
    const { s } = run(playing({}, atMedian), HOP, ["up"]);
    expect(s.cause).toBe("stream");
  });

  it("BIT rides a barge", () => {
    const world = lanes({ 5: [piece(4 * CELL, 3, "barge")] }, { 5: 45 });
    const { s } = run(playing({}, atMedian, world), 1, ["up"]);
    expect(s.phase).toBe("playing");
    expect(s.bot.row).toBe(5);
    // Row 5 flows left at 45 px/s; the hop took 0.1 s of the second.
    expect(s.bot.x).toBeCloseTo(5 * CELL - 45 * 0.9, 0);
  });

  it("being carried off the board kills (edge)", () => {
    const world = lanes({ 5: [piece(-2 * CELL, 3, "barge")] }, { 5: 45 });
    const { s } = run(playing({}, { row: 5, x: 0 }, world), 1);
    expect(s.cause).toBe("edge");
  });

  it("a glitch that fades under BIT kills (glitch)", () => {
    const world = lanes({ 4: [piece(4 * CELL, 2, "glitch", 0)] });
    const { s } = run(playing({ clock: 3.5 }, { row: 4, x: 4 * CELL }, world), 0.5);
    expect(s.cause).toBe("glitch");
  });

  it("landing on a gone glitch is a glitch death", () => {
    const world = lanes({ 5: [piece(4 * CELL, 3, "glitch", 0)] });
    const { s } = run(playing({ clock: 4 }, atMedian, world), HOP, ["up"]);
    expect(s.cause).toBe("glitch");
  });
});

describe("docks", () => {
  const underDock = (i: number, dx = 0) => ({ row: 1, x: DOCK_COLS[i] * CELL + dx });
  const barges = () => lanes({ 1: [piece(0, 12, "barge")] });

  it("an aligned free dock takes the delivery: 50 + battery × 10, and a new trip", () => {
    const { s, events } = run(playing({ battery: 20.5, bestRow: 1 }, underDock(1, 10), barges()), HOP, ["up"]);
    expect(events).toContain("deliver");
    expect(s.docks).toEqual([false, true, false, false]);
    expect(s.score).toBe(10 + 50 + 20 * 10);
    expect(s.bot).toMatchObject({ row: START_ROW, x: START_COL * CELL, carrying: false });
    expect(s.battery).toBeCloseTo(30, 0);
    expect(s.packetCol).not.toBeNull();
  });

  it("a misaligned or full dock bumps and BIT stays on its barge", () => {
    const off = run(playing({}, underDock(0, 20), barges()), HOP, ["up"]);
    expect(off.events).toContain("bump");
    expect(off.s.bot.row).toBe(1);
    const full = run(playing({ docks: [true, false, false, false] }, underDock(0), barges()), HOP, ["up"]);
    expect(full.events).toContain("bump");
    expect(full.s.bot.row).toBe(1);
  });

  it("the packet doubles the next delivery and is lost on death", () => {
    let s = run(playing({ packetCol: 5 }, { row: 7, x: 5 * CELL }), HOP, ["up"]).s;
    expect(s.bot.carrying).toBe(true);
    expect(s.packetCol).toBeNull();
    const delivered = run(playing({ battery: 10.2, bestRow: 1 }, { ...underDock(2), carrying: true }, barges()), HOP, ["up"]).s;
    expect(delivered.score).toBe((50 + 100) * 2 + 10);
    s = run(playing({}, { row: 6, x: 5 * CELL, carrying: true }), HOP, ["up"]).s;
    expect(s.bot.carrying).toBe(false);
  });

  it("filling the 4th dock clears the round: +250, round banner, then empty docks, level 2 and 28 s", () => {
    const { s: cleared, events } = run(playing({ docks: [true, true, true, false], battery: 0.6, bestRow: 1 }, underDock(3), barges()), HOP, ["up"]);
    let s = cleared;
    expect(events).toContain("round");
    expect(s.phase).toBe("round");
    expect(s.score).toBe(10 + 50 + ROUND_BONUS);
    s = run(s, ROUND_TIME + 0.05).s;
    expect(s.phase).toBe("playing");
    expect(s.docks).toEqual([false, false, false, false]);
    expect(s.level).toBe(2);
    expect(s.battery).toBeCloseTo(28, 0);
  });
});

describe("battery", () => {
  it("drains 1 per second only while playing and kills at 0", () => {
    expect(run(playing({ battery: 5 }), 1).s.battery).toBeCloseTo(4, 1);
    const { s } = run(playing({ battery: 0.5 }), 1);
    expect(s.cause).toBe("battery");
    const intro = run({ ...createCrossState(createRng(2)) }, 1).s;
    expect(intro.battery).toBe(30);
  });

  it("batteryFor goes down 2 s per level down to 20", () => {
    expect(batteryFor(1)).toBe(30);
    expect(batteryFor(2)).toBe(28);
    expect(batteryFor(6)).toBe(20);
    expect(batteryFor(10)).toBe(20);
  });
});

describe("game over", () => {
  it("losing the last life ends the game; afterwards only the clock moves", () => {
    let s = run(playing({ lives: 1 }, { row: 6, x: 5 * CELL }), HOP, ["up"]).s;
    expect(s.lives).toBe(0);
    s = run(s, DYING_TIME + 0.05).s;
    expect(s.phase).toBe("gameover");
    const later = run(s, 1, ["up"]).s;
    expect({ ...later, clock: 0 }).toEqual({ ...s, clock: 0, events: [] });
    expect(later.clock).toBeGreaterThan(s.clock);
    expect(crossStats(later)).toEqual({ score: s.score, lives: 0, level: 1 });
  });
});

describe("determinism", () => {
  it("same seed and presses → same state after 600 steps", () => {
    const play = () => {
      const r = createRng(42);
      let s = createCrossState(r);
      for (let i = 0; i < 600; i++) s = stepCross(s, { dirs: i % 20 === 0 ? ["up"] : [] }, DT, r);
      return s;
    };
    expect(play()).toEqual(play());
  });
});

describe("inputs", () => {
  it("keyToDir maps arrows, WASD and Space", () => {
    expect(keyToDir("ArrowUp")).toBe("up");
    expect(keyToDir("Space")).toBe("up");
    expect(keyToDir("KeyS")).toBe("down");
    expect(keyToDir("KeyA")).toBe("left");
    expect(keyToDir("ArrowRight")).toBe("right");
    expect(keyToDir("KeyP")).toBeNull();
  });

  it("padToDir: d-pad, A and B = up, START and SELECT = null", () => {
    expect(padToDir("left")).toBe("left");
    expect(padToDir("down")).toBe("down");
    expect(padToDir("a")).toBe("up");
    expect(padToDir("b")).toBe("up");
    expect(padToDir("start")).toBeNull();
    expect(padToDir("select")).toBeNull();
  });

  it("swipeToDir uses the dominant axis; short drags are a tap (up)", () => {
    expect(swipeToDir(5, -3, 20)).toBe("up");
    expect(swipeToDir(40, 10, 20)).toBe("right");
    expect(swipeToDir(-40, 30, 20)).toBe("left");
    expect(swipeToDir(10, 50, 20)).toBe("down");
    expect(swipeToDir(0, -25, 20)).toBe("up");
  });
});

describe("advanceCross (SPEC 16)", () => {
  const DTS = [1 / 60, 1 / 144, 0.05, 1 / 30, 0, 0.0071];
  const DIRS: Dir[][] = [[], [], ["up"], [], ["left"], [], ["up", "up"], ["right"], [], ["down"], ["up", "left"], []];

  /**
   * Plays the same seed and presses with stepCross (pure) and with advanceCross on a deep copy,
   * comparing both states (events included) after every step.
   */
  function compare(start: CrossState, seed: number, steps: number, dirsAt: (i: number) => Dir[] = (i) => DIRS[i % DIRS.length]) {
    const r1 = createRng(seed);
    const r2 = createRng(seed);
    let pure = start;
    const inPlace = structuredClone(start);
    const phases = new Set<string>();
    const events = new Set<CrossEvent>();
    for (let i = 0; i < steps; i++) {
      const input = { dirs: dirsAt(i) };
      const dt = DTS[i % DTS.length];
      pure = stepCross(pure, input, dt, r1);
      const same = advanceCross(inPlace, input, dt, r2);
      expect(same).toBe(inPlace);
      expect(inPlace).toEqual(pure);
      phases.add(pure.phase);
      for (const e of pure.events) events.add(e);
    }
    return { state: pure, phases, events };
  }

  it("matches stepCross for 600 steps of a whole game: hops, deaths and game over", () => {
    const { phases, events } = compare(createCrossState(createRng(42)), 42, 600, (i) => (i % 5 === 0 ? ["up"] : DIRS[i % DIRS.length]));
    expect(events).toContain("hop");
    expect(events).toContain("die");
    expect(phases).toContain("dying");
  });

  it("matches stepCross through deliveries, the round and level 2", () => {
    const underDock3 = { row: 1, x: DOCK_COLS[3] * CELL };
    const start = playing({ docks: [true, true, true, false], battery: 20.5, bestRow: 1 }, underDock3, lanes({ 1: [piece(0, 12, "barge")] }));
    const { state, phases, events } = compare(start, 9, 600, (i) => (i === 0 ? ["up"] : i > 300 && i % 7 === 0 ? ["up"] : []));
    expect(events).toContain("deliver");
    expect(events).toContain("round");
    expect(phases).toContain("round");
    expect(state.level).toBe(2);
  });

  it("matches stepCross with the packet and a doubled delivery", () => {
    const start = playing({ battery: 10.2, bestRow: 1 }, { row: 1, x: DOCK_COLS[2] * CELL, carrying: true }, lanes({ 1: [piece(0, 12, "barge")] }));
    const { events } = compare(start, 3, 200, (i) => (i === 0 ? ["up"] : []));
    expect(events).toContain("deliver");
  });

  it("keeps the same objects step after step: no copies of the state, lanes or docks", () => {
    const s = createCrossState(createRng(5));
    const { lanes: laneArray, docks, events } = s;
    const firstPiece = s.lanes[0].pieces[0];
    for (let i = 0; i < 300; i++) advanceCross(s, { dirs: i % 30 === 0 ? ["up"] : [] }, 1 / 60, rng);
    expect(s.lanes).toBe(laneArray);
    expect(s.docks).toBe(docks);
    expect(s.events).toBe(events);
    expect(s.lanes[0].pieces[0]).toBe(firstPiece);
  });

  it("same seed and presses give the same score with either function", () => {
    const play = (step: typeof stepCross) => {
      const r = createRng(77);
      let s = createCrossState(r);
      for (let i = 0; i < 900; i++) s = step(s, { dirs: i % 12 === 0 ? ["up"] : i % 17 === 0 ? ["left"] : [] }, 1 / 60, r);
      return crossStats(s);
    };
    expect(play(advanceCross)).toEqual(play(stepCross));
  });
});
