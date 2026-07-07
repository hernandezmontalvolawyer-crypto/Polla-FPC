import { FormularioPrediccionInicial } from "@/components/formularios-prediccion/formulario-prediccion-inicial";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { formatearEnCot } from "@/lib/time/cot";
import { obtenerEstadoPrediccionInicial } from "@/lib/validaciones/cierre-formulario";

// HU-P03 — Predicción inicial. El estado abierto/cerrado se evalúa en el
// servidor en cada petición (por eso force-dynamic): la página nunca sirve
// una versión cacheada con el formulario abierto después del cierre.
export const dynamic = "force-dynamic";

export default async function PaginaPrediccionInicial() {
  const usuario = await getParticipanteActual();

  const [estadoCierre, equipos, prediccion] = await Promise.all([
    obtenerEstadoPrediccionInicial(),
    prisma.equipo.findMany({ orderBy: { nombre: "asc" } }),
    prisma.prediccionInicial.findUnique({
      where: { usuario_id: usuario.id },
      include: {
        campeon: true,
        finalista_1: true,
        finalista_2: true,
        clasificados: { include: { equipo: true } },
      },
    }),
  ]);

  const resumenEnviado = prediccion?.estado === "enviada" && (
    <section>
      <h2>Tu predicción enviada</h2>
      <p>
        Enviada el{" "}
        <strong>
          {prediccion.timestamp_envio
            ? `${formatearEnCot(prediccion.timestamp_envio)} COT`
            : "—"}
        </strong>{" "}
        (este timestamp es tu criterio de desempate, D.6).
      </p>
      <ul>
        <li>Campeón: {prediccion.campeon?.nombre ?? "—"}</li>
        <li>
          Finalistas: {prediccion.finalista_1?.nombre ?? "—"} y{" "}
          {prediccion.finalista_2?.nombre ?? "—"}
        </li>
        <li>
          Clasificados:{" "}
          {prediccion.clasificados.map((c) => c.equipo.nombre).join(", ")}
        </li>
      </ul>
    </section>
  );

  if (!estadoCierre.abierto) {
    return (
      <main>
        <h1>Predicción inicial</h1>
        <p role="alert">{estadoCierre.motivo}</p>
        {resumenEnviado || (
          <p>
            No enviaste predicción inicial
            {estadoCierre.cierre
              ? ": quedas con 0 puntos en las categorías 1, 2 y 3 (HU-P03)"
              : ""}
            .
          </p>
        )}
      </main>
    );
  }

  return (
    <main>
      <h1>Predicción inicial</h1>
      <p>
        Formulario abierto hasta el{" "}
        <strong>{formatearEnCot(estadoCierre.cierre)} COT</strong> (24 horas
        antes del inicio de la Fecha 1). El cierre se calcula con la hora del
        servidor: cambiar la hora de tu dispositivo no lo altera.
      </p>
      {resumenEnviado}
      <FormularioPrediccionInicial
        equipos={equipos.map((e) => ({ id: e.id, nombre: e.nombre }))}
        prediccionActual={
          prediccion
            ? {
                campeonId: prediccion.campeon_equipo_id,
                finalista1Id: prediccion.finalista_1_equipo_id,
                finalista2Id: prediccion.finalista_2_equipo_id,
                clasificadosIds: prediccion.clasificados.map(
                  (c) => c.equipo_id
                ),
              }
            : null
        }
      />
    </main>
  );
}
