"use client";

import Link from "next/link";
import { FormError } from "@/features/auth/components/AuthField";
import { AUTH_MESSAGES, authError } from "@/features/auth/lib/auth-errors";
import { useAuthSubmit } from "@/features/auth/lib/use-auth-submit";
import type { SessionUser } from "@/features/session/model/user";

export function AccountPanel({ user, onSignOut }: { user: SessionUser; onSignOut: () => Promise<boolean> }) {
  const { pending, error, run } = useAuthSubmit();
  const signOut = () => void run(async () => ((await onSignOut()) ? null : authError(AUTH_MESSAGES.connection)));

  return (
    <div>
      <h3 className="auth-title">TU CUENTA</h3>
      <dl className="auth-account">
        <dt>Jugador</dt>
        <dd className="pixel neon-yellow">{user.name}</dd>
        <dt>Correo electrónico</dt>
        <dd>{user.email}</dd>
      </dl>
      <FormError error={error} />
      <Link className="btn lg" style={{ width: "100%", textAlign: "center" }} href="/biblioteca">IR A LA BIBLIOTECA</Link>
      <button className="btn ghost" type="button" disabled={pending} style={{ width: "100%", marginTop: 10 }} onClick={signOut}>{pending ? "CONECTANDO…" : "CERRAR SESIÓN"}</button>
    </div>
  );
}
