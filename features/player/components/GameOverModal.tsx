import { formatScore } from "@/shared/lib/format";

type Props = {
  score: number;
  name: string;
  /** The name is the account's: shown as text, it cannot be edited (SPEC 17). */
  nameLocked?: boolean;
  /** The last save was rejected because the name belongs to an account. */
  nameTaken?: boolean;
  saved: boolean;
  onNameChange: (name: string) => void;
  onSave: () => void;
  onRestart: () => void;
  onBackToVault: () => void;
};

export function GameOverModal({ score, name, nameLocked = false, nameTaken = false, saved, onNameChange, onSave, onRestart, onBackToVault }: Props) {
  return (
    <div className="modal-bd">
      <div className="modal">
        <h2>FIN DEL JUEGO</h2>
        <div className="final-label">PUNTUACIÓN FINAL</div>
        <div className="final">{formatScore(score)}</div>
        {!saved ? (
          <>
            <div className="input-row">
              {nameLocked ? (
                <div className="locked-name">{name}</div>
              ) : (
                <input value={name} onChange={(e) => onNameChange(e.target.value)} placeholder="TUS INICIALES" aria-label="Nombre" aria-invalid={nameTaken || undefined} aria-describedby={nameTaken ? "name-taken" : undefined} />
              )}
              <button className="btn yellow" onClick={onSave}>GUARDAR PUNTUACIÓN</button>
            </div>
            {nameTaken && <div id="name-taken" className="auth-error" role="alert">ESE NOMBRE ES DE UNA CUENTA. ELIGE OTRO O INICIA SESIÓN</div>}
          </>
        ) : (
          <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
        )}
        <div className="actions">
          <button className="btn" onClick={onRestart}>JUGAR DE NUEVO</button>
          <button className="btn magenta" onClick={onBackToVault}>VOLVER AL VAULT</button>
        </div>
      </div>
    </div>
  );
}
