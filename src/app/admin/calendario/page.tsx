import type { Fase } from "@prisma/client";
import {
  FormularioEliminarPartido,
  FormularioProgramarPartido,
  FormularioReprogramarPartido,
} from "@/components/admin/formulario-calendario";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import { estaAbiertoParaPrediccion } from "@/lib/time/plazos";

// Fixture completo del torneo: 19 + 6 + 2 = 27 partidos (README).
const PARTIDOS_ESPERADOS: Record<Fase, number> = {
  fase_1: 19,
  fase_2: 6,
  fase_3: 2,
};
const FASES: Fase[] = ["fase_1", "fase_2", "fase_3"];

// HU-A03 - Gestión del calendario de los 27 partidos del torneo: alta,
// reprogramacion (recalcula el cierre de predicciones) y eliminacion segura.
export default async function PaginaAdminCalendario() {
  const [partidos, equipos] = await Promise.all([
    prisma.partido.findMany({
      orderBy: [{ fase: "asc" }, { jornada: "asc" }, { fecha_hora_partido: "asc" }],
      include: {
        equipo_local: true,
        equipo_visitante: true,
        resultado_oficial: true,
      },
    }),
    prisma.equipo.findMany({ orderBy: { nombre: "asc" } }),
  ]);

  const porFase = new Map<Fase, typeof partidos>(
    FASES.map((fase) => [fase, partidos.filter((p) => p.fase === fase)])
  );

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Calendario</p>
        <h1>Calendario de partidos</h1>
        <p>
          Programa el fixture oficial, reprograma aplazamientos y controla el
          cierre de predicciones (siempre 1 hora antes del inicio, con el reloj
          del servidor).
        </p>
      </header>

      <section className="panel">
        <div className="metric-grid">
          <div className="metric">
            <strong>
              {partidos.length} / 27
            </strong>
            <span>Partidos programados</span>
          </div>
          {FASES.map((fase) => (
            <div className="metric" key={fase}>
              <strong>
                {porFase.get(fase)?.length ?? 0} / {PARTIDOS_ESPERADOS[fase]}
              </strong>
              <span>{etiquetaFase(fase)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <FormularioProgramarPartido
          equipos={equipos.map((e) => ({ id: e.id, nombre: e.nombre }))}
        />
      </section>

      {FASES.map((fase) => {
        const partidosFase = porFase.get(fase) ?? [];
        return (
          <section className="panel" key={fase}>
            <h2>{etiquetaFase(fase)}</h2>
            {partidosFase.length === 0 ? (
              <p>Sin partidos programados en esta fase.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Jornada</th>
                      <th>Partido</th>
                      <th>Inicio (COT)</th>
                      <th>Estado</th>
                      <th>Reprogramar</th>
                      <th>Eliminar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partidosFase.map((partido) => {
                      const abiertas = estaAbiertoParaPrediccion(
                        partido.hora_cierre_predicciones
                      );
                      return (
                        <tr key={partido.id}>
                          <td>
                            J{partido.jornada}
                            {partido.grupo ? ` · Grupo ${partido.grupo}` : ""}
                          </td>
                          <td>
                            <strong>{partido.equipo_local.nombre}</strong> vs{" "}
                            <strong>{partido.equipo_visitante.nombre}</strong>
                          </td>
                          <td>{formatearEnCot(partido.fecha_hora_partido, "yyyy-MM-dd HH:mm")}</td>
                          <td>
                            {partido.resultado_oficial ? (
                              <span className="badge">Resultado cargado</span>
                            ) : abiertas ? (
                              <span className="badge muted">
                                Predicciones abren hasta{" "}
                                {formatearEnCot(
                                  partido.hora_cierre_predicciones,
                                  "yyyy-MM-dd HH:mm"
                                )}
                              </span>
                            ) : (
                              <span className="badge warning">
                                Predicciones cerradas
                              </span>
                            )}
                          </td>
                          <td>
                            {partido.resultado_oficial ? (
                              <span className="badge muted">No aplica</span>
                            ) : (
                              <FormularioReprogramarPartido
                                partidoId={partido.id}
                                fechaHoraActualCot={formatearEnCot(
                                  partido.fecha_hora_partido,
                                  "yyyy-MM-dd'T'HH:mm"
                                )}
                              />
                            )}
                          </td>
                          <td>
                            <FormularioEliminarPartido partidoId={partido.id} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </main>
  );
}
