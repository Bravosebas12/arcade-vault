"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthField, FormError } from "@/features/auth/components/AuthField";
import { resendConfirmation, signInPlayer, signUpPlayer } from "@/features/auth/lib/auth-client";
import { authModeHref, EMAIL_MAX } from "@/features/auth/lib/auth-form";
import { useAuthSubmit } from "@/features/auth/lib/use-auth-submit";
import type { AuthError, AuthMode } from "@/features/auth/model/auth";
import { PLAYER_NAME_MAX } from "@/features/leaderboard/lib/score-input";

type Props = {
  mode: Exclude<AuthMode, "recuperar">;
  /** Changes ?modo= without adding history. */
  onMode: (mode: AuthMode) => void;
  /** A session was just opened. Returns an error to show, null, or "leaving" while it navigates. */
  onSignedIn: () => Promise<AuthError | null | "leaving">;
  onCheckEmail: (email: string) => void;
};

/** INICIAR SESIÓN and CREAR CUENTA. What was typed is kept when switching tabs. */
export function AuthForm({ mode, onMode, onSignedIn, onCheckEmail }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { pending, error, setError, run } = useAuthSubmit();
  const signUp = mode === "registro";

  const changeMode = (next: AuthMode) => {
    setError(null);
    onMode(next);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const result = await (signUp ? signUpPlayer({ name, email, password }) : signInPlayer({ email, password }));
      if (result.status === "error") return result;
      if (result.status === "ok") return onSignedIn();
      onCheckEmail(email.trim());
      return null;
    });
  };

  const resend = () =>
    void run(async () => {
      const result = await resendConfirmation(email);
      if (result.status === "error") return result;
      onCheckEmail(email.trim());
      return null;
    });

  return (
    <>
      <div className="auth-tabs">
        <button type="button" className={signUp ? "" : "on"} aria-pressed={!signUp} disabled={pending} onClick={() => changeMode("login")}>INICIAR SESIÓN</button>
        <button type="button" className={signUp ? "on" : ""} aria-pressed={signUp} disabled={pending} onClick={() => changeMode("registro")}>CREAR CUENTA</button>
      </div>

      <form onSubmit={submit} noValidate>
        {signUp && (
          <AuthField field="name" label="Nombre de jugador" value={name} onValueChange={(value) => setName(value.toUpperCase())} error={error} maxLength={PLAYER_NAME_MAX} autoComplete="nickname" placeholder="PX_KAI" />
        )}
        <AuthField field="email" label="Correo electrónico" type="email" value={email} onValueChange={setEmail} error={error} maxLength={EMAIL_MAX} autoComplete="email" placeholder="jugador@vault.gg" />
        <AuthField field="password" label="Contraseña" type="password" value={password} onValueChange={setPassword} error={error} autoComplete={signUp ? "new-password" : "current-password"} placeholder="••••••••" />

        <FormError error={error} />
        {error?.canResend && (
          <button className="btn ghost" type="button" disabled={pending} style={{ width: "100%", marginBottom: 10 }} onClick={resend}>REENVIAR CORREO</button>
        )}

        <button className="btn lg" type="submit" disabled={pending} style={{ width: "100%", marginTop: 8 }}>
          {pending ? "CONECTANDO…" : signUp ? "CREAR Y JUGAR" : "ENTRAR AL VAULT"}
        </button>
      </form>

      {!signUp && <Link className="auth-link" href={authModeHref("recuperar")}>¿OLVIDASTE TU CONTRASEÑA?</Link>}

      <Link className="btn ghost" style={{ width: "100%", marginTop: 10, textAlign: "center" }} href="/biblioteca">JUGAR COMO INVITADO</Link>

      <div style={{ marginTop: 18, textAlign: "center", fontSize: 11, color: "var(--ink-faint)", letterSpacing: "0.1em" }}>
        AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
      </div>
    </>
  );
}
