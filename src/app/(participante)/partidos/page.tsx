import { CalendarClock } from "lucide-react";
import { TarjetaPartido } from "@/components/ui/tarjeta-partido";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { obtenerEstadoPrediccionPartido } from "@/lib/validaciones/cierre-formulario";

export const dynamic = "force-dynamic";

export default async function PaginaPartidos() {
  const usuario = await getParticipanteActual();

  const [partidos, predicciones] = await Promise.all([
    prisma.partido.findMany({
      orderBy: { fecha_hora_partido: "asc" },
      include: {
        equipo_local: true,
        equipo_visitante: true,
        resultado_oficial: true,
      },
    }),
    prisma.prediccionPartido.findMany({
      where: { usuario_id: usuario.id },
      select: {
        partido_id: true,
        goles_local_predicho: true,
        goles_visitante_predicho: true,
      },
    }),
  ]);

  const prediccionPorPartido = new Map(
    predicciones.map((p) => [p.partido_id, p])
  );

  // Agrupa por fase + jornada respetando el orden cronológico.
  const grupos: Array<{ clave: string; titulo: string; items: typeof partidos }> =
    [];
  for (const partido of partidos) {
    const clave = `${partido.fase}-${partido.jornada}-${partido.grupo ?? ""}`;
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.clave === clave) {
      ultimo.items.push(partido);
    } else {
      grupos.push({
        clave,
        titulo: `${etiquetaFase(partido.fase)} · Jornada ${partido.jornada}${
          partido.grupo ? ` · Grupo ${partido.grupo}` : ""
        }`,
        items: [partido],
      });
    }
  }

  const abiertos = partidos.filter(
    (p) => obtenerEstadoPrediccionPartido(p).abierto
  ).length;
  const pendientes = partidos.filter(
    (p) =>
      obtenerEstadoPrediccionPartido(p).abierto &&
      !prediccionPorPartido.has(p.id)
  ).length;

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Zona participante</p>
        <h1>Partidos</h1>
        <p>
          Entra a cada partido para guardar o editar tu pronóstico. Cada uno
          cierra 1 hora antes del inicio, con la hora oficial del servidor
          (COT).
        </p>
      </header>

      {partidos.length > 0 && (
        <section className="metric-grid" aria-label="Resumen de pronósticos">
          <article className="metric">
            <strong className="numero">{partidos.length}</strong>
            <span>Partidos en el calendario</span>
          </article>
          <article className="metric">
            <strong className="numero">{abiertos}</strong>
            <span>Con predicciones abiertas</span>
          </article>
          <article
            className={pendientes > 0 ? "metric metric-oro" : "metric"}
          >
            <strong className="numero">{pendientes}</strong>
            <span>Te faltan por pronosticar</span>
          </article>
        </section>
      )}

      {partidos.length === 0 ? (
        <section className="panel">
          <EstadoVacio
            icono={CalendarClock}
            titulo="Calendario en camino"
            mensaje="El administrador aún no ha publicado el calendario del torneo. Vuelve pronto para lanzar tus pronósticos."
          />
        </section>
      ) : (
        grupos.map((grupo) => (
          <section key={grupo.clave} aria-label={grupo.titulo}>
            <div className="grupo-jornada">
              <h2>{grupo.titulo}</h2>
            </div>
            <div className="grid-partidos">
              {grupo.items.map((partido) => {
                const abierto = obtenerEstadoPrediccionPartido(partido).abierto;
                const prediccion = prediccionPorPartido.get(partido.id);
                return (
                  <TarjetaPartido
                    key={partido.id}
                    faseEtiqueta={`J${partido.jornada}${partido.grupo ? ` · Grupo ${partido.grupo}` : ""}`}
                    local={{
                      nombre: partido.equipo_local.nombre,
                      escudoUrl: partido.equipo_local.escudo_url,
                    }}
                    visitante={{
                      nombre: partido.equipo_visitante.nombre,
                      escudoUrl: partido.equipo_visitante.escudo_url,
                    }}
                    fechaHora={partido.fecha_hora_partido}
                    cierre={partido.hora_cierre_predicciones}
                    abierto={abierto}
                    href={`/partidos/${partido.id}`}
                    resultado={
                      partido.resultado_oficial
                        ? {
                            golesLocal:
                              partido.resultado_oficial.goles_local_real,
                            golesVisitante:
                              partido.resultado_oficial.goles_visitante_real,
                          }
                        : null
                    }
                    prediccion={
                      prediccion
                        ? {
                            golesLocal: prediccion.goles_local_predicho,
                            golesVisitante: prediccion.goles_visitante_predicho,
                          }
                        : null
                    }
                    accion={
                      abierto
                        ? prediccion
                          ? "Editar pronóstico"
                          : "Pronosticar"
                        : "Ver detalle"
                    }
                  />
                );
              })}
            </div>
          </section>
        ))
      )}
    </main>
  );
}
