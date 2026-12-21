"use client";

import { usePathname } from "next/navigation";
import { isImmersivePath } from "@/shared/lib/immersive-paths";

/** Site footer. Like Nav, it renders nothing on immersive game screens (IMMERSIVE_PATHS), so the page never scrolls under the gamepad. */
export function Footer() {
  const pathname = usePathname();
  if (isImmersivePath(pathname)) return null;
  return (
    <footer style={{ borderTop: "1px solid var(--line)", padding: "20px 32px", textAlign: "center", color: "var(--ink-faint)", fontFamily: "var(--mono)", fontSize: 11, letterSpacing: "0.16em" }}>
      © 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v2.6.0
    </footer>
  );
}
