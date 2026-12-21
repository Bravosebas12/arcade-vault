"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AccountPanel } from "@/features/auth/components/AccountPanel";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { AuthForm } from "@/features/auth/components/AuthForm";
import { CheckEmail, type SentEmail } from "@/features/auth/components/CheckEmail";
import { ChooseName } from "@/features/auth/components/ChooseName";
import { RecoverForm } from "@/features/auth/components/RecoverForm";
import { AUTH_MESSAGES, authError } from "@/features/auth/lib/auth-errors";
import { authModeHref, parseAuthMode } from "@/features/auth/lib/auth-form";
import { useRemountOnHide } from "@/features/auth/lib/use-remount-on-hide";
import type { AuthError, AuthMode } from "@/features/auth/model/auth";
import type { ClaimResult } from "@/features/session/lib/profile";
import { useSession } from "@/features/session/SessionProvider";

/** /acceso: login, sign-up, password recovery, "ELIGE TU NOMBRE" and the account, by URL and session. */
export function AuthScreen() {
  return <AuthScreenContent key={useRemountOnHide()} />;
}

function AuthScreenContent() {
  const router = useRouter();
  const params = useSearchParams();
  const mode = parseAuthMode(params.get("modo"));
  const { session, refresh, claimName, signOut } = useSession();
  const [sent, setSent] = useState<SentEmail | null>(null);
  // Entering the app from the form or from "ELIGE TU NOMBRE": that one stays on screen until the
  // library opens, instead of flashing the account panel when the session becomes "authenticated".
  const [entering, setEntering] = useState<"form" | "name" | null>(null);

  // The URL is the only source of truth for the mode; Next syncs replaceState with useSearchParams.
  const changeMode = (next: AuthMode) => window.history.replaceState(null, "", authModeHref(next));

  const onSignedIn = async (): Promise<AuthError | null | "leaving"> => {
    setEntering("form");
    const state = await refresh();
    if (state.status === "authenticated") {
      router.push("/biblioteca");
      return "leaving";
    }
    setEntering(null);
    // Without a name, "ELIGE TU NOMBRE" replaces the form.
    return state.status === "needs-name" ? null : authError(AUTH_MESSAGES.connection);
  };

  const onClaim = async (name: string): Promise<ClaimResult> => {
    setEntering("name");
    const result = await claimName(name);
    if (result.status === "claimed") router.push("/biblioteca");
    else setEntering(null);
    return result;
  };

  if (entering === "name" || (entering === null && session.status === "needs-name")) {
    const takenName = session.status === "needs-name" ? session.takenName : null;
    return <AuthCard><ChooseName takenName={takenName} onClaim={onClaim} onSignOut={signOut} /></AuthCard>;
  }
  if (entering === null && session.status === "loading") return <AuthCard />;
  if (entering === null && session.status === "authenticated") return <AuthCard><AccountPanel user={session.user} onSignOut={signOut} /></AuthCard>;

  if (sent) {
    const back = () => {
      setSent(null);
      changeMode("login");
    };
    return <AuthCard><CheckEmail sent={sent} onBack={back} /></AuthCard>;
  }
  if (mode === "recuperar") return <AuthCard><RecoverForm onCheckEmail={(email) => setSent({ kind: "recover", email })} /></AuthCard>;
  return (
    <AuthCard>
      <AuthForm
        mode={mode}
        onMode={changeMode}
        onSignedIn={onSignedIn}
        onCheckEmail={(email) => setSent({ kind: "confirm", email })}
      />
    </AuthCard>
  );
}
