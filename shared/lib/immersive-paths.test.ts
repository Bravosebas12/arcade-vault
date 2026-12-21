import { describe, expect, it } from "vitest";
import { IMMERSIVE_PATHS, isImmersivePath } from "@/shared/lib/immersive-paths";

describe("isImmersivePath", () => {
  it("lists the NEON ASCENT, CIRCUIT CROSS, METEOR STORM, FALLING BLOCKS, BRICK BREAKER and NEON SNAKE players", () => {
    expect(IMMERSIVE_PATHS).toEqual([
      "/juegos/neon-ascent/jugar",
      "/juegos/circuit-cross/jugar",
      "/juegos/asteroids/jugar",
      "/juegos/falling-blocks/jugar",
      "/juegos/brick-breaker/jugar",
      "/juegos/snake/jugar",
    ]);
  });

  it("is true for the immersive players (with or without a trailing slash)", () => {
    expect(isImmersivePath("/juegos/neon-ascent/jugar/")).toBe(true);
    for (const path of IMMERSIVE_PATHS) expect(isImmersivePath(path)).toBe(true);
  });

  it("is false for the rest of the site and the other games", () => {
    for (const path of [
      "/",
      "/biblioteca",
      "/salon",
      "/acerca",
      "/acceso",
      "/juegos/neon-ascent",
      "/juegos/circuit-cross",
      "/juegos/asteroids",
      "/juegos/falling-blocks",
      "/juegos/brick-breaker",
      "/juegos/snake",
    ]) {
      expect(isImmersivePath(path)).toBe(false);
    }
  });

  it("is false without a pathname", () => {
    expect(isImmersivePath(null)).toBe(false);
    expect(isImmersivePath("")).toBe(false);
  });
});
