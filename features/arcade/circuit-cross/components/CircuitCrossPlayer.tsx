"use client";

import { useSyncExternalStore } from "react";
import { ArcadePlayer, type ArcadePadConfig } from "@/features/arcade/components/ArcadePlayer";
import { CircuitCrossCanvas } from "@/features/arcade/circuit-cross/components/CircuitCrossCanvas";
import { unlockCrossAudio } from "@/features/arcade/circuit-cross/components/cross-audio";
import { CrossSkinContext } from "@/features/arcade/circuit-cross/components/skin-context";
import { H, W } from "@/features/arcade/circuit-cross/engine/constants";
import { isCrossSkinId, nextCrossSkin, type CrossSkinId } from "@/features/arcade/circuit-cross/engine/skins";
import type { Game } from "@/features/games/model/game";

/** Vertical board: 420×560. */
const ARENA = { width: W, height: H };

const SKIN_LABEL: Record<CrossSkinId, string> = { classic: "CLASSIC", neon: "NEON", retro: "RETRO" };

/** The d-pad hops in its 4 directions; A and B hop up; START and SELECT are PAUSA and COLORES. */
const PAD: ArcadePadConfig = {
  labels: {
    up: "Arriba",
    down: "Abajo",
    left: "Izquierda",
    right: "Derecha",
    a: "Avanzar",
    b: "Avanzar",
    start: "Pausa",
    select: "Cambiar colores",
  },
  brand: "CIRCUIT CROSS",
  legend: "FLECHAS / WASD MOVER · ESPACIO AVANZAR · P PAUSA",
  // iOS only starts WebAudio inside a gesture: a player who only uses the pad still gets sound.
  onGesture: unlockCrossAudio,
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
function getSkinFromUrl(): CrossSkinId {
  const value = new URLSearchParams(window.location.search).get("skin");
  return isCrossSkinId(value) ? value : "classic";
}
const getServerSkin = (): CrossSkinId => "classic";

function writeSkinToUrl(skin: CrossSkinId) {
  const url = new URL(window.location.href);
  url.searchParams.set("skin", skin);
  window.history.replaceState(window.history.state, "", url);
  for (const listener of listeners) listener();
}

export function CircuitCrossPlayer({ game }: { game: Game }) {
  const skin = useSyncExternalStore(subscribeSkin, getSkinFromUrl, getServerSkin);

  return (
    <CrossSkinContext value={skin}>
      <ArcadePlayer
        game={game}
        Canvas={CircuitCrossCanvas}
        arena={ARENA}
        compact
        home
        pad={PAD}
        skin={{ label: SKIN_LABEL[skin], theme: skin, onCycle: () => writeSkinToUrl(nextCrossSkin(getSkinFromUrl())) }}
      />
    </CrossSkinContext>
  );
}
