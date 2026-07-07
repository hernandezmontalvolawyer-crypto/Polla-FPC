import { notFound } from "next/navigation";
import { FormularioPrediccionPartido } from "@/components/formularios-prediccion/formulario-prediccion-partido";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import { obtenerEstadoPrediccionPartido } from "@/lib/validaciones/cierre-formulario";

// HU-P04 — Predicción por partido. Estado abierto/cerrado evaluado en el
// servidor en cada petición (force-dynamic): tras el cierre, la página sirve
// la vista de solo lectura aunque el navegador tenga el formulario abierto.
export const dynamic = "force-dynamic";

export default async function PaginaPrediccionPartido({
  params,
}: {
  params: Promise<{ partidoId: string }>;
}) {
  const usuario = await getParticipanteActual();

  const { partidoId } = await params;
  if (!/^\d+$/.test(partidoId)) {
    notFound();
  }
  const id = Number.parseInt(partidoId, 10);

  const partido = await prisma.partido.findUnique({
    where: { id },
    include: { equipo_local: true, equipo_visitante: true },
  });
  if (!partido) {
    notFound();
  }

  const [jugadores, prediccion] = await Promise.all([
    prisma.jugador.findMany({
      where: {
        equipo_id: {
          in: [partido.equipo_local_id, partido.equipo_visitante_id],
        },
      },
      orderBy: { nombre: "asc" },
    }),
    prisma.prediccionPartido.findUnique({
      where: {
        usuario_id_partido_id: {
          usuario_id: usuario.id,
          partido_id: partido.id,
        },
      },
      include: { jugador_goleador: true },
    }),
  ]);

  const estadoCierre = obtenerEstadoPrediccionPartido(partido);

  const resumenEnviado = prediccion && (
    <section>
      <h2>Tu predicción enviada</h2>
      <ul>
        <li>
          Marcador: {partido.equipo_local.nombre}{" "}
          {prediccion.goles_local_predicho} —{" "}
          {prediccion.goles_visitante_predicho}{" "}
          {partido.equipo_visitante.nombre}
        </li>
        <li>
          Goleador: {prediccion.jugador_goleador?.nombre ?? "Sin predicción"}
        </li>
        <li>Enviada el {formatearEnCot(prediccion.timestamp_envio)} COT</li>
      </ul>
    </section>
  );

  return (
    <main>
      <h1>
        {partido.equipo_local.nombre} vs {partido.equipo_visitante.nombre}
      </h1>
      <p>
        {etiquetaFase(partido.fase)} — Jornada {partido.jornada}
        {partido.grupo ? ` (Grupo ${partido.grupo})` : ""} · Inicio:{" "}
        {formatearEnCot(partido.fecha_hora_partido)} COT
      </p>

      {estadoCierre.abierto ? (
        <>
          <p>
            Predicciones abiertas hasta el{" "}
            <strong>{formatearEnCot(estadoCierre.cierre)} COT</strong> (1 hora
            antes del partido, calculado en el servidor).
          </p>
          {resumenEnviado}
          <FormularioPrediccionPartido
            partidoId={partido.id}
            nombreLocal={partido.equipo_local.nombre}
            nombreVisitante={partido.equipo_visitante.nombre}
            jugadoresLocal={jugadores
              .filter((j) => j.equipo_id === partido.equipo_local_id)
              .map((j) => ({ id: j.id, nombre: j.nombre }))}
            jugadoresVisitante={jugadores
              .filter((j) => j.equipo_id === partido.equipo_visitante_id)
              .map((j) => ({ id: j.id, nombre: j.nombre }))}
            prediccionActual={
              prediccion
                ? {
                    golesLocal: prediccion.goles_local_predicho,
                    golesVisitante: prediccion.goles_visitante_predicho,
                    goleadorId: prediccion.jugador_goleador_predicho_id,
                  }
                : null
            }
          />
        </>
      ) : (
        <>
          <p role="alert">{estadoCierre.motivo}</p>
          {resumenEnviado || (
            <p>
              No enviaste predicción para este partido: 0 puntos en las
              categorías 5, 6 y 7 de este partido (HU-P04). Los demás partidos
              no se ven afectados.
            </p>
          )}
        </>
      )}
    </main>
  );
}
