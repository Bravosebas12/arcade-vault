import { describe, expect, it } from "vitest";
import { GAMES } from "@/features/games/data/catalog";
import { filterGames } from "@/features/games/lib/filter-games";

const ids = (games: readonly { id: string }[]) => games.map((g) => g.id);

describe("filterGames", () => {
  it("lists the six real games in catalog order", () => {
    expect(ids(GAMES)).toEqual(["brick-breaker", "falling-blocks", "asteroids", "snake", "neon-ascent", "circuit-cross"]);
  });

  it("returns every game for TODOS and an empty query", () => {
    expect(filterGames(GAMES, "", "TODOS")).toEqual(GAMES);
  });

  it("filters by category", () => {
    expect(ids(filterGames(GAMES, "", "SHOOTER"))).toEqual(["asteroids"]);
    expect(ids(filterGames(GAMES, "", "PUZZLE"))).toEqual(["falling-blocks"]);
    expect(ids(filterGames(GAMES, "", "ARCADE"))).toEqual(["brick-breaker", "snake", "circuit-cross"]);
    expect(ids(filterGames(GAMES, "", "PLATFORM"))).toEqual(["neon-ascent"]);
  });

  it("filters by title ignoring case", () => {
    expect(ids(filterGames(GAMES, "fall", "TODOS"))).toEqual(["falling-blocks"]);
    expect(ids(filterGames(GAMES, "METEOR", "TODOS"))).toEqual(["asteroids"]);
    expect(ids(filterGames(GAMES, "brick", "TODOS"))).toEqual(["brick-breaker"]);
    expect(ids(filterGames(GAMES, "neon s", "TODOS"))).toEqual(["snake"]);
    expect(ids(filterGames(GAMES, "ascent", "TODOS"))).toEqual(["neon-ascent"]);
    expect(ids(filterGames(GAMES, "circuit", "TODOS"))).toEqual(["circuit-cross"]);
  });

  it("combines query and category", () => {
    expect(ids(filterGames(GAMES, "fall", "SHOOTER"))).toEqual([]);
    expect(ids(filterGames(GAMES, "fall", "PUZZLE"))).toEqual(["falling-blocks"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterGames(GAMES, "zzz", "TODOS")).toEqual([]);
  });
});
