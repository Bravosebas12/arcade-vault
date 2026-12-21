"use client";

import { createContext } from "react";
import type { CrossSkinId } from "@/features/arcade/circuit-cross/engine/skins";

/**
 * Skin chosen by CircuitCrossPlayer. ArcadePlayer renders the canvas from a component prop with the
 * shared ArcadeCanvasProps, so the skin reaches the canvas through this context: changing skin never
 * remounts (restarts) the game.
 */
export const CrossSkinContext = createContext<CrossSkinId>("classic");
