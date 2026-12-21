"use client";

import { createContext } from "react";
import type { AscentSkinId } from "@/features/arcade/neon-ascent/engine/skins";

/**
 * Skin chosen by NeonAscentPlayer. ArcadePlayer renders the canvas from a component prop with the
 * shared ArcadeCanvasProps, so the skin reaches the canvas through this context: the canvas
 * component stays the same and changing skin never remounts (restarts) the game.
 */
export const AscentSkinContext = createContext<AscentSkinId>("classic");
