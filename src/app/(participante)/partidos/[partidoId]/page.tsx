import { notFound } from "next/navigation";
import { FormularioPrediccionPartido } from "@/components/formularios-prediccion/formulario-prediccion-partido";
import { CuentaRegresiva } from "@/components/ui/cuenta-regresiva";
import { EscudoEquipo } from "@/components/ui/escudo-equipo";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearFechaLarga } from "@/lib/presentacion/fechas";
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
    include: {
      equipo_local: true,
      equipo_visitante: true,
      resultado_oficial: true,
    },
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
  const resultado = partido.resultado_oficial;

  const resumenEnviado = prediccion && (
    <section className="panel">
      <h2>Tu predicción enviada</h2>
      <div className="grid-cards">
        <article className="card">
          <h3>Marcador</h3>
          <p>
            <strong className="numero">
              {prediccion.goles_local_predicho} :{" "}
              {prediccion.goles_visitante_predicho}
            </strong>{" "}
            ({partido.equipo_local.nombre} — {partido.equipo_visitante.nombre})
          </p>
        </article>
        <article className="card">
          <h3>Goleador</h3>
          <p>{prediccion.jugador_goleador?.nombre ?? "Sin predicción"}</p>
        </article>
        <article className="card">
          <h3>Enviada</h3>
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

        <div className="duelo">
          <div className="duelo-equipo">
            <EscudoEquipo
              nombre={partido.equipo_local.nombre}
              escudoUrl={partido.equipo_local.escudo_url}
              tamano="xl"
            />
            <span className="nombre">{partido.equipo_local.nombre}</span>
            <span className="rol">Local</span>
          </div>
          <div className="duelo-marcador numero">
            {resultado ? (
              <>
                {resultado.goles_local_real} : {resultado.goles_visitante_real}
                <span>Resultado final</span>
              </>
            ) : prediccion ? (
              <>
                {prediccion.goles_local_predicho} :{" "}
                {prediccion.goles_visitante_predicho}
                <span>Tu pronóstico</span>
              </>
            ) : (
              <>
                VS
                <span>{estadoCierre.abierto ? "Sin pronóstico" : "Cerrado"}</span>
              </>
            )}
          </div>
          <div className="duelo-equipo">
            <EscudoEquipo
              nombre={partido.equipo_visitante.nombre}
              escudoUrl={partido.equipo_visitante.escudo_url}
              tamano="xl"
            />
            <span className="nombre">{partido.equipo_visitante.nombre}</span>
            <span className="rol">Visitante</span>
          </div>
        </div>

        <p style={{ textAlign: "center" }}>
          {formatearFechaLarga(partido.fecha_hora_partido)} COT
        </p>
      </header>
      {/* Sticky (.barra-cierre) para que el cierre siga visible al bajar por
          el formulario (Eslabón 5, tarea 4); el cierre lo calcula siempre el
          servidor (estadoCierre.cierre), el reloj local solo anima el
          conteo. */}
      <p className="barra-cierre" style={{ justifyContent: "center" }}>
        {estadoCierre.abierto ? (
          <CuentaRegresiva
            cierreIso={estadoCierre.cierre.toISOString()}
            etiqueta="Cierra en"
          />
        ) : (
          <span className="badge muted">Predicciones cerradas</span>
        )}
      </p>

      {estadoCierre.abierto ? (
        <>
          {resumenEnviado}
          <section className="panel">
            <h2>{prediccion ? "Editar pronóstico" : "Lanza tu pronóstico"}</h2>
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
                No enviaste predicción para este partido: 0 puntos en las
                categorías 5, 6 y 7 de este partido.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
