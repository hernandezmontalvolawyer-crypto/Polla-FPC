import Link from "next/link";

// Rutas publicas: no requieren sesion.
export default function LayoutPublico({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="app-chrome">
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">FPC</span>
            <span>
              <span className="brand-name">POLLA FPC</span>
              <span className="brand-subtitle">Liga BetPlay Dimayor II 2026</span>
            </span>
          </Link>
          <nav className="nav-links" aria-label="Navegacion publica">
            <Link href="/tabla-posiciones">Tabla</Link>
            <Link href="/login">Login</Link>
            <Link href="/registro">Registro</Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="app-footer">
        Predicciones, puntajes y administracion de torneo con hora oficial COT.
      </footer>
    </div>
  );
}
