import Link from "next/link";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import {
  obtenerEstadoPrediccionInicial,
  obtenerEstadoPrediccionPartido,
} from "@/lib/validaciones/cierre-formulario";

export const dynamic = "force-dynamic";

export default async function PaginaMiHistorial() {
  const usuario = await getParticipanteActual();

  const [estadoInicial, prediccionInicial, partidos, predicciones] =
    await Promise.all([
      obtenerEstadoPrediccionInicial(),
      prisma.prediccionInicial.findUnique({
        where: { usuario_id: usuario.id },
        include: {
          campeon: true,
          finalista_1: true,
          finalista_2: true,
          clasificados: { include: { equipo: true } },
        },
      }),
      prisma.partido.findMany({
        orderBy: { fecha_hora_partido: "asc" },
        include: { equipo_local: true, equipo_visitante: true },
      }),
      prisma.prediccionPartido.findMany({
        where: { usuario_id: usuario.id },
        include: { jugador_goleador: true },
      }),
    ]);

  const prediccionPorPartido = new Map(
    predicciones.map((p) => [p.partido_id, p])
  );

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Historial personal</p>
        <h1>Mis predicciones</h1>
        <p>Revisa tus envios, estados de formulario y timestamps oficiales.</p>
      </header>

      <section className="panel">
        <h2>Prediccion inicial</h2>
        <p>
          Estado:{" "}
          <span className={`badge ${estadoInicial.abierto ? "" : "muted"}`}>
            {estadoInicial.abierto
              ? `Abierta hasta ${formatearEnCot(estadoInicial.cierre)} COT`
              : "Cerrada"}
          </span>
        </p>
        {prediccionInicial?.estado === "enviada" ? (
          <div className="grid-cards">
            <article className="card">
              <h3>Campeon</h3>
              <p>{prediccionInicial.campeon?.nombre ?? "-"}</p>
            </article>
            <article className="card">
              <h3>Finalistas</h3>
              <p>
                {prediccionInicial.finalista_1?.nombre ?? "-"} y{" "}
                {prediccionInicial.finalista_2?.nombre ?? "-"}
              </p>
            </article>
            <article className="card">
              <h3>Enviada</h3>
              <p>
                {prediccionInicial.timestamp_envio
                  ? `${formatearEnCot(prediccionInicial.timestamp_envio)} COT`
                  : "-"}
              </p>
            </article>
          </div>
        ) : (
          <p>
            {estadoInicial.abierto
              ? "Aun no has enviado tu prediccion inicial."
              : "Sin envio: 0 puntos en las categorias 1, 2 y 3."}
          </p>
        )}
      </section>

      <section className="panel">
        <h2>Predicciones por partido</h2>
        {partidos.length === 0 ? (
          <p>El administrador aun no ha publicado el calendario.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Partido</th>
                  <th>Fase / Jornada</th>
                  <th>Formulario</th>
                  <th>Marcador</th>
                  <th>Goleador</th>
                  <th>Enviada (COT)</th>
                </tr>
              </thead>
              <tbody>
                {partidos.map((partido) => {
                  const prediccion = prediccionPorPartido.get(partido.id);
                  const abierto =
                    obtenerEstadoPrediccionPartido(partido).abierto;
                  return (
                    <tr key={partido.id}>
                      <td>
                        <Link href={`/partidos/${partido.id}`}>
                          {partido.equipo_local.nombre} vs{" "}
                          {partido.equipo_visitante.nombre}
                        </Link>
                      </td>
                      <td>
                        {etiquetaFase(partido.fase)} · J{partido.jornada}
                        {partido.grupo ? ` (${partido.grupo})` : ""}
                      </td>
                      <td>
                        <span className={`badge ${abierto ? "" : "muted"}`}>
                          {abierto ? "Abierta" : "Cerrada"}
                        </span>
                      </td>
                      <td>
                        {prediccion
                          ? `${prediccion.goles_local_predicho} - ${prediccion.goles_visitante_predicho}`
                          : abierto
                            ? "Sin enviar"
                            : "Sin enviar (0 pts)"}
                      </td>
                      <td>{prediccion?.jugador_goleador?.nombre ?? "-"}</td>
                      <td>
                        {prediccion
                          ? formatearEnCot(prediccion.timestamp_envio)
                          : "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
