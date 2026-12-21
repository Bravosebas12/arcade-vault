import type { SessionState } from "@/features/session/model/user";

export type AccountLink = {
  /** Button on the right of the bar; always goes to /acceso. */
  label: string;
  ariaLabel?: string;
  /** Keeps its place in the bar without being shown, until the session is known. */
  hidden: boolean;
  menuLabel: string;
};

export function accountLink(session: SessionState): AccountLink {
  switch (session.status) {
    case "authenticated":
      return { label: session.user.name, ariaLabel: `Cuenta de ${session.user.name}`, hidden: false, menuLabel: "Cuenta" };
    case "needs-name":
      return { label: "Elegir nombre", hidden: false, menuLabel: "Elegir nombre" };
    default:
      return { label: "Iniciar Sesión", hidden: session.status === "loading", menuLabel: "Iniciar Sesión" };
  }
}
