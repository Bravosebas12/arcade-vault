"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { FormError } from "@/features/auth/components/AuthField";
import { NewPasswordForm } from "@/features/auth/components/NewPasswordForm";
import { parseEmailLinkType, verifyEmailLink } from "@/features/auth/lib/auth-client";
import { AUTH_MESSAGES } from "@/features/auth/lib/auth-errors";
import { useAuthSubmit } from "@/features/auth/lib/use-auth-submit";
import { useRemountOnHide } from "@/features/auth/lib/use-remount-on-hide";
import { useSession } from "@/features/session/SessionProvider";

/** /auth/confirm: destination of the confirmation and recovery emails. */
export function ConfirmScreen() {
  return <ConfirmScreenContent key={useRemountOnHide()} />;
}

function ConfirmScreenContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useSession();
  // Kept in state because the token leaves the URL once it is spent.
  const [link] = useState(() => ({ token: params.get("token_hash"), type: parseEmailLinkType(params.get("type")) }));
  const [step, setStep] = useState<"confirm" | "new-password">("confirm");
  const { pending, error, run } = useAuthSubmit();

  const enter = async () => {
    const state = await refresh();
    router.push(state.status === "authenticated" ? "/biblioteca" : "/acceso");
  };

  const { token, type } = link;
  if (step === "new-password") return <AuthCard><NewPasswordForm onDone={enter} /></AuthCard>;

  const recovery = type === "recovery";
  if (!token || !type || error?.message === AUTH_MESSAGES.link) {
    return (
      <AuthCard>
        <h3 className="auth-title">ENLACE NO VÁLIDO</h3>
        <div className="auth-error" role="alert">{AUTH_MESSAGES.link}</div>
        <Link className="btn" style={{ width: "100%", textAlign: "center", marginTop: 8 }} href={recovery ? "/acceso?modo=recuperar" : "/acceso"}>
          {recovery ? "PEDIR OTRO ENLACE" : "IR A INICIAR SESIÓN"}
        </Link>
      </AuthCard>
    );
  }

  // Only on click: some mail filters open every link, and would spend the token before the player.
  const verify = () =>
    void run(async () => {
      const result = await verifyEmailLink(token, type);
      if (result.status === "error") return result;
      window.history.replaceState(null, "", "/auth/confirm");
      if (type === "recovery") {
        setStep("new-password");
        return null;
      }
      await enter();
      return "leaving";
    });

  return (
    <AuthCard>
      <h3 className="auth-title">{recovery ? "RECUPERAR CONTRASEÑA" : "CONFIRMA TU CUENTA"}</h3>
      <p className="auth-text">{recovery ? "Pulsa para elegir una contraseña nueva." : "Un último paso y podrás empezar a jugar."}</p>
      <FormError error={error} />
      <button className="btn lg" type="button" disabled={pending} style={{ width: "100%" }} onClick={verify}>{pending ? "CONECTANDO…" : "CONTINUAR"}</button>
    </AuthCard>
  );
}
