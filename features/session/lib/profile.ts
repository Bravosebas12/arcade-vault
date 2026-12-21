import type { SupabaseClient, User } from "@supabase/supabase-js";
import { isValidPlayerName } from "@/features/leaderboard/lib/score-input";
import type { SessionState } from "@/features/session/model/user";
import type { Database } from "@/shared/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

/** Default name of guests; public.profiles rejects it. */
export const RESERVED_NAME = "INVITADO";

const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";

/** Account names are stored trimmed and in uppercase. */
export const normalizeAccountName = (input: string): string => input.trim().toUpperCase();

/** Mirrors the check on public.profiles.player_name (expects a normalized name). */
export const isValidAccountName = (name: string): boolean => isValidPlayerName(name) && name !== RESERVED_NAME;

/** Name asked for in the sign-up form, normalized, or null. user_metadata is editable by its owner: never trust it. */
export function requestedName(metadata: Record<string, unknown> | undefined): string | null {
  const value = metadata?.player_name;
  const name = normalizeAccountName(typeof value === "string" ? value : "");
  return isValidAccountName(name) ? name : null;
}

type ReadResult = { status: "found"; name: string } | { status: "missing" } | { status: "unavailable" };

/** Reads the player name of an account (RLS only lets it read its own). Never throws. */
export async function readProfileName(client: Client, userId: string): Promise<ReadResult> {
  try {
    const { data, error } = await client.from("profiles").select("player_name").eq("id", userId).maybeSingle();
    if (error) return { status: "unavailable" };
    return data ? { status: "found", name: data.player_name } : { status: "missing" };
  } catch {
    return { status: "unavailable" };
  }
}

export type ClaimResult = { status: "claimed"; name: string } | { status: "taken" | "invalid" | "unavailable" };

/** Creates the profile with this name. If another tab already created it, the existing name wins. Never throws. */
export async function claimPlayerName(client: Client, userId: string, input: string): Promise<ClaimResult> {
  const name = normalizeAccountName(input);
  if (!isValidAccountName(name)) return { status: "invalid" };

  try {
    const { error } = await client.from("profiles").insert({ id: userId, player_name: name });
    if (!error) return { status: "claimed", name };
    if (error.code === CHECK_VIOLATION) return { status: "invalid" };
    if (error.code !== UNIQUE_VIOLATION) return { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }

  // Duplicate: either this account already has a profile, or the name belongs to someone else.
  const existing = await readProfileName(client, userId);
  if (existing.status === "found") return { status: "claimed", name: existing.name };
  return { status: existing.status === "missing" ? "taken" : "unavailable" };
}

export type ResolvedSession = {
  state: SessionState;
  /** False when the profile could not be read: the state is a guess, so ask again next time. */
  settled: boolean;
};

/** Session state of a signed-in user. Creates the profile the first time, with the name asked for at sign-up. */
export async function resolveSession(client: Client, user: Pick<User, "id" | "email" | "user_metadata">): Promise<ResolvedSession> {
  const { id } = user;
  const email = user.email ?? "";
  const requested = requestedName(user.user_metadata);
  const signedIn = (name: string): SessionState => ({ status: "authenticated", user: { id, name, email } });

  // Display only: the database decides which name signs the scores.
  const fallback = (): ResolvedSession => ({ state: requested ? signedIn(requested) : { status: "guest" }, settled: false });

  const profile = await readProfileName(client, id);
  if (profile.status === "found") return { state: signedIn(profile.name), settled: true };
  if (profile.status === "unavailable") return fallback();

  if (requested) {
    const claim = await claimPlayerName(client, id, requested);
    if (claim.status === "claimed") return { state: signedIn(claim.name), settled: true };
    if (claim.status === "unavailable") return fallback();
  }
  return { state: { status: "needs-name", id, email, takenName: requested }, settled: true };
}
