import { describe, expect, it } from "vitest";
import { createRng } from "@/features/arcade/lib/rng";
import {
  CAMERA_LEAD,
  CHAIN_MAX,
  DYING_TIME,
  INTRO_TIME,
  JUMP_BUFFER,
  JUMP_VX,
  LEFT_X,
  ORB_POINTS,
  PLAYER_W,
  RIGHT_X,
  SEGMENT_H,
  TIDE_LAG,
  TIDE_START,
  type WallKind,
} from "@/features/arcade/neon-ascent/engine/constants";
import {
  ascentStats,
  createAscentState,
  isShockOn,
  keyToTaps,
  ledgeTopOf,
  levelFor,
  padToTaps,
  stepAscent,
  tideSpeedFor,
  wallAt,
  type AscentEvent,
  type AscentState,
  type Player,
  type Segment,
} from "@/features/arcade/neon-ascent/engine/state";

const DT = 1 / 60;
const rng = createRng(3);
const RIGHT_CLING = RIGHT_X - PLAYER_W;

type Patch = Partial<Omit<Segment, "index">>;

/** 120 normal segments without ledges (no generation happens below 9600 px), with patches. */
function segments(patches: Record<number, Patch> = {}): Segment[] {
  return Array.from({ length: 120 }, (_, index) => ({
    index,
    left: "normal" as WallKind,
    right: "normal" as WallKind,
    ledge: null,
    shockOffset: 0,
    hasDrone: false,
    ...patches[index],
  }));
}

/** A game already playing on a controlled world; the tide does not start unless asked. */
function playing(patch: Partial<AscentState> = {}, player: Partial<Player> = {}, world: Record<number, Patch> = {}): AscentState {
  const base = createAscentState(rng);
  const s: AscentState = {
    ...base,
    phase: "playing",
    timer: 0,
    tideDelay: 1e9,
    segments: segments(world),
    drones: [],
    orbs: [],
    ...patch,
  };
  s.player = { ...base.player, ...player };
  s.cameraY = Math.max(s.cameraY, s.player.y - CAMERA_LEAD);
  return s;
}

/** Runs `n` steps of `dt`; taps[i] is the input of step i. Collects every event. */
function run(state: AscentState, n: number, taps: Record<number, number> = {}, dt = DT) {
  let s = state;
  const events: AscentEvent[] = [];
  for (let i = 0; i < n; i++) {
    s = stepAscent(s, { taps: taps[i] ?? 0 }, dt, rng);
    events.push(...s.events);
  }
  return { s, events };
}

/** Steps until `done` (at most `max` steps); returns the state and the number of steps. */
function until(state: AscentState, done: (s: AscentState) => boolean, max = 600, firstTaps = 0) {
  let s = state;
  for (let i = 0; i < max; i++) {
    s = stepAscent(s, { taps: i === 0 ? firstTaps : 0 }, DT, rng);
    if (done(s)) return { s, steps: i + 1 };
  }
  throw new Error("condition never met");
}

describe("createAscentState", () => {
  it("starts in the intro, clinging to the left wall on the base, with the tide below", () => {
    const s = createAscentState(createRng(1));
    expect(s.phase).toBe("intro");
    expect(s.timer).toBe(INTRO_TIME);
    expect(s.player).toMatchObject({ x: LEFT_X, y: 0, mode: "cling", side: "left", onLedge: false });
    expect(s.tideY).toBe(TIDE_START);
    expect(s.cameraY).toBe(-CAMERA_LEAD);
    expect(ascentStats(s)).toEqual({ score: 0, lives: null, level: 1 });
    expect(s.segments[0].index).toBe(0);
    expect((s.segments.at(-1)!.index + 1) * SEGMENT_H).toBeGreaterThanOrEqual(s.cameraY + 2 * 640);
  });
});

describe("intro", () => {
  it("lasts 1.5 s and ignores taps", () => {
    const start = createAscentState(createRng(1));
    let s = start;
    let t = 0;
    while (s.phase === "intro") {
      s = stepAscent(s, { taps: 3 }, DT, rng);
      t += DT;
      if (s.phase === "intro") expect(s.player).toEqual(start.player);
    }
    expect(t).toBeCloseTo(INTRO_TIME, 1);
    expect(s.phase).toBe("playing");
    expect(s.tideDelay).toBe(1);
    expect(s.player.mode).toBe("cling");
  });
});

describe("jump arc", () => {
  it("crosses to the right wall in 0.6 s, about 126 px higher", () => {
    const { s, steps } = until(playing(), (st) => st.player.mode === "cling" && st.player.side === "right", 100, 1);
    expect(Math.abs(steps * DT - 0.6)).toBeLessThanOrEqual(DT + 1e-9);
    expect(s.player.x).toBe(RIGHT_CLING);
    expect(s.player.y).toBeGreaterThanOrEqual(124);
    expect(s.player.y).toBeLessThanOrEqual(128);
  });

  it("emits jump and grab", () => {
    const { events } = run(playing(), 40, { 0: 1 });
    expect(events).toContain("jump");
    expect(events).toContain("grab");
  });
});

describe("sliding", () => {
  it("1 s on a normal wall goes down 60 px", () => {
    const { s } = run(playing({}, { y: 400 }), 60);
    expect(s.player.y).toBeCloseTo(340, 6);
  });

  it("a slick wall slides at 300 px/s", () => {
    const world: Record<number, Patch> = {};
    for (let k = 5; k <= 12; k++) world[k] = { left: "slick" };
    const { s } = run(playing({}, { y: 960 }, world), 30);
    expect(s.player.y).toBeCloseTo(810, 6);
    expect(s.phase).toBe("playing");
  });

  it("on a ledge it does not move, and sliding onto one stops there", () => {
    const top = ledgeTopOf(5); // 456
    const onLedge = run(playing({}, { y: top, onLedge: true }, { 5: { ledge: "left" } }), 60).s;
    expect(onLedge.player.y).toBe(top);
    const slid = run(playing({}, { y: 500 }, { 5: { ledge: "left" } }), 60).s;
    expect(slid.player.y).toBe(top);
    expect(slid.player.onLedge).toBe(true);
  });

  it("a ledge on the other side does not stop the slide", () => {
    const { s } = run(playing({}, { y: 500 }, { 5: { ledge: "right" } }), 60);
    expect(s.player.y).toBeCloseTo(440, 6);
  });

  it("the base stops the slide at 0", () => {
    const { s } = run(playing({}, { y: 10 }), 60);
    expect(s.player.y).toBe(0);
    expect(s.phase).toBe("playing");
  });
});

describe("no rebound: a tap in the air only fills the buffer", () => {
  it("does not change vx nor vy at any moment of the flight", () => {
    for (const at of [1, 10, 20, 30]) {
      const plain = run(playing(), at + 1, { 0: 1 }).s;
      const tapped = run(playing(), at + 1, { 0: 1, [at]: 1 }).s;
      expect(tapped.player.vx).toBe(plain.player.vx);
      expect(tapped.player.vy).toBe(plain.player.vy);
      expect(tapped.player.y).toBe(plain.player.y);
      expect(tapped.player.buffer).toBeGreaterThan(0);
      expect(tapped.player.buffer).toBeLessThanOrEqual(JUMP_BUFFER);
      expect(tapped.events).not.toContain("jump");
    }
  });

  it("a tap 0.1 s before the grab jumps in the same step as the grab", () => {
    // The grab happens on step 36 (t = 0.6 s); the tap on step 30 is stored at t = 0.5 s.
    let s = run(playing(), 30, { 0: 1 }).s;
    s = stepAscent(s, { taps: 1 }, DT, rng);
    for (let i = 0; i < 10 && !s.events.includes("grab"); i++) s = stepAscent(s, { taps: 0 }, DT, rng);
    expect(s.events).toEqual(expect.arrayContaining(["grab", "jump"]));
    expect(s.player.mode).toBe("air");
    expect(s.player.side).toBe("left");
    expect(s.player.vx).toBe(-JUMP_VX);
  });

  it("a tap 0.2 s before the grab is lost", () => {
    let s = run(playing(), 24, { 0: 1 }).s;
    s = stepAscent(s, { taps: 1 }, DT, rng);
    for (let i = 0; i < 20 && !s.events.includes("grab"); i++) s = stepAscent(s, { taps: 0 }, DT, rng);
    expect(s.events).toContain("grab");
    expect(s.events).not.toContain("jump");
    expect(s.player.mode).toBe("cling");
    expect(s.player.buffer).toBe(0);
  });
});

describe("void", () => {
  it("bounces with half the horizontal speed and stays in the air", () => {
    const s0 = playing({}, { x: 360, y: 400, vx: JUMP_VX, vy: 0, mode: "air", side: "right" }, { 5: { right: "void" } });
    const s = stepAscent(s0, { taps: 0 }, DT, rng);
    expect(s.player.vx).toBe(-JUMP_VX / 2);
    expect(s.player.mode).toBe("air");
    expect(s.player.side).toBe("left");
    expect(s.events).not.toContain("grab");
  });

  it("a void under a clinging player releases it, and it grabs again below", () => {
    const s0 = playing({}, { y: 420 }, { 5: { left: "void" } });
    let s = stepAscent(s0, { taps: 0 }, DT, rng);
    expect(s.player.mode).toBe("air");
    expect(s.player.vx).toBe(0);
    s = until(s, (st) => st.player.mode === "cling", 60).s;
    expect(s.player.side).toBe("left");
    expect(s.player.y + 11).toBeLessThan(5 * SEGMENT_H);
  });
});

describe("shock", () => {
  const seg = (shockOffset: number): Segment => ({ index: 0, left: "shock", right: "normal", ledge: null, shockOffset, hasDrone: false });

  it("is on in [1.2, 1.8) of its cycle", () => {
    expect(isShockOn(seg(0), 0)).toBe(false);
    expect(isShockOn(seg(0), 1.19)).toBe(false);
    expect(isShockOn(seg(0), 1.2)).toBe(true);
    expect(isShockOn(seg(0), 1.79)).toBe(true);
    expect(isShockOn(seg(0), 1.8)).toBe(false);
    expect(isShockOn(seg(1.0), 0.3)).toBe(true);
    expect(isShockOn(seg(1.0), 3.0)).toBe(false);
  });

  it("off, it is grabbed like a normal wall", () => {
    const s0 = playing({ clock: 0 }, { x: 360, y: 400, vx: JUMP_VX, vy: 0, mode: "air", side: "right" }, { 5: { right: "shock", shockOffset: 0 } });
    const s = stepAscent(s0, { taps: 0 }, DT, rng);
    expect(s.player.mode).toBe("cling");
    expect(s.phase).toBe("playing");
  });

  it("on, touching it kills", () => {
    const s0 = playing({ clock: 0 }, { x: 360, y: 400, vx: JUMP_VX, vy: 0, mode: "air", side: "right" }, { 5: { right: "shock", shockOffset: 1.3 } });
    const s = stepAscent(s0, { taps: 0 }, DT, rng);
    expect(s.phase).toBe("dying");
    expect(s.cause).toBe("shock");
    expect(s.events).toContain("die");
  });

  it("clinging to a segment that turns on kills in that step", () => {
    let s = playing({ clock: 0 }, { y: 420 }, { 5: { left: "shock", shockOffset: 1.18 } });
    s = stepAscent(s, { taps: 0 }, 0.01, rng);
    expect(s.phase).toBe("playing");
    s = stepAscent(s, { taps: 0 }, DT, rng);
    expect(s.phase).toBe("dying");
    expect(s.cause).toBe("shock");
  });

  it("wallAt reads the segment kind, and normal outside the window", () => {
    const s = playing({}, {}, { 5: { right: "shock" } });
    expect(wallAt(s, "right", 5 * SEGMENT_H + 1)).toBe("shock");
    expect(wallAt(s, "left", 5 * SEGMENT_H + 1)).toBe("normal");
    expect(wallAt(s, "right", -50)).toBe("normal");
    expect(wallAt(s, "right", 1e6)).toBe("normal");
  });
});

describe("ledges", () => {
  it("falling onto one, the player stands on it", () => {
    const top = ledgeTopOf(5);
    const s0 = playing({}, { x: 60, y: top + 20, vx: 0, vy: -100, mode: "air", side: "left" }, { 5: { ledge: "left" } });
    const s = until(s0, (st) => st.player.mode === "cling", 30).s;
    expect(s.player).toMatchObject({ y: top, onLedge: true, side: "left", x: LEFT_X });
    expect(s.events).toContain("grab");
  });

  it("going up, the player passes through it", () => {
    const top = ledgeTopOf(5);
    const s0 = playing({}, { x: 60, y: top - 20, vx: 0, vy: 400, mode: "air", side: "left" }, { 5: { ledge: "left" } });
    const s = run(s0, 6).s;
    expect(s.player.y).toBeGreaterThan(top);
    expect(s.player.mode).toBe("air");
  });

  it("jumping from a ledge works like from a wall", () => {
    const top = ledgeTopOf(5);
    const s = run(playing({}, { y: top, onLedge: true }, { 5: { ledge: "left" } }), 1, { 0: 1 }).s;
    expect(s.player).toMatchObject({ mode: "air", side: "right", onLedge: false, vx: JUMP_VX });
  });
});

describe("chain", () => {
  /** Waits for the next grab, then `wait` s more, then taps. */
  function grabWaitJump(s: AscentState, wait: number) {
    s = until(s, (st) => st.player.mode === "cling", 120).s;
    s = run(s, Math.round(wait / DT)).s;
    return stepAscent(s, { taps: 1 }, DT, rng);
  }

  it("three jumps 0.1 s after grabbing give chain 3 and 2 + 4 + 6 points", () => {
    let s = playing();
    for (let i = 0; i < 3; i++) s = grabWaitJump(s, 0.1);
    expect(s.chain).toBe(3);
    expect(s.chainBonus).toBe(12);
  });

  it("a slow jump resets the chain without points", () => {
    let s = playing();
    s = grabWaitJump(s, 0.1);
    s = grabWaitJump(s, 0.1);
    s = grabWaitJump(s, 0.5);
    expect(s.chain).toBe(0);
    expect(s.chainBonus).toBe(6);
  });

  it("never goes past 10", () => {
    const s = stepAscent(playing({ chain: CHAIN_MAX, chainBonus: 0 }, { clingTime: 0 }), { taps: 1 }, DT, rng);
    expect(s.chain).toBe(CHAIN_MAX);
    expect(s.chainBonus).toBe(2 * CHAIN_MAX);
  });
});

describe("orbs", () => {
  it("add 50 once and emit orb", () => {
    const s0 = playing({ orbs: [{ id: 99, x: 48, y: 410 }] }, { y: 410 });
    const { s, events } = run(s0, 10);
    expect(s.orbBonus).toBe(ORB_POINTS);
    expect(s.orbs).toEqual([]);
    expect(events.filter((e) => e === "orb")).toHaveLength(1);
    expect(s.score).toBe(Math.floor(s.maxAltitude / 10) + ORB_POINTS);
  });
});

describe("score and level", () => {
  it("climbing to 1234 and sliding to 1000 keeps 123 + bonus", () => {
    let s = playing({ orbBonus: 50, chainBonus: 6 }, { y: 1234 });
    s = stepAscent(s, { taps: 0 }, 0.001, rng);
    s = { ...s, maxAltitude: 1234 };
    s = run(s, Math.round(234 / 60 / DT)).s;
    expect(s.player.y).toBeLessThanOrEqual(1001);
    expect(s.score).toBe(123 + 56);
    expect(ascentStats(s)).toEqual({ score: 179, lives: null, level: 2 });
  });

  it("levelFor: one level every 100 m", () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(999)).toBe(1);
    expect(levelFor(1000)).toBe(2);
    expect(levelFor(4999)).toBe(5);
  });

  it("crossing 1000 px emits level and shows the banner for 1 s", () => {
    const s = run(playing({}, { x: 200, y: 990, vy: 900, mode: "air", side: "right" }), 1).s;
    expect(s.level).toBe(2);
    expect(s.events).toContain("level");
    expect(s.levelBanner).toBe(1);
  });
});

describe("tide", () => {
  it("tideSpeedFor: min(40 + 7 × (L − 1), 140)", () => {
    expect(tideSpeedFor(1)).toBe(40);
    expect(tideSpeedFor(2)).toBe(47);
    expect(tideSpeedFor(15)).toBe(138);
    expect(tideSpeedFor(16)).toBe(140);
    expect(tideSpeedFor(50)).toBe(140);
  });

  it("does not move during the intro nor the first second of play, then rises at 40 px/s", () => {
    let s = createAscentState(createRng(2));
    while (s.phase === "intro") {
      s = stepAscent(s, { taps: 0 }, DT, rng);
      expect(s.tideY).toBe(TIDE_START);
    }
    s = run(s, 59).s;
    expect(s.tideY).toBe(TIDE_START);
    s = run(s, 62).s;
    expect(s.tideY).toBeGreaterThan(TIDE_START + 35);
    expect(s.tideY).toBeLessThan(TIDE_START + 45);
  });

  it("never stays more than 80 px below the camera", () => {
    const s = run(playing({}, { y: 2000 }), 1).s;
    expect(s.cameraY).toBeGreaterThanOrEqual(2000 - CAMERA_LEAD - 1);
    expect(s.tideY).toBeGreaterThanOrEqual(s.cameraY - TIDE_LAG);
  });
});

describe("camera", () => {
  it("keeps the player 260 px above the bottom edge and only goes up", () => {
    let s = run(playing({}, { y: 1000 }), 1).s;
    expect(s.cameraY).toBeGreaterThanOrEqual(740 - 1);
    const high = s.cameraY;
    s = run(s, 60).s;
    expect(s.player.y).toBeLessThan(1000);
    expect(s.cameraY).toBe(high);
  });
});

describe("deaths", () => {
  it("the tide kills", () => {
    const s = stepAscent(playing({ tideY: 399 }, { y: 400 }), { taps: 0 }, DT, rng);
    expect(s.phase).toBe("dying");
    expect(s.cause).toBe("tide");
  });

  it("a drone kills", () => {
    const s = stepAscent(playing({ drones: [{ id: 1, x: 60, y: 410, vx: 0 }] }, { y: 400 }), { taps: 0 }, DT, rng);
    expect(s.cause).toBe("drone");
  });

  it("falling below the screen kills", () => {
    const s0 = playing({ cameraY: 1000, tideY: 930 }, { x: 200, y: 960, vx: 0, vy: -300, mode: "air", side: "left" });
    const s = run(s0, 2).s;
    expect(s.cause).toBe("fall");
  });

  it("dying lasts 1 s, then game over freezes everything but the clock", () => {
    let s = stepAscent(playing({ tideY: 399 }, { y: 400 }), { taps: 0 }, DT, rng);
    expect(s.timer).toBe(DYING_TIME);
    s = run(s, 59).s;
    expect(s.phase).toBe("dying");
    s = run(s, 2).s;
    expect(s.phase).toBe("gameover");
    const after = run(s, 30, { 0: 2, 5: 1 }).s;
    expect({ ...after, clock: 0 }).toEqual({ ...s, clock: 0, events: [] });
    expect(after.clock).toBeGreaterThan(s.clock);
  });
});

describe("substeps", () => {
  it("with dt = 0.05 the player never crosses a wall", () => {
    let s = playing();
    let taps = 1;
    for (let i = 0; i < 200; i++) {
      s = stepAscent(s, { taps }, 0.05, rng);
      taps = s.player.mode === "cling" ? 1 : 0;
      expect(s.player.x).toBeGreaterThanOrEqual(LEFT_X);
      expect(s.player.x).toBeLessThanOrEqual(RIGHT_CLING);
    }
    expect(s.phase).toBe("playing");
    expect(s.maxAltitude).toBeGreaterThan(1000);
  });

  it("with dt = 0.05 the player never passes through a drone on its path", () => {
    // At t = 0.3 s the jump is at x ≈ 202, y ≈ 530 (feet).
    const s0 = playing({ drones: [{ id: 1, x: 210, y: 541, vx: 0 }] }, { y: 400 });
    const s = run(s0, 20, { 0: 1 }, 0.05).s;
    expect(s.cause).toBe("drone");
  });
});

describe("determinism", () => {
  it("same seed and same taps give the same state after 600 steps", () => {
    const play = () => {
      const r = createRng(42);
      let s = createAscentState(r);
      for (let i = 0; i < 600; i++) s = stepAscent(s, { taps: i % 37 === 0 ? 1 : 0 }, DT, r);
      return s;
    };
    expect(play()).toEqual(play());
  });

  it("never mutates the state it receives", () => {
    const s0 = playing({ orbs: [{ id: 9, x: 48, y: 410 }], drones: [{ id: 1, x: 200, y: 600, vx: 80 }] }, { y: 400 });
    const copy = structuredClone(s0);
    run(s0, 30, { 0: 1 });
    expect(s0).toEqual(copy);
  });
});

describe("padToTaps and keyToTaps", () => {
  const cling = (side: "left" | "right") => ({ mode: "cling" as const, side });
  const air = (side: "left" | "right") => ({ mode: "air" as const, side });

  it("up, A and B always jump; down, start and select never", () => {
    for (const p of [cling("left"), air("right")]) {
      expect(padToTaps("up", p)).toBe(1);
      expect(padToTaps("a", p)).toBe(1);
      expect(padToTaps("b", p)).toBe(1);
      expect(padToTaps("down", p)).toBe(0);
      expect(padToTaps("start", p)).toBe(0);
      expect(padToTaps("select", p)).toBe(0);
    }
  });

  it("clinging, ← and → jump only towards the opposite wall", () => {
    expect(padToTaps("right", cling("left"))).toBe(1);
    expect(padToTaps("left", cling("left"))).toBe(0);
    expect(padToTaps("left", cling("right"))).toBe(1);
    expect(padToTaps("right", cling("right"))).toBe(0);
  });

  it("in the air, ← and → count only towards the wall it is flying to", () => {
    expect(padToTaps("right", air("right"))).toBe(1);
    expect(padToTaps("left", air("right"))).toBe(0);
    expect(padToTaps("left", air("left"))).toBe(1);
  });

  it("keys: Space, ↑ and W jump; ←/A and →/D follow the same rule; others do nothing", () => {
    for (const code of ["Space", "ArrowUp", "KeyW"]) expect(keyToTaps(code, cling("right"))).toBe(1);
    expect(keyToTaps("ArrowRight", cling("left"))).toBe(1);
    expect(keyToTaps("KeyD", cling("left"))).toBe(1);
    expect(keyToTaps("ArrowLeft", cling("left"))).toBe(0);
    expect(keyToTaps("KeyA", cling("right"))).toBe(1);
    for (const code of ["ArrowDown", "KeyS", "KeyP", "Escape", "Enter"]) expect(keyToTaps(code, cling("left"))).toBe(0);
  });
});

describe("smoke bot", () => {
  const dummy = () => 0.5;

  /** Jumps as soon as it clings if the jump is predicted to grab the other wall; otherwise waits. */
  function botTaps(s: AscentState): number {
    if (s.phase !== "playing" || s.player.mode !== "cling") return 0;
    let t = stepAscent(s, { taps: 1 }, DT, dummy);
    for (let i = 0; i < 60; i++) {
      if (t.phase !== "playing") return 0;
      if (t.player.mode === "cling") return t.player.side !== s.player.side ? 1 : 0;
      t = stepAscent(t, { taps: 0 }, DT, dummy);
    }
    return 0;
  }

  it("reaches 300 m with seeds 1 to 10 without being caught by the tide", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const r = createRng(seed);
      let s = createAscentState(r);
      for (let i = 0; i < 60 * 300 && s.maxAltitude < 3000 && s.phase !== "gameover"; i++) {
        s = stepAscent(s, { taps: botTaps(s) }, DT, r);
      }
      expect({ seed, cause: s.cause, reached: s.maxAltitude >= 3000 }).toEqual({ seed, cause: null, reached: true });
    }
  });
});
