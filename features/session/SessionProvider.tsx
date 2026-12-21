"use client";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { claimPlayerName, resolveSession, type ClaimResult } from "@/features/session/lib/profile";
import type { SessionState, SessionUser } from "@/features/session/model/user";
import { removeKey } from "@/shared/lib/safe-storage";
import type { Database } from "@/shared/lib/supabase/database.types";

type SessionContextValue = {
  session: SessionState;
  /** The signed-in player, or null (also while loading or without a name yet). */
  user: SessionUser | null;
  /** Reads the session again and waits for its state; use it right after signing in. */
  refresh: () => Promise<SessionState>;
  /** Creates the player name of an account that has none. */
  claimName: (name: string) => Promise<ClaimResult>;
  /** Closes the session of this browser only. False if it could not. */
  signOut: () => Promise<boolean>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

const LOADING: SessionState = { status: "loading" };
const GUEST: SessionState = { status: "guest" };

/** Simulated session of the MVP (SPEC 01), replaced by Supabase Auth in SPEC 17. */
const LEGACY_USER_KEY = "av_user";

type Client = SupabaseClient<Database>;

// supabase-js is loaded after mount so it stays out of every page's initial JS.
let clientPromise: Promise<Client | null> | undefined;
function loadClient(): Promise<Client | null> {
  clientPromise ??= import("@/shared/lib/supabase/client").then(
    ({ createClient }) => createClient(),
    () => {
      clientPromise = undefined; // The chunk failed to load: let the next call try again.
      return null;
    },
  );
  return clientPromise;
}

/** Without a Supabase session cookie the visitor is a guest: no need to wait for the client. */
const hasSessionCookie = () => /(?:^|;\s*)sb-[^=;]*-auth-token/.test(document.cookie);

/** Profile lookup of one user, shared by every caller until the user changes. */
type Lookup = { userId: string; settled: boolean; promise: Promise<SessionState> };

/** Supabase Auth is the single source of truth. SSR and hydration always start as "loading". */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionState>(LOADING);
  const lookup = useRef<Lookup | null>(null);

  const sync = useCallback((client: Client, authUser: User | null): Promise<SessionState> => {
    if (!authUser) {
      lookup.current = null;
      setSession(GUEST);
      return Promise.resolve(GUEST);
    }
    // Token refreshes and focus changes also notify: the profile is only read once per user.
    const current = lookup.current;
    if (current?.userId === authUser.id && current.settled) return current.promise;

    const next: Lookup = {
      userId: authUser.id,
      settled: true,
      promise: resolveSession(client, authUser).then(({ state, settled }) => {
        if (lookup.current === next) {
          next.settled = settled;
          setSession(state);
        }
        return state;
      }),
    };
    lookup.current = next;
    return next.promise;
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    const start = async () => {
      await Promise.resolve();
      if (!active) return;
      removeKey(LEGACY_USER_KEY);
      if (!hasSessionCookie()) setSession(GUEST);

      const client = await loadClient();
      if (!active) return;
      if (!client) {
        setSession(GUEST);
        return;
      }
      const { data } = client.auth.onAuthStateChange((_event, authSession) => {
        // Never await Supabase calls inside this callback (auth-js can deadlock): leave it first.
        setTimeout(() => {
          if (active) void sync(client, authSession?.user ?? null);
        }, 0);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    };

    void start();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [sync]);

  const refresh = useCallback(async (): Promise<SessionState> => {
    const client = await loadClient();
    if (!client) return GUEST;
    const { data } = await client.auth.getSession();
    return sync(client, data.session?.user ?? null);
  }, [sync]);

  const claimName = useCallback(
    async (name: string): Promise<ClaimResult> => {
      const client = await loadClient();
      if (!client || session.status !== "needs-name") return { status: "unavailable" };
      const { id, email } = session;
      const result = await claimPlayerName(client, id, name);
      if (result.status === "claimed" && lookup.current?.userId === id) {
        const state: SessionState = { status: "authenticated", user: { id, email, name: result.name } };
        lookup.current = { userId: id, settled: true, promise: Promise.resolve(state) };
        setSession(state);
      }
      return result;
    },
    [session],
  );

  const signOut = useCallback(async (): Promise<boolean> => {
    const client = await loadClient();
    if (!client) return false;
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) return false;
    } catch {
      return false;
    }
    await sync(client, null);
    return true;
  }, [sync]);

  const value = useMemo(
    () => ({ session, user: session.status === "authenticated" ? session.user : null, refresh, claimName, signOut }),
    [session, refresh, claimName, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
