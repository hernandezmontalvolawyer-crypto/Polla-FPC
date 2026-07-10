import Link from "next/link";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import { obtenerEstadoPrediccionPartido } from "@/lib/validaciones/cierre-formulario";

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
      <header className="page-header">
        <p className="eyebrow">Zona participante</p>
        <h1>Partidos</h1>
        <p>
          Consulta cierres oficiales en COT y entra a cada partido para guardar
          o editar tu pronostico antes del bloqueo.
        </p>
      </header>
      {partidos.length === 0 ? (
        <section className="panel">
          <p>El administrador aun no ha publicado el calendario.</p>
        </section>
      ) : (
        <section className="panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fase</th>
                  <th>Jornada</th>
                  <th>Partido</th>
                  <th>Inicio (COT)</th>
                  <th>Cierre</th>
                  <th>Estado</th>
                  <th>Tu prediccion</th>
                </tr>
              </thead>
              <tbody>
                {partidos.map((partido) => {
                  const abierto = obtenerEstadoPrediccionPartido(partido).abierto;
                  const enviada = partidosConPrediccion.has(partido.id);
                  return (
                    <tr key={partido.id}>
                      <td>{etiquetaFase(partido.fase)}</td>
                      <td>
                        {partido.jornada}
                        {partido.grupo ? ` (Grupo ${partido.grupo})` : ""}
                      </td>
                      <td>
                        <Link href={`/partidos/${partido.id}`}>
                          <strong>{partido.equipo_local.nombre}</strong> vs{" "}
                          <strong>{partido.equipo_visitante.nombre}</strong>
                        </Link>
                      </td>
                      <td>{formatearEnCot(partido.fecha_hora_partido)}</td>
                      <td>{formatearEnCot(partido.hora_cierre_predicciones)}</td>
                      <td>
                        <span className={`badge ${abierto ? "" : "muted"}`}>
                          {abierto ? "Abierta" : "Cerrada"}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${enviada ? "" : "warning"}`}>
                          {enviada ? "Enviada" : "Sin enviar"}
                        </span>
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
