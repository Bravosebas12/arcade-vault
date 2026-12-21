"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthField, FormError } from "@/features/auth/components/AuthField";
import { requestPasswordReset } from "@/features/auth/lib/auth-client";
import { EMAIL_MAX } from "@/features/auth/lib/auth-form";
import { useAuthSubmit } from "@/features/auth/lib/use-auth-submit";

export function RecoverForm({ onCheckEmail }: { onCheckEmail: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const { pending, error, run } = useAuthSubmit();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const result = await requestPasswordReset(email);
      if (result.status === "error") return result;
      onCheckEmail(email.trim());
      return null;
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <h3 className="auth-title">RECUPERAR CONTRASEÑA</h3>
      <p className="auth-text">Te enviaremos un enlace para elegir una nueva.</p>
      <AuthField field="email" label="Correo electrónico" type="email" value={email} onValueChange={setEmail} error={error} maxLength={EMAIL_MAX} autoComplete="email" placeholder="jugador@vault.gg" />
      <FormError error={error} />
      <button className="btn lg" type="submit" disabled={pending} style={{ width: "100%", marginTop: 8 }}>{pending ? "CONECTANDO…" : "ENVIAR ENLACE"}</button>
      <Link className="auth-link" href="/acceso">VOLVER A INICIAR SESIÓN</Link>
    </form>
  );
}
