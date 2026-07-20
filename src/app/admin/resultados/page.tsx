import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import { estaAbiertoParaPrediccion } from "@/lib/time/plazos";

// HU-A04 - Indice de resultados: estado de cada partido y acceso al formulario.
export default async function PaginaAdminResultados() {
  const partidos = await prisma.partido.findMany({
    orderBy: { fecha_hora_partido: "asc" },
    include: {
      equipo_local: true,
      equipo_visitante: true,
      resultado_oficial: true,
    },
  });

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Operación deportiva</p>
        <h1>Resultados oficiales</h1>
        <p>
          Carga marcadores cuando las predicciones ya están cerradas y dispara el
          recálculo automático de puntajes.
        </p>
      </header>
      {partidos.length === 0 ? (
        <section className="panel">
          <p>No hay partidos en el calendario todavía.</p>
        </section>
      ) : (
        <section className="panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fase / Jornada</th>
                  <th>Partido</th>
                  <th>Inicio (COT)</th>
                  <th>Resultado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {partidos.map((partido) => {
                  const prediccionesAbiertas = estaAbiertoParaPrediccion(
                    partido.hora_cierre_predicciones
                  );
                  return (
                    <tr key={partido.id}>
                      <td>
                        {etiquetaFase(partido.fase)} · J{partido.jornada}
                        {partido.grupo ? ` (${partido.grupo})` : ""}
                      </td>
                      <td>
                        <strong>{partido.equipo_local.nombre}</strong> vs{" "}
                        <strong>{partido.equipo_visitante.nombre}</strong>
                      </td>
                      <td>{formatearEnCot(partido.fecha_hora_partido)}</td>
                      <td>
                        {partido.resultado_oficial ? (
                          <span className="badge">
                            {partido.resultado_oficial.goles_local_real} -{" "}
                            {partido.resultado_oficial.goles_visitante_real}
                          </span>
                        ) : (
                          <span className="badge warning">Sin cargar</span>
                        )}
                      </td>
                      <td>
                        {prediccionesAbiertas ? (
                          <span className="badge muted">
                            Cierra{" "}
                            {formatearEnCot(partido.hora_cierre_predicciones)}
                          </span>
                        ) : (
                          <Link href={`/admin/resultados/${partido.id}`}>
                            {partido.resultado_oficial ? "Editar" : "Ingresar"}{" "}
                            resultado
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
