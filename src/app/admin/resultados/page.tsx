import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { estaAbiertoParaPrediccion, formatearEnCot } from "@/lib/time/cot";

// HU-A04 — Índice de resultados: estado de cada partido y acceso al
// formulario de ingreso/edición. El ingreso solo se habilita cuando las
// predicciones del partido ya cerraron (evaluado con el reloj del servidor).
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
      <h1>Resultados oficiales</h1>
      {partidos.length === 0 ? (
        <p>No hay partidos en el calendario todavía.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Fase / Jornada</th>
              <th>Partido</th>
              <th>Inicio (COT)</th>
              <th>Resultado oficial</th>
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
                    {partido.equipo_local.nombre} vs{" "}
                    {partido.equipo_visitante.nombre}
                  </td>
                  <td>{formatearEnCot(partido.fecha_hora_partido)}</td>
                  <td>
                    {partido.resultado_oficial
                      ? `${partido.resultado_oficial.goles_local_real} — ${partido.resultado_oficial.goles_visitante_real}`
                      : "Sin cargar"}
                  </td>
                  <td>
                    {prediccionesAbiertas ? (
                      <span>
                        Predicciones abiertas hasta{" "}
                        {formatearEnCot(partido.hora_cierre_predicciones)}
                      </span>
                    ) : (
                      <a href={`/admin/resultados/${partido.id}`}>
                        {partido.resultado_oficial ? "Editar" : "Ingresar"}{" "}
                        resultado
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </main>
  );
}
