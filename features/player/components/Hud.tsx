import { formatRank, formatScore } from "@/shared/lib/format";

type Props = {
  name: string;
  score: number;
  /** null for games without lives: shows "—" (unless hideLives). */
  lives: number | null;
  /** Optional (SPEC 10): hides the "Vidas" stat altogether, for games that have no lives at all. */
  hideLives?: boolean;
  level: number;
  paused: boolean;
  onTogglePause: () => void;
  onEnd: () => void;
  onExit: () => void;
  /**
   * Optional (SPEC 10): name of the current skin ("CLASSIC"). With onCycleSkin, shows the
   * "COLORES: <SKIN>" button ("COLORES" on screens ≤ 620px).
   */
  skinLabel?: string;
  /** Optional: switches to the next skin without pausing or restarting. */
  onCycleSkin?: () => void;
  /** Optional: shows "REGRESAR AL ARCADE VAULT" ("ARCADE VAULT" on screens ≤ 620px) after a back arrow. */
  onHome?: () => void;
};

// Long and short labels are both rendered; globals.css (".hud-label-*", SPEC 10 block) shows the
// short one on screens ≤ 620px. The aria-label keeps the full name.
// The back arrow is an SVG triangle like the gamepad's (Press Start 2P has no ◂ glyph).
const BackArrow = () => (
  <svg className="hud-back-arrow" viewBox="5 4 12 16" aria-hidden="true" focusable="false">
    <path d="M5 12 L17 4 V20 Z" fill="currentColor" />
  </svg>
);

export function Hud({ name, score, lives, hideLives = false, level, paused, onTogglePause, onEnd, onExit, skinLabel, onCycleSkin, onHome }: Props) {
  return (
    <div className="player-hud">
      <div className="hud-stats" style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
        <div className="hud-stat"><div className="l">Jugador</div><div className="v" style={{ color: "var(--ink)" }}>{name}</div></div>
        <div className="hud-stat"><div className="l">Puntuación</div><div className="v">{formatScore(score)}</div></div>
        {!hideLives && <div className="hud-stat lives"><div className="l">Vidas</div><div className="v">{"♥ ".repeat(lives ?? 0).trim() || "—"}</div></div>}
        <div className="hud-stat level"><div className="l">Nivel</div><div className="v">{formatRank(level)}</div></div>
      </div>
      <div className="hud-actions">
        <button className="btn yellow" onClick={onTogglePause}>{paused ? "REANUDAR" : "PAUSA"}</button>
        {onCycleSkin && skinLabel !== undefined && (
          <button className="btn cyan" onClick={onCycleSkin} aria-label={`COLORES: ${skinLabel}`}>
            <span className="hud-label-long">COLORES: {skinLabel}</span>
            <span className="hud-label-short">COLORES</span>
          </button>
        )}
        {onHome && (
          <button className="btn ghost" onClick={onHome} aria-label="REGRESAR AL ARCADE VAULT">
            <BackArrow />
            <span className="hud-label-long">REGRESAR AL ARCADE VAULT</span>
            <span className="hud-label-short">ARCADE VAULT</span>
          </button>
        )}
        <button className="btn magenta" onClick={onEnd}>FIN</button>
        <button className="btn ghost" onClick={onExit}>SALIR</button>
      </div>
    </div>
  );
}
