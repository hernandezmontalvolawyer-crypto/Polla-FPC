import { notFound } from "next/navigation";
import { FormularioPrediccionPartido } from "@/components/formularios-prediccion/formulario-prediccion-partido";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import { obtenerEstadoPrediccionPartido } from "@/lib/validaciones/cierre-formulario";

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
    <section className="panel">
      <h2>Tu prediccion enviada</h2>
      <div className="grid-cards">
        <article className="card">
          <h3>Marcador</h3>
          <p>
            {partido.equipo_local.nombre} {prediccion.goles_local_predicho} -{" "}
            {prediccion.goles_visitante_predicho}{" "}
            {partido.equipo_visitante.nombre}
          </p>
        </article>
        <article className="card">
          <h3>Goleador</h3>
          <p>{prediccion.jugador_goleador?.nombre ?? "Sin prediccion"}</p>
        </article>
        <article className="card">
          <h3>Timestamp</h3>
          <p>{formatearEnCot(prediccion.timestamp_envio)} COT</p>
        </article>
      </div>
    </section>
  );

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">
          {etiquetaFase(partido.fase)} · Jornada {partido.jornada}
          {partido.grupo ? ` · Grupo ${partido.grupo}` : ""}
        </p>
        <h1>
          {partido.equipo_local.nombre} vs {partido.equipo_visitante.nombre}
        </h1>
        <p>
          Inicio: <strong>{formatearEnCot(partido.fecha_hora_partido)} COT</strong>{" "}
          · Estado:{" "}
          <span className={`badge ${estadoCierre.abierto ? "" : "muted"}`}>
            {estadoCierre.abierto ? "Abierta" : "Cerrada"}
          </span>
        </p>
      </header>

      {estadoCierre.abierto ? (
        <>
          <p role="status">
            Predicciones abiertas hasta{" "}
            <strong>{formatearEnCot(estadoCierre.cierre)} COT</strong>.
          </p>
          {resumenEnviado}
          <section className="panel">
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
          </section>
        </>
      ) : (
        <>
          <p role="alert">{estadoCierre.motivo}</p>
          {resumenEnviado || (
            <section className="panel">
              <p>
                No enviaste prediccion para este partido: 0 puntos en las
                categorias 5, 6 y 7 de este partido.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
