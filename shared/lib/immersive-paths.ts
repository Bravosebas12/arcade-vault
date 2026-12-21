/**
 * Routes that render without the site navigation bar (SPEC 10): immersive game screens that leave
 * through their own HUD buttons: NEON ASCENT (SPEC 10), CIRCUIT CROSS (SPEC 15), METEOR STORM (SPEC
 * 11), FALLING BLOCKS (SPEC 12), BRICK BREAKER (SPEC 13) and NEON SNAKE (SPEC 14). Other games join
 * through their mobile spec.
 */
export const IMMERSIVE_PATHS: readonly string[] = [
  "/juegos/neon-ascent/jugar",
  "/juegos/circuit-cross/jugar",
  "/juegos/asteroids/jugar",
  "/juegos/falling-blocks/jugar",
  "/juegos/brick-breaker/jugar",
  "/juegos/snake/jugar",
];

/** True when `pathname` (as `usePathname()` returns it, without query) is an immersive route. */
export function isImmersivePath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return IMMERSIVE_PATHS.includes(normalized);
}
