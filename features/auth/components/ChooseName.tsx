"use client";

import { useState } from "react";
import { AuthField, FormError } from "@/features/auth/components/AuthField";
import { AUTH_MESSAGES, authError } from "@/features/auth/lib/auth-errors";
import { validateName } from "@/features/auth/lib/auth-form";
import { useAuthSubmit } from "@/features/auth/lib/use-auth-submit";
import { PLAYER_NAME_MAX } from "@/features/leaderboard/lib/score-input";
import type { ClaimResult } from "@/features/session/lib/profile";

type Props = {
  /** Name asked for at sign-up, which someone else got first; null if the account never asked for one. */
  takenName: string | null;
  /** Creates the name and, if it worked, opens the library. */
  onClaim: (name: string) => Promise<ClaimResult>;
  onSignOut: () => Promise<boolean>;
};

/** Accounts without a player name: someone else took the requested one before the email was confirmed. */
export function ChooseName({ takenName, onClaim, onSignOut }: Props) {
  const [name, setName] = useState("");
  const { pending, error, run } = useAuthSubmit();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const invalid = validateName(name);
      if (invalid) return invalid;
      const result = await onClaim(name);
      if (result.status === "claimed") return "leaving";
      if (result.status === "taken") return authError(AUTH_MESSAGES.nameTaken, "name");
      if (result.status === "invalid") return authError(AUTH_MESSAGES.nameInvalid, "name");
      return authError(AUTH_MESSAGES.connection);
    });
  };

  const signOut = () => void run(async () => ((await onSignOut()) ? null : authError(AUTH_MESSAGES.connection)));

  return (
    <form onSubmit={submit} noValidate>
      <h3 className="auth-title">ELIGE TU NOMBRE</h3>
      {takenName && <p className="auth-text"><strong>{takenName}</strong> ya está ocupado. Elige otro.</p>}
      <p className="auth-text">Firmará tus puntuaciones en el Salón de la Fama. Es único y no se puede cambiar.</p>
      <AuthField field="name" label="Nombre de jugador" value={name} onValueChange={(value) => setName(value.toUpperCase())} error={error} maxLength={PLAYER_NAME_MAX} autoComplete="nickname" placeholder="PX_KAI" />
      <FormError error={error} />
      <button className="btn lg" type="submit" disabled={pending} style={{ width: "100%", marginTop: 8 }}>{pending ? "CONECTANDO…" : "EMPEZAR A JUGAR"}</button>
      <button className="btn ghost" type="button" disabled={pending} style={{ width: "100%", marginTop: 10 }} onClick={signOut}>CERRAR SESIÓN</button>
    </form>
  );
}
