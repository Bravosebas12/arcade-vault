/** Frame shared by every state of /acceso and /auth/confirm. Without children it is the loading state. */
export function AuthCard({ children }: { children?: React.ReactNode }) {
  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div className="mono" style={{ fontSize: 11, color: "var(--ink-faint)", letterSpacing: "0.16em", marginTop: 6 }}>ACCESO AL SISTEMA · v2.6</div>
        </div>
        {children ?? <div className="auth-loading" aria-busy="true"></div>}
      </div>
    </div>
  );
}
