import Link from "next/link";
import { BotonCerrarSesion } from "@/components/auth/boton-cerrar-sesion";

// Grupo de rutas del participante. Login y registro permanecen accesibles sin
// sesion; las paginas privadas aplican sus guards propios.
export default function LayoutParticipante({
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
              <span className="brand-subtitle">Zona participante</span>
            </span>
          </Link>
          <nav className="nav-links" aria-label="Navegacion participante">
            <Link href="/tabla-posiciones">Tabla</Link>
            <Link href="/prediccion-inicial">Inicial</Link>
            <Link href="/partidos">Partidos</Link>
            <Link href="/mi-historial">Historial</Link>
            <BotonCerrarSesion />
          </nav>
        </div>
      </header>
      {children}
      <footer className="app-footer">
        Recuerda: los cierres se calculan con la hora del servidor en COT.
      </footer>
    </div>
  );
}
