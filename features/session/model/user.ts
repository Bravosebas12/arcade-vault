/** Signed-in player. `name` is the unique name of public.profiles: uppercase, 1–10 characters. */
export type SessionUser = { id: string; name: string; email: string };

export type SessionState =
  /** Not known yet: SSR, hydration, and until Supabase answers. */
  | { status: "loading" }
  | { status: "guest" }
  /** Signed in without a player name: someone else took `takenName`, the one asked for. Plays as a guest. */
  | { status: "needs-name"; id: string; email: string; takenName: string | null }
  | { status: "authenticated"; user: SessionUser };
