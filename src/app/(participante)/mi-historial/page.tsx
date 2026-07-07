import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import {
  obtenerEstadoPrediccionInicial,
  obtenerEstadoPrediccionPartido,
} from "@/lib/validaciones/cierre-formulario";

// HU-P06 — "Mis predicciones": estado (abierta/cerrada) de cada formulario y
// lo enviado, con sus timestamps. Los estados se derivan con el reloj del
// servidor en cada petición.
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
      <h1>Mis predicciones</h1>

      <section>
        <h2>Predicción inicial (categorías 1, 2 y 3)</h2>
        <p>
          Estado del formulario:{" "}
          <strong>
            {estadoInicial.abierto
              ? `Abierto hasta ${formatearEnCot(estadoInicial.cierre)} COT`
              : "Cerrado"}
          </strong>
        </p>
        {prediccionInicial?.estado === "enviada" ? (
          <ul>
            <li>Campeón: {prediccionInicial.campeon?.nombre ?? "—"}</li>
            <li>
              Finalistas: {prediccionInicial.finalista_1?.nombre ?? "—"} y{" "}
              {prediccionInicial.finalista_2?.nombre ?? "—"}
            </li>
            <li>
              Clasificados:{" "}
              {prediccionInicial.clasificados
                .map((c) => c.equipo.nombre)
                .join(", ")}
            </li>
            <li>
              Enviada el{" "}
              {prediccionInicial.timestamp_envio
                ? `${formatearEnCot(prediccionInicial.timestamp_envio)} COT`
                : "—"}{" "}
              (criterio de desempate, D.6)
            </li>
          </ul>
        ) : (
          <p>
            {estadoInicial.abierto
              ? "Aún no has enviado tu predicción inicial."
              : "Sin envío: 0 puntos en las categorías 1, 2 y 3."}
          </p>
        )}
      </section>

      <section>
        <h2>Predicciones por partido (categorías 5, 6 y 7)</h2>
        {partidos.length === 0 ? (
          <p>El administrador aún no ha publicado el calendario.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Partido</th>
                <th>Fase / Jornada</th>
                <th>Formulario</th>
                <th>Marcador predicho</th>
                <th>Goleador predicho</th>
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
                      <a href={`/partidos/${partido.id}`}>
                        {partido.equipo_local.nombre} vs{" "}
                        {partido.equipo_visitante.nombre}
                      </a>
                    </td>
                    <td>
                      {etiquetaFase(partido.fase)} · J{partido.jornada}
                      {partido.grupo ? ` (${partido.grupo})` : ""}
                    </td>
                    <td>{abierto ? "Abierta" : "Cerrada"}</td>
                    <td>
                      {prediccion
                        ? `${prediccion.goles_local_predicho} — ${prediccion.goles_visitante_predicho}`
                        : abierto
                          ? "Sin enviar"
                          : "Sin enviar (0 pts)"}
                    </td>
                    <td>{prediccion?.jugador_goleador?.nombre ?? "—"}</td>
                    <td>
                      {prediccion
                        ? formatearEnCot(prediccion.timestamp_envio)
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
