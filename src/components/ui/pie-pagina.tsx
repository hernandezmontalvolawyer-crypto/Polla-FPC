import Link from "next/link";

// Pie de página de la aplicación: marca, enlaces útiles y nota legal.

export function PiePagina() {
  return (
    <footer className="app-footer">
      <div className="app-footer-inner">
        <div>
          <h3>Polla FPC</h3>
          <p>
            Plataforma privada de pronósticos de la Liga BetPlay Dimayor II
            2026. Máximo 50 participantes, 27 partidos y 7 categorías de
            puntaje automático.
          </p>
        </div>
        <nav aria-label="Enlaces del juego">
          <h3>El juego</h3>
          <Link href="/tabla-posiciones">Tabla de posiciones</Link>
          <Link href="/premios">Fondo de premios</Link>
          <Link href="/reglas">Reglas y puntajes</Link>
          <Link href="/reglamento">Reglamento (versionado)</Link>
        </nav>
        <nav aria-label="Enlaces de cuenta">
          <h3>Tu cuenta</h3>
          <Link href="/registro">Registrarme</Link>
          <Link href="/login">Iniciar sesión</Link>
          <Link href="/mi-historial">Mi perfil</Link>
        </nav>
      </div>
      <div className="app-footer-legal">
        <div>
          <span>
            Los cierres se calculan con la hora oficial del servidor (COT,
            América/Bogotá).
          </span>
          <span>Liga BetPlay Dimayor II 2026 · Juego privado entre amigos</span>
        </div>
      </div>
    </footer>
  );
}
