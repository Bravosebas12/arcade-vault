"use client";

import { useEffect, useState } from "react";
import { FormError } from "@/features/auth/components/AuthField";
import { requestPasswordReset, resendConfirmation } from "@/features/auth/lib/auth-client";
import { useAuthSubmit } from "@/features/auth/lib/use-auth-submit";

/** Supabase sends at most one email per address and minute. */
const RESEND_WAIT_S = 60;

export type SentEmail = { kind: "confirm" | "recover"; email: string };

/** "REVISA TU CORREO". The text is the same whether or not the email has an account. */
export function CheckEmail({ sent, onBack }: { sent: SentEmail; onBack: () => void }) {
  const [wait, setWait] = useState(RESEND_WAIT_S);
  const { pending, error, run } = useAuthSubmit();
  const waiting = wait > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setWait((s) => s - 1), 1000);
    return () => window.clearInterval(timer);
  }, [waiting]);

  const resend = () =>
    void run(async () => {
      const result = await (sent.kind === "confirm" ? resendConfirmation(sent.email) : requestPasswordReset(sent.email));
      if (result.status === "error") return result;
      setWait(RESEND_WAIT_S);
      return null;
    });

  return (
    <div>
      <div role="status">
        <h3 className="auth-title">REVISA TU CORREO</h3>
        {sent.kind === "confirm" ? (
          <>
            <p className="auth-text">Abre el enlace que enviamos a <strong>{sent.email}</strong> para activar tu cuenta.</p>
            <p className="auth-text">SI YA TIENES CUENTA, INICIA SESIÓN O RECUPERA TU CONTRASEÑA.</p>
          </>
        ) : (
          <p className="auth-text">SI ESE CORREO TIENE CUENTA, RECIBIRÁS UN ENLACE para elegir una contraseña nueva: <strong>{sent.email}</strong></p>
        )}
        <p className="auth-text">Si no llega en unos minutos, mira en la carpeta de spam.</p>
      </div>
      <FormError error={error} />
      <button className="btn" type="button" disabled={waiting || pending} style={{ width: "100%" }} onClick={resend}>
        {pending ? "CONECTANDO…" : waiting ? `REENVIAR EN ${wait} S` : "REENVIAR"}
      </button>
      <button className="btn ghost" type="button" style={{ width: "100%", marginTop: 10 }} onClick={onBack}>VOLVER A INICIAR SESIÓN</button>
    </div>
  );
}
