import { notFound } from "next/navigation";
import { FormularioResultado } from "@/components/admin/formulario-resultado";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { formatearEnCot } from "@/lib/time/cot";
import { estaAbiertoParaPrediccion } from "@/lib/time/plazos";

// El formulario depende del cierre de predicciones, que avanza con el reloj.
export const dynamic = "force-dynamic";

// HU-A04 - Ingreso manual del resultado oficial de un partido.
export default async function PaginaAdminResultado({
  params,
}: {
  params: Promise<{ partidoId: string }>;
}) {
  const { partidoId } = await params;
  const id = Number(partidoId);
  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const partido = await prisma.partido.findUnique({
    where: { id },
    include: {
      equipo_local: true,
      equipo_visitante: true,
      resultado_oficial: { include: { goleadores: true } },
    },
  });
  if (!partido) {
    notFound();
  }

  const [jugadoresLocal, jugadoresVisitante] = await Promise.all([
    prisma.jugador.findMany({
      where: { equipo_id: partido.equipo_local_id },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
    prisma.jugador.findMany({
      where: { equipo_id: partido.equipo_visitante_id },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
  ]);

  const prediccionesAbiertas = estaAbiertoParaPrediccion(
    partido.hora_cierre_predicciones
  );

  const resultadoActual = partido.resultado_oficial
    ? {
        golesLocal: partido.resultado_oficial.goles_local_real,
        golesVisitante: partido.resultado_oficial.goles_visitante_real,
        equipoGanadorId: partido.resultado_oficial.equipo_ganador_id,
        goleadores: partido.resultado_oficial.goleadores.map((gol) => ({
          jugadorId: gol.jugador_id,
          esAutogol: gol.es_autogol,
        })),
      }
    : null;

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Resultado oficial</p>
        <h1>
          {partido.equipo_local.nombre} vs {partido.equipo_visitante.nombre}
        </h1>
        <p>
          {etiquetaFase(partido.fase)} · Jornada {partido.jornada}
          {partido.grupo ? ` (${partido.grupo})` : ""} · Inicio:{" "}
          {formatearEnCot(partido.fecha_hora_partido)} COT
        </p>
        <p>
          Al guardar un resultado se recalculan los puntajes y se registra la
          auditoría correspondiente.
        </p>
      </header>
      <section className="panel">
        {prediccionesAbiertas ? (
          // HU-A04: el resultado solo se ingresa con las predicciones cerradas
          // (la Server Action aplica el mismo bloqueo del lado vinculante).
          <p role="status">
            Las predicciones de este partido siguen abiertas hasta{" "}
            {formatearEnCot(partido.hora_cierre_predicciones)} COT. El
            resultado oficial podrá ingresarse después del cierre.
          </p>
        ) : (
          <FormularioResultado
            partidoId={partido.id}
            fase={partido.fase}
            equipoLocal={{
              id: partido.equipo_local.id,
              nombre: partido.equipo_local.nombre,
            }}
            equipoVisitante={{
              id: partido.equipo_visitante.id,
              nombre: partido.equipo_visitante.nombre,
            }}
            jugadoresLocal={jugadoresLocal}
            jugadoresVisitante={jugadoresVisitante}
            resultadoActual={resultadoActual}
          />
        )}
      </section>
    </main>
  );
}
