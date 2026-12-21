import { describe, expect, it } from "vitest";
import { arcadePlayReducer, initialArcadePlayState, type ArcadePlayState } from "@/features/arcade/lib/play-state";

const playing: ArcadePlayState = { ...initialArcadePlayState, stats: { score: 300, lives: 2, level: 2 }, runId: 4 };

describe("arcadePlayReducer", () => {
  it("starts unpaused, not over, unsaved, with no score", () => {
    expect(initialArcadePlayState).toMatchObject({ paused: false, gameOverPending: false, over: false, saved: false, runId: 0 });
    expect(initialArcadePlayState.stats.score).toBe(0);
  });

  it("stats updates score, lives and level", () => {
    const next = arcadePlayReducer(initialArcadePlayState, { type: "stats", stats: { score: 120, lives: 1, level: 3 } });
    expect(next.stats).toEqual({ score: 120, lives: 1, level: 3 });
  });

  it("stats is ignored once the game is over", () => {
    const over = arcadePlayReducer(playing, { type: "end" });
    expect(arcadePlayReducer(over, { type: "stats", stats: { score: 999, lives: 0, level: 9 } })).toBe(over);
  });

  it("togglePause toggles the pause", () => {
    const paused = arcadePlayReducer(playing, { type: "togglePause" });
    expect(paused.paused).toBe(true);
    expect(arcadePlayReducer(paused, { type: "togglePause" }).paused).toBe(false);
  });

  it("togglePause does nothing once the game is over", () => {
    const over = arcadePlayReducer(playing, { type: "end" });
    expect(arcadePlayReducer(over, { type: "togglePause" })).toBe(over);
  });

  describe("pause (direct, not a toggle)", () => {
    it("pauses a running game", () => {
      expect(arcadePlayReducer(playing, { type: "pause" }).paused).toBe(true);
    });

    it("never resumes a game that was already paused", () => {
      const paused = arcadePlayReducer(playing, { type: "togglePause" });
      expect(arcadePlayReducer(paused, { type: "pause" })).toBe(paused);
    });

    it("does nothing while the game over is pending or the modal is open", () => {
      const lost = arcadePlayReducer(playing, { type: "gameOver", stats: { score: 450, lives: 0, level: 2 } });
      expect(arcadePlayReducer(lost, { type: "pause" })).toBe(lost);
      const over = arcadePlayReducer(playing, { type: "end" });
      expect(arcadePlayReducer(over, { type: "pause" })).toBe(over);
    });
  });

  it("gameOver ends the game with the notified stats once revealed", () => {
    const lost = arcadePlayReducer(playing, { type: "gameOver", stats: { score: 450, lives: 0, level: 2 } });
    const over = arcadePlayReducer(lost, { type: "revealGameOver" });
    expect(over.over).toBe(true);
    expect(over.stats).toEqual({ score: 450, lives: 0, level: 2 });
  });

  it("end ends the game keeping the last notified stats", () => {
    const over = arcadePlayReducer(playing, { type: "end" });
    expect(over.over).toBe(true);
    expect(over.stats).toEqual(playing.stats);
  });

  it("ignores a gameOver after end, and an end after the game over modal is shown", () => {
    const ended = arcadePlayReducer(playing, { type: "end" });
    expect(arcadePlayReducer(ended, { type: "gameOver", stats: { score: 999, lives: 0, level: 9 } })).toBe(ended);
    const lost = arcadePlayReducer(playing, { type: "gameOver", stats: { score: 450, lives: 0, level: 2 } });
    const shown = arcadePlayReducer(lost, { type: "revealGameOver" });
    expect(arcadePlayReducer(shown, { type: "end" })).toBe(shown);
  });

  describe("game over delay (natural game over)", () => {
    const lostStats = { score: 450, lives: 0, level: 2 };
    const lost = arcadePlayReducer(playing, { type: "gameOver", stats: lostStats });

    it("starts with no pending game over", () => {
      expect(initialArcadePlayState.gameOverPending).toBe(false);
    });

    it("gameOver stops the game with the final stats but keeps the modal hidden", () => {
      expect(lost).toMatchObject({ gameOverPending: true, over: false, stats: lostStats });
    });

    it("revealGameOver opens the modal keeping the final stats", () => {
      const shown = arcadePlayReducer(lost, { type: "revealGameOver" });
      expect(shown).toMatchObject({ gameOverPending: false, over: true, stats: lostStats });
    });

    it("revealGameOver does nothing without a pending game over", () => {
      expect(arcadePlayReducer(playing, { type: "revealGameOver" })).toBe(playing);
      const ended = arcadePlayReducer(playing, { type: "end" });
      expect(arcadePlayReducer(ended, { type: "revealGameOver" })).toBe(ended);
    });

    it("ignores pause, stats and a second gameOver while pending", () => {
      expect(arcadePlayReducer(lost, { type: "togglePause" })).toBe(lost);
      expect(arcadePlayReducer(lost, { type: "stats", stats: { score: 999, lives: 3, level: 9 } })).toBe(lost);
      expect(arcadePlayReducer(lost, { type: "gameOver", stats: { score: 999, lives: 0, level: 9 } })).toBe(lost);
    });

    it("end (FIN) opens the modal right away while pending", () => {
      const ended = arcadePlayReducer(lost, { type: "end" });
      expect(ended).toMatchObject({ gameOverPending: false, over: true, stats: lostStats });
    });

    it("restart cancels the pending game over", () => {
      expect(arcadePlayReducer(lost, { type: "restart" })).toEqual({ ...initialArcadePlayState, runId: 5 });
    });
  });

  it("saved marks the score as saved", () => {
    expect(arcadePlayReducer(arcadePlayReducer(playing, { type: "end" }), { type: "saved" }).saved).toBe(true);
  });

  it("restart goes back to the initial state and increments runId", () => {
    const over = arcadePlayReducer(arcadePlayReducer(playing, { type: "end" }), { type: "saved" });
    expect(arcadePlayReducer(over, { type: "restart" })).toEqual({ ...initialArcadePlayState, runId: 5 });
  });

  describe("nameTaken (SPEC 17)", () => {
    const saved = arcadePlayReducer(arcadePlayReducer(playing, { type: "end" }), { type: "saved" });

    it("asks for another name, and saving again clears it", () => {
      const taken = arcadePlayReducer(saved, { type: "nameTaken", runId: 4 });
      expect(taken).toMatchObject({ over: true, saved: false, nameTaken: true });
      expect(arcadePlayReducer(taken, { type: "saved" })).toMatchObject({ saved: true, nameTaken: false });
    });

    it("ignores the late answer of a previous run", () => {
      const next = arcadePlayReducer(saved, { type: "restart" });
      expect(arcadePlayReducer(next, { type: "nameTaken", runId: 4 })).toBe(next);
      const savedAgain = arcadePlayReducer(next, { type: "saved" });
      expect(arcadePlayReducer(savedAgain, { type: "nameTaken", runId: 4 })).toBe(savedAgain);
    });
  });
});
