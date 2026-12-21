"use client";

import { useState } from "react";
import { AuthField, FormError } from "@/features/auth/components/AuthField";
import { changePassword } from "@/features/auth/lib/auth-client";
import { useAuthSubmit } from "@/features/auth/lib/use-auth-submit";

export function NewPasswordForm({ onDone }: { onDone: () => Promise<void> }) {
  const [password, setPassword] = useState("");
  const { pending, error, run } = useAuthSubmit();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const result = await changePassword(password);
      if (result.status === "error") return result;
      await onDone();
      return "leaving";
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <h3 className="auth-title">NUEVA CONTRASEÑA</h3>
      <p className="auth-text">Al guardarla se cerrará la sesión en tus otros dispositivos.</p>
      <AuthField field="password" label="Contraseña nueva" type="password" value={password} onValueChange={setPassword} error={error} autoComplete="new-password" placeholder="••••••••" autoFocus />
      <FormError error={error} />
      <button className="btn lg" type="submit" disabled={pending} style={{ width: "100%", marginTop: 8 }}>{pending ? "CONECTANDO…" : "GUARDAR Y ENTRAR"}</button>
    </form>
  );
}
