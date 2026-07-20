import Link from "next/link";
import {
  ClipboardList,
  Coins,
  ListOrdered,
  ScrollText,
  Trophy,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { TarjetaPartido } from "@/components/ui/tarjeta-partido";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase, formatearCOP } from "@/lib/presentacion/etiquetas";
import { calcularFondoPremios } from "@/lib/scoring/recalcular-fondo-premios";
import {
  obtenerTablaPosiciones,
  type FilaTabla,
} from "@/lib/scoring/tabla-general";
import { ahoraUtc } from "@/lib/time/cot";
import { obtenerEstadoPrediccionPartido } from "@/lib/validaciones/cierre-formulario";

export const dynamic = "force-dynamic";

type DatosPortada = {
  proximo: Awaited<ReturnType<typeof buscarProximoPartido>>;
  top: FilaTabla[];
  fondoPremios: number;
  pagosValidados: number;
};

function buscarProximoPartido() {
  return prisma.partido.findFirst({
    where: { fecha_hora_partido: { gt: ahoraUtc() } },
    orderBy: { fecha_hora_partido: "asc" },
    include: { equipo_local: true, equipo_visitante: true },
  });
}

// La portada es pública y debe renderizar incluso sin base de datos
// configurada (README): en ese caso se omiten los datos en vivo.
async function obtenerDatosPortada(): Promise<DatosPortada | null> {
  if (!process.env.DATABASE_URL) {
    return null;
  }
  try {
    const [proximo, tabla, pagosValidados] = await Promise.all([
      buscarProximoPartido(),
      obtenerTablaPosiciones(),
      prisma.pago.count({ where: { estado: "validado" } }),
    ]);
    return {
      proximo,
      top: tabla.slice(0, 5),
      fondoPremios: calcularFondoPremios(pagosValidados).montoFondoPremios,
      pagosValidados,
    };
  } catch {
    return null;
  }
}

export default async function PaginaInicio() {
  const datos = await obtenerDatosPortada();

  return (
    <main>
      <section className="hero" aria-labelledby="titulo-home">
        <div className="hero-copy">
          <p className="eyebrow">Liga BetPlay Dimayor II 2026</p>
          <h1 id="titulo-home">
            Demuestra que sabes más <span className="acento">de fútbol</span>{" "}
            que tus amigos
          </h1>
          <p>
            Pronostica los 27 partidos del semestre, acierta campeón,
            finalistas y goleadores, y pelea el fondo de premios en una tabla
            que se actualiza sola.
          </p>
          <div className="hero-actions">
            <Link className="button" href="/registro">
              Quiero mi cupo
            </Link>
            <Link className="button secondary" href="/tabla-posiciones">
              Ver la tabla
            </Link>
          </div>
        </div>
        <aside className="hero-panel" aria-label="Resumen del torneo">
          {datos?.proximo ? (
            <>
              <span className="titulo-panel">Próximo partido</span>
              <TarjetaPartido
                faseEtiqueta={`${etiquetaFase(datos.proximo.fase)} · J${datos.proximo.jornada}`}
                local={{
                  nombre: datos.proximo.equipo_local.nombre,
                  escudoUrl: datos.proximo.equipo_local.escudo_url,
                }}
                visitante={{
                  nombre: datos.proximo.equipo_visitante.nombre,
                  escudoUrl: datos.proximo.equipo_visitante.escudo_url,
                }}
                fechaHora={datos.proximo.fecha_hora_partido}
                cierre={datos.proximo.hora_cierre_predicciones}
                abierto={
                  obtenerEstadoPrediccionPartido(datos.proximo).abierto
                }
                href={`/partidos/${datos.proximo.id}`}
                accion="Pronosticar"
              />
            </>
          ) : (
            <span className="titulo-panel">El torneo en números</span>
          )}
          <div className="hero-stats">
            <div className="mini-stat">
              <strong className="numero">27</strong>
              <span>Partidos</span>
            </div>
            <div className="mini-stat">
              <strong className="numero">
                {datos ? `${datos.pagosValidados}/50` : "50"}
              </strong>
              <span>Cupos</span>
            </div>
            <div className="mini-stat">
              <strong className="numero">7</strong>
              <span>Categorías</span>
            </div>
          </div>
        </aside>
      </section>

      <section aria-labelledby="titulo-como-jugar">
        <h2 id="titulo-como-jugar">Cómo se juega</h2>
        <div className="pasos">
          <div className="paso">
            <span className="paso-numero numero">1</span>
            <strong>Asegura tu cupo</strong>
            <span>
              Regístrate y paga la inscripción de $50.000. Solo hay 50 cupos.
            </span>
          </div>
          <div className="paso">
            <span className="paso-numero numero">2</span>
            <strong>Lanza tu predicción inicial</strong>
            <span>
              Campeón (25 pts), finalistas (20 pts) y los 8 clasificados a
              cuadrangulares (10 pts cada uno), antes de la Fecha 1.
            </span>
          </div>
          <div className="paso">
            <span className="paso-numero numero">3</span>
            <strong>Pronostica cada partido</strong>
            <span>
              Marcador exacto (5 pts), ganador (3 pts) y goleador (2 pts).
              Cada partido cierra 1 hora antes del pitazo.
            </span>
          </div>
          <div className="paso">
            <span className="paso-numero numero">4</span>
            <strong>Sube en la tabla</strong>
            <span>
              El motor de puntuación recalcula solo. El podio se reparte el
              90% del recaudo: 50/30/20.
            </span>
          </div>
        </div>
      </section>

      {datos && (
        <section aria-labelledby="titulo-premios-home">
          <h2 id="titulo-premios-home">El premio está creciendo</h2>
          <div className="metric-grid">
            <article className="metric metric-oro">
              <strong className="numero">
                {formatearCOP(datos.fondoPremios)}
              </strong>
              <span>Fondo de premios actual (90% del recaudo)</span>
            </article>
            <article className="metric">
              <strong className="numero">{datos.pagosValidados}</strong>
              <span>Inscripciones validadas</span>
            </article>
            <article className="metric">
              <strong className="numero">50 / 30 / 20</strong>
              <span>Reparto del podio</span>
            </article>
          </div>
          <p style={{ marginTop: "12px" }}>
            <Link href="/premios">Ver el detalle del fondo de premios →</Link>
          </p>
        </section>
      )}

      {datos && datos.top.length > 0 && (
        <section aria-labelledby="titulo-top-home">
          <h2 id="titulo-top-home">Así va la polla</h2>
          <div className="table-wrap">
            <table style={{ minWidth: "480px" }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Participante</th>
                  <th>Puntos</th>
                </tr>
              </thead>
              <tbody>
                {datos.top.map((fila, indice) => (
                  <tr key={fila.usuarioId}>
                    <td>
                      <span className={`pos pos-${indice + 1}`}>
                        {indice + 1}
                      </span>
                    </td>
                    <td>
                      <span className="celda-participante">
                        <Avatar nombre={fila.nombre} />
                        <strong>{fila.nombre}</strong>
                      </span>
                    </td>
                    <td className="total numero">{fila.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ marginTop: "12px" }}>
            <Link href="/tabla-posiciones">
              Ver la tabla completa con desglose por categoría →
            </Link>
          </p>
        </section>
      )}

      <section className="grid-cards" aria-label="Accesos rápidos">
        <Link className="module-link" href="/prediccion-inicial">
          <strong>
            <ClipboardList size={18} aria-hidden="true" /> Predicción inicial
          </strong>
          <span>Campeón, finalistas y clasificados antes del cierre.</span>
        </Link>
        <Link className="module-link" href="/partidos">
          <strong>
            <Trophy size={18} aria-hidden="true" /> Pronósticos por partido
          </strong>
          <span>Marcador exacto, ganador y goleador de cada juego.</span>
        </Link>
        <Link className="module-link" href="/tabla-posiciones">
          <strong>
            <ListOrdered size={18} aria-hidden="true" /> Tabla de posiciones
          </strong>
          <span>Ranking actualizado con desglose por categoría.</span>
        </Link>
        <Link className="module-link" href="/reglas">
          <strong>
            <ScrollText size={18} aria-hidden="true" /> Reglas del juego
          </strong>
          <span>Las 7 categorías, los cierres y los desempates.</span>
        </Link>
        <Link className="module-link" href="/premios">
          <strong>
            <Coins size={18} aria-hidden="true" /> Fondo de premios
          </strong>
          <span>Cuánto se reparte y cómo se calcula, en vivo.</span>
        </Link>
      </section>
    </main>
  );
}
