import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import { obtenerEstadoPrediccionPartido } from "@/lib/validaciones/cierre-formulario";

// Listado de partidos con estado de predicción. El estado abierta/cerrada se
// deriva en lectura contra hora_cierre_predicciones con el reloj del servidor
// (arquitectura, sección (e)) — nunca contra la hora del navegador.
export const dynamic = "force-dynamic";

export default async function PaginaPartidos() {
  const usuario = await getParticipanteActual();

  const [partidos, predicciones] = await Promise.all([
    prisma.partido.findMany({
      orderBy: { fecha_hora_partido: "asc" },
      include: { equipo_local: true, equipo_visitante: true },
    }),
    prisma.prediccionPartido.findMany({
      where: { usuario_id: usuario.id },
      select: { partido_id: true },
    }),
  ]);

  const partidosConPrediccion = new Set(predicciones.map((p) => p.partido_id));

  return (
    <main>
      <h1>Partidos</h1>
      {partidos.length === 0 ? (
        <p>El administrador aún no ha publicado el calendario.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Fase</th>
              <th>Jornada</th>
              <th>Partido</th>
              <th>Inicio (COT)</th>
              <th>Cierre de predicciones (COT)</th>
              <th>Estado</th>
              <th>Tu predicción</th>
            </tr>
          </thead>
          <tbody>
            {partidos.map((partido) => {
              const abierto = obtenerEstadoPrediccionPartido(partido).abierto;
              return (
                <tr key={partido.id}>
                  <td>{etiquetaFase(partido.fase)}</td>
                  <td>
                    {partido.jornada}
                    {partido.grupo ? ` (Grupo ${partido.grupo})` : ""}
                  </td>
                  <td>
                    <a href={`/partidos/${partido.id}`}>
                      {partido.equipo_local.nombre} vs{" "}
                      {partido.equipo_visitante.nombre}
                    </a>
                  </td>
                  <td>{formatearEnCot(partido.fecha_hora_partido)}</td>
                  <td>{formatearEnCot(partido.hora_cierre_predicciones)}</td>
                  <td>{abierto ? "Abierta" : "Cerrada"}</td>
                  <td>
                    {partidosConPrediccion.has(partido.id)
                      ? "Enviada"
                      : "Sin enviar"}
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
