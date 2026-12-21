"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/features/session/SessionProvider";
import { MobileMenu } from "@/shared/components/MobileMenu";
import { accountLink } from "@/shared/lib/account-link";
import { isImmersivePath } from "@/shared/lib/immersive-paths";

// Biblioteca stays active on the game detail and player routes, as in the prototype.
const isLibrary = (path: string) => path === "/biblioteca" || path.startsWith("/juegos");

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useSession();
  const account = accountLink(session);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const home = pathname === "/";
  const library = isLibrary(pathname);
  const hall = pathname === "/salon";
  const about = pathname === "/acerca";

  // Immersive game screens (SPEC 10) render no navigation bar at all (nor its mobile menu), not a
  // hidden one: they leave through their own HUD buttons. The hooks above run on every render.
  if (isImmersivePath(pathname)) return null;

  return (
    <>
      <nav className="av-nav">
        <Link href="/" className="logo" onClick={close}>
          <div className="logo-mark"></div>
          <div className="logo-text neon-cyan">ARCADE <span className="neon-magenta">VAULT</span></div>
        </Link>
        <div className="links">
          <Link href="/" className={home ? "active" : ""}>Inicio</Link>
          <Link href="/biblioteca" className={library ? "active" : ""}>Biblioteca</Link>
          <Link href="/salon" className={hall ? "active" : ""}>Salón de la Fama</Link>
          <Link href="/acerca" className={about ? "active" : ""}>Acerca de</Link>
        </div>
        <div className="spacer"></div>
        <div className="coin-counter">
          <span className="coin"></span>
          <span>CRÉDITOS · 03</span>
        </div>
        <button
          className={"btn auth-btn" + (session.status === "authenticated" ? " ghost" : "")}
          style={account.hidden ? { visibility: "hidden" } : undefined}
          aria-label={account.ariaLabel}
          onClick={() => router.push("/acceso")}
        >
          {account.label}
        </button>
        <button className="btn ghost hamburger" onClick={() => setOpen(true)} aria-label="Menú">≡</button>
      </nav>

      <MobileMenu
        open={open}
        onClose={close}
        links={[
          { href: "/", label: "Inicio", active: home },
          { href: "/biblioteca", label: "Biblioteca", active: library },
          { href: "/salon", label: "Salón de la Fama", active: hall },
          { href: "/acerca", label: "Acerca de", active: about },
          { href: "/acceso", label: account.menuLabel, active: pathname === "/acceso" },
        ]}
      />
    </>
  );
}
