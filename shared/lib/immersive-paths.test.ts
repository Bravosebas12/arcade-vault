import { describe, expect, it } from "vitest";
import { IMMERSIVE_PATHS, isImmersivePath } from "@/shared/lib/immersive-paths";

describe("isImmersivePath", () => {
  it("lists the NEON ASCENT, CIRCUIT CROSS, METEOR STORM and FALLING BLOCKS players", () => {
    expect(IMMERSIVE_PATHS).toEqual(["/juegos/neon-ascent/jugar", "/juegos/circuit-cross/jugar", "/juegos/asteroids/jugar", "/juegos/falling-blocks/jugar"]);
  });

  it("is true for the immersive players (with or without a trailing slash)", () => {
    expect(isImmersivePath("/juegos/neon-ascent/jugar")).toBe(true);
    expect(isImmersivePath("/juegos/neon-ascent/jugar/")).toBe(true);
    expect(isImmersivePath("/juegos/circuit-cross/jugar")).toBe(true);
    expect(isImmersivePath("/juegos/asteroids/jugar")).toBe(true);
    expect(isImmersivePath("/juegos/falling-blocks/jugar")).toBe(true);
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
      "/juegos/brick-breaker/jugar",
      "/juegos/snake/jugar",
    ]) {
      expect(isImmersivePath(path)).toBe(false);
    }
  });

  it("is false without a pathname", () => {
    expect(isImmersivePath(null)).toBe(false);
    expect(isImmersivePath("")).toBe(false);
  });
});
