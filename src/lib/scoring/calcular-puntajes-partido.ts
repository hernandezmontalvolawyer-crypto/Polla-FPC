import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { calcularPuntosGanador } from "./categoria-ganador";
import { calcularPuntosGoleador } from "./categoria-goleador";
import { calcularPuntosResultadoExacto } from "./categoria-resultado-exacto";
import { ahoraUtc } from "@/lib/time/cot";

type ClienteDb = PrismaClient | Prisma.TransactionClient;

// Orquestador del cálculo de puntajes de un partido (HU-A04): al guardar (o
// editar) un resultado oficial, recalcula las categorías 5, 6 y 7 para todos
// los participantes con predicción enviada en ese partido.
//
// Idempotencia: se BORRAN los puntajes previos de esas tres categorías para
// el partido y se insertan los recalculados, en la misma transacción del
// llamador. Recalcular dos veces el mismo resultado produce exactamente las
// mismas filas (D.8: una edición dispara recálculo, evento idempotente).
// Se persisten también las filas de 0 puntos: el desglose por categoría queda
// completo y verificable a mano por el administrador.
export async function recalcularPuntajesPartido(
  partidoId: number,
  db: ClienteDb = prisma
): Promise<{ prediccionesEvaluadas: number }> {
  const partido = await db.partido.findUnique({
    where: { id: partidoId },
    include: {
      resultado_oficial: { include: { goleadores: true } },
      predicciones: { where: { estado: "enviada" } },
    },
  });

  if (!partido?.resultado_oficial) {
    throw new Error(
      `No existe resultado oficial para el partido ${partidoId}: no hay nada que calcular.`
    );
  }

  const resultado = partido.resultado_oficial;
  const marcadorReal = {
    golesLocal: resultado.goles_local_real,
    golesVisitante: resultado.goles_visitante_real,
  };
  const timestampCalculo = ahoraUtc();

  await db.puntaje.deleteMany({
    where: {
      partido_id: partidoId,
      categoria: { in: ["resultado_exacto", "ganador_partido", "goleador"] },
    },
  });

  const filas: Prisma.PuntajeCreateManyInput[] = partido.predicciones.flatMap(
    (prediccion) => {
      const marcadorPredicho = {
        golesLocal: prediccion.goles_local_predicho,
        golesVisitante: prediccion.goles_visitante_predicho,
      };

      return [
        {
          usuario_id: prediccion.usuario_id,
          categoria: "resultado_exacto" as const,
          partido_id: partidoId,
          puntos_obtenidos: calcularPuntosResultadoExacto(
            marcadorPredicho,
            marcadorReal
          ),
          timestamp_calculo: timestampCalculo,
        },
        {
          usuario_id: prediccion.usuario_id,
          categoria: "ganador_partido" as const,
          partido_id: partidoId,
          puntos_obtenidos: calcularPuntosGanador({
            prediccion: marcadorPredicho,
            real: marcadorReal,
            equipoGanadorOficialId: resultado.equipo_ganador_id,
            equipoLocalId: partido.equipo_local_id,
            equipoVisitanteId: partido.equipo_visitante_id,
          }),
          timestamp_calculo: timestampCalculo,
        },
        {
          usuario_id: prediccion.usuario_id,
          categoria: "goleador" as const,
          partido_id: partidoId,
          puntos_obtenidos: calcularPuntosGoleador(
            prediccion.jugador_goleador_predicho_id,
            resultado.goleadores
          ),
          timestamp_calculo: timestampCalculo,
        },
      ];
    }
  );

  if (filas.length > 0) {
    await db.puntaje.createMany({ data: filas });
  }

  return { prediccionesEvaluadas: partido.predicciones.length };
}
