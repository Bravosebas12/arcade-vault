"use client";

import { useSyncExternalStore } from "react";
import { ArcadePlayer, type ArcadePadConfig } from "@/features/arcade/components/ArcadePlayer";
import { unlockAscentAudio } from "@/features/arcade/neon-ascent/components/ascent-audio";
import { NeonAscentCanvas } from "@/features/arcade/neon-ascent/components/NeonAscentCanvas";
import { AscentSkinContext } from "@/features/arcade/neon-ascent/components/skin-context";
import { H, W } from "@/features/arcade/neon-ascent/engine/constants";
import { isAscentSkinId, nextAscentSkin, type AscentSkinId } from "@/features/arcade/neon-ascent/engine/skins";
import type { Game } from "@/features/games/model/game";

/** Vertical shaft: 420×640. */
const ARENA = { width: W, height: H };

const SKIN_LABEL: Record<AscentSkinId, string> = { classic: "CLASSIC", neon: "NEON", retro: "RETRO" };

/** One action (jump): ↓ has no function; START and SELECT are PAUSA and COLORES. */
const PAD: ArcadePadConfig = {
  disabled: ["down"],
  labels: {
    up: "Saltar",
    a: "Saltar",
    b: "Saltar",
    left: "Saltar a la izquierda",
    right: "Saltar a la derecha",
    start: "Pausa",
    select: "Cambiar colores",
  },
  brand: "NEON ASCENT",
  legend: "ESPACIO / ↑ / W SALTAR · ← → HACIA LA OTRA PARED · P PAUSA",
  // iOS only starts WebAudio inside a gesture: a player who only uses the pad still gets sound.
  onGesture: unlockAscentAudio,
};

// The skin lives in the URL (?skin=classic|neon|retro) until the platform skin system exists. It
// is read only after mounting (the server snapshot is "classic", so hydration always matches) and
// on every render, so showing the route again (Cache Components keeps it mounted) re-reads the
// URL. COLORES / SELECT write it with history.replaceState, which fires no event, so they notify
// the subscribers themselves.
const listeners = new Set<() => void>();
function subscribeSkin(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}
function getSkinFromUrl(): AscentSkinId {
  const value = new URLSearchParams(window.location.search).get("skin");
  return isAscentSkinId(value) ? value : "classic";
}
const getServerSkin = (): AscentSkinId => "classic";

function writeSkinToUrl(skin: AscentSkinId) {
  const url = new URL(window.location.href);
  url.searchParams.set("skin", skin);
  window.history.replaceState(window.history.state, "", url);
  for (const listener of listeners) listener();
}

export function NeonAscentPlayer({ game }: { game: Game }) {
  const skin = useSyncExternalStore(subscribeSkin, getSkinFromUrl, getServerSkin);

  return (
    <AscentSkinContext value={skin}>
      <ArcadePlayer
        game={game}
        Canvas={NeonAscentCanvas}
        arena={ARENA}
        compact
        home
        hideLives
        pad={PAD}
        skin={{ label: SKIN_LABEL[skin], theme: skin, onCycle: () => writeSkinToUrl(nextAscentSkin(getSkinFromUrl())) }}
      />
    </AscentSkinContext>
  );
}
