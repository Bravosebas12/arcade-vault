import { describe, expect, it } from "vitest";
import { IMMERSIVE_PATHS, isImmersivePath } from "@/shared/lib/immersive-paths";

describe("isImmersivePath", () => {
  it("lists only the NEON ASCENT player today", () => {
    expect(IMMERSIVE_PATHS).toEqual(["/juegos/neon-ascent/jugar"]);
  });

  it("is true for the NEON ASCENT player (with or without a trailing slash)", () => {
    expect(isImmersivePath("/juegos/neon-ascent/jugar")).toBe(true);
    expect(isImmersivePath("/juegos/neon-ascent/jugar/")).toBe(true);
  });

  it("is false for the rest of the site and the other games", () => {
    for (const path of [
      "/",
      "/biblioteca",
      "/salon",
      "/acerca",
      "/acceso",
      "/juegos/neon-ascent",
      "/juegos/asteroids/jugar",
      "/juegos/falling-blocks/jugar",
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
