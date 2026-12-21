import { CircuitCrossPlayer } from "@/features/arcade/circuit-cross/components/CircuitCrossPlayer";
import { getGameById } from "@/features/games/lib/game-params";

export default function CircuitCrossPlayerPage() {
  return <CircuitCrossPlayer game={getGameById("circuit-cross")} />;
}
