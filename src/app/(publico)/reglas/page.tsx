import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarClock,
  ClipboardList,
  Coins,
  Scale,
  Target,
  Trophy,
  Users,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Reglas del juego — Polla FPC",
};

// Página estática de reglas: las 7 categorías de puntaje, los cierres y los
// criterios de desempate del PRD, en lenguaje de participante.
export default function PaginaReglas() {
  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Cómo se juega</p>
        <h1>Reglas y puntajes</h1>
        <p>
          Todo lo que necesitas saber para competir: categorías, cierres,
          desempates y premios. El reloj oficial es siempre el del servidor en
          hora Colombia (COT).
        </p>
      </header>

      <section aria-labelledby="titulo-categorias">
        <h2 id="titulo-categorias">Las 7 categorías de puntaje</h2>
        <div className="grid-cards">
          <article className="card">
            <h3>
              <Trophy
                size={17}
                aria-hidden="true"
                style={{ verticalAlign: "-3px", marginRight: "6px" }}
              />
              1. Campeón — 25 pts
            </h3>
            <p>
              Acierta el campeón del torneo en tu predicción inicial. Se
              puntúa cuando el administrador marca el campeón oficial.
            </p>
          </article>
          <article className="card">
            <h3>2. Finalistas — 20 pts</h3>
            <p>
              Acierta el par exacto de finalistas (sin importar el orden).
              Todo o nada: los dos o ninguno.
            </p>
          </article>
          <article className="card">
            <h3>3. Clasificados — 10 pts c/u</h3>
            <p>
              Marca los 8 equipos que clasifican a cuadrangulares. Ganas 10
              puntos por cada acierto: hasta 80 puntos.
            </p>
          </article>
          <article className="card">
            <h3>
              <Target
                size={17}
                aria-hidden="true"
                style={{ verticalAlign: "-3px", marginRight: "6px" }}
              />
              5. Resultado exacto — 5 pts
            </h3>
            <p>
              Clava el marcador exacto de un partido. Se acumula con la
              categoría de ganador (5 + 3 = 8 pts por partido perfecto).
            </p>
          </article>
          <article className="card">
            <h3>6. Ganador o empate — 3 pts</h3>
            <p>
              Acierta quién gana el partido (o el empate), aunque falles el
              marcador.
            </p>
          </article>
          <article className="card">
            <h3>7. Goleador — 2 pts</h3>
            <p>
              Acierta un jugador que marque gol en el partido. Los autogoles
              no cuentan para esta categoría.
            </p>
          </article>
        </div>
      </section>

      <section className="panel" aria-labelledby="titulo-cierres">
        <h2 id="titulo-cierres">
          <CalendarClock
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          Cierres de formulario
        </h2>
        <ul style={{ margin: 0, paddingLeft: "20px", color: "var(--graderia)" }}>
          <li>
            <strong>Predicción inicial:</strong> cierra 24 horas antes del
            inicio de la Fecha 1. Puedes editarla hasta el cierre; cada
            edición actualiza tu timestamp de desempate.
          </li>
          <li>
            <strong>Pronóstico por partido:</strong> cierra 1 hora antes del
            inicio de cada partido. El cierre de un partido no afecta a los
            demás.
          </li>
          <li>
            <strong>Sin envío:</strong> si no envías antes del cierre, quedas
            con 0 puntos en esas categorías. No hay excepciones.
          </li>
        </ul>
      </section>

      <section className="panel" aria-labelledby="titulo-desempate">
        <h2 id="titulo-desempate">
          <Scale
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          Desempates de la tabla
        </h2>
        <ol style={{ margin: 0, paddingLeft: "20px", color: "var(--graderia)" }}>
          <li>Más puntos totales.</li>
          <li>
            Envío más temprano de la predicción inicial (quien se la jugó
            primero, gana el empate).
          </li>
          <li>Más aciertos de marcador exacto.</li>
        </ol>
      </section>

      <section className="panel" aria-labelledby="titulo-inscripcion">
        <h2 id="titulo-inscripcion">
          <Users
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          Inscripción y premios
        </h2>
        <div className="metric-grid">
          <article className="metric">
            <strong className="numero">$50.000</strong>
            <span>Valor de la inscripción</span>
          </article>
          <article className="metric">
            <strong className="numero">50</strong>
            <span>Cupos máximos</span>
          </article>
          <article className="metric metric-oro">
            <strong className="numero">90%</strong>
            <span>Del recaudo va al fondo de premios</span>
          </article>
          <article className="metric">
            <strong className="numero">50/30/20</strong>
            <span>Reparto entre 1.º, 2.º y 3.er puesto</span>
          </article>
        </div>
        <p style={{ marginTop: "14px" }}>
          <Coins
            size={15}
            aria-hidden="true"
            style={{ verticalAlign: "-2px", marginRight: "4px" }}
          />
          El pago se valida manualmente por el administrador. Solo los
          participantes con pago validado aparecen en la tabla.{" "}
          <Link href="/premios">Ver el fondo de premios en vivo</Link>.
        </p>
      </section>

      <section className="panel" aria-labelledby="titulo-empezar">
        <h2 id="titulo-empezar">
          <ClipboardList
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          ¿Listo para jugar?
        </h2>
        <div className="inline-actions">
          <Link className="button" href="/registro">
            Registrarme
          </Link>
          <Link className="button secondary" href="/login">
            Ya tengo cupo
          </Link>
        </div>
      </section>
    </main>
  );
}
