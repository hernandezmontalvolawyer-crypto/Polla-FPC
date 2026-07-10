import Link from "next/link";

export default function PaginaInicio() {
  return (
    <main>
      <section className="hero" aria-labelledby="titulo-home">
        <div className="hero-copy">
          <p className="eyebrow">Portal oficial de predicciones</p>
          <h1 id="titulo-home">POLLA FPC Liga BetPlay II 2026</h1>
          <p>
            Una experiencia privada para competir con tus pronosticos, seguir
            la tabla en vivo y administrar resultados con trazabilidad.
          </p>
          <div className="hero-actions">
            <Link className="button" href="/registro">
              Registrarme
            </Link>
            <Link className="button secondary" href="/login">
              Iniciar sesion
            </Link>
            <Link className="button secondary" href="/tabla-posiciones">
              Ver tabla
            </Link>
          </div>
        </div>
        <aside className="scoreboard-panel" aria-label="Resumen del torneo">
          <div className="scoreboard-line">
            <div>
              <strong>27 partidos</strong>
              <span>Tres fases del torneo</span>
            </div>
            <span className="badge">FPC</span>
          </div>
          <div className="scoreboard-line">
            <div>
              <strong>50 cupos</strong>
              <span>Participantes maximos</span>
            </div>
            <span className="badge warning">$50K</span>
          </div>
          <div className="scoreboard-line">
            <div>
              <strong>7 categorias</strong>
              <span>Puntaje automatico</span>
            </div>
            <span className="badge">Live</span>
          </div>
        </aside>
      </section>

      <section className="grid-cards" aria-label="Accesos rapidos">
        <Link className="module-link" href="/prediccion-inicial">
          <strong>Prediccion inicial</strong>
          <span>Campeon, finalistas y clasificados antes del cierre.</span>
        </Link>
        <Link className="module-link" href="/partidos">
          <strong>Pronosticos por partido</strong>
          <span>Marcador exacto, ganador y goleador de cada juego.</span>
        </Link>
        <Link className="module-link" href="/tabla-posiciones">
          <strong>Tabla publica</strong>
          <span>Ranking actualizado con desglose por categoria.</span>
        </Link>
        <Link className="module-link" href="/admin">
          <strong>Panel admin</strong>
          <span>Resultados, pagos, fases, premios y auditoria.</span>
        </Link>
      </section>
    </main>
  );
}
