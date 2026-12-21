/**
 * Routes that render without the site navigation bar (SPEC 10): immersive game screens that leave
 * through their own HUD buttons. Today only NEON ASCENT; other games join through a mobile spec.
 */
export const IMMERSIVE_PATHS: readonly string[] = ["/juegos/neon-ascent/jugar"];

/** True when `pathname` (as `usePathname()` returns it, without query) is an immersive route. */
export function isImmersivePath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return IMMERSIVE_PATHS.includes(normalized);
}
