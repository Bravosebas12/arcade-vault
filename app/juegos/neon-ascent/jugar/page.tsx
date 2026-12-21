import { NeonAscentPlayer } from "@/features/arcade/neon-ascent/components/NeonAscentPlayer";
import { getGameById } from "@/features/games/lib/game-params";

export default function NeonAscentPlayerPage() {
  return <NeonAscentPlayer game={getGameById("neon-ascent")} />;
}
