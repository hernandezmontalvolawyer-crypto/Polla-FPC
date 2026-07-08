import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { calcularPuntosCampeon } from "./categoria-campeon";
import { calcularPuntosClasificados } from "./categoria-clasificados";
import { calcularPuntosFinalistas } from "./categoria-finalistas";
import { ahoraUtc } from "@/lib/time/cot";

type ClienteDb = PrismaClient | Prisma.TransactionClient;

// Recalcula las categorías de largo plazo (HU-A05) para todos los
// participantes con predicción inicial enviada, según los hitos que el
// administrador haya marcado como definidos:
//   - clasificado_oficial (8 equipos)      → categoría 3 (10 pts c/u)
//   - resultado_torneo.finalista_1/2       → categoría 2 (20 pts, par exacto)
//   - resultado_torneo.campeon             → categoría 1 (25 pts)
//
// Idempotente: por cada hito definido borra los puntajes previos de su
// categoría (partido_id null) y los reinserta. Los hitos aún no definidos no
// se tocan. Se persisten filas de 0 puntos para un desglose verificable.
export async function recalcularPuntajesLargoPlazo(
  db: ClienteDb = prisma
): Promise<void> {
  const [hitos, clasificadosOficiales, predicciones] = await Promise.all([
    db.resultadoTorneo.findUnique({ where: { id: 1 } }),
    db.clasificadoOficial.findMany(),
    db.prediccionInicial.findMany({
      where: { estado: "enviada" },
      include: { clasificados: true },
    }),
  ]);

  const timestampCalculo = ahoraUtc();
  const categoriasARecalcular: Prisma.PuntajeCreateManyInput[] = [];
  const categoriasDefinidas: ("campeon" | "finalistas" | "clasificados_cuadrangulares")[] = [];

  // Categoría 3 — requiere los 8 clasificados oficiales marcados.
  if (clasificadosOficiales.length === 8) {
    categoriasDefinidas.push("clasificados_cuadrangulares");
    const oficialesIds = clasificadosOficiales.map((c) => c.equipo_id);
    for (const prediccion of predicciones) {
      categoriasARecalcular.push({
        usuario_id: prediccion.usuario_id,
        categoria: "clasificados_cuadrangulares",
        partido_id: null,
        puntos_obtenidos: calcularPuntosClasificados(
          prediccion.clasificados.map((c) => c.equipo_id),
          oficialesIds
        ),
        timestamp_calculo: timestampCalculo,
      });
    }
  }

  // Categoría 2 — requiere ambos finalistas oficiales.
  if (hitos?.finalista_1_equipo_id && hitos.finalista_2_equipo_id) {
    categoriasDefinidas.push("finalistas");
    for (const prediccion of predicciones) {
      categoriasARecalcular.push({
        usuario_id: prediccion.usuario_id,
        categoria: "finalistas",
        partido_id: null,
        puntos_obtenidos: calcularPuntosFinalistas(
          {
            finalista1Id: prediccion.finalista_1_equipo_id,
            finalista2Id: prediccion.finalista_2_equipo_id,
          },
          {
            finalista1Id: hitos.finalista_1_equipo_id,
            finalista2Id: hitos.finalista_2_equipo_id,
          }
        ),
        timestamp_calculo: timestampCalculo,
      });
    }
  }

  // Categoría 1 — requiere el campeón oficial.
  if (hitos?.campeon_equipo_id) {
    categoriasDefinidas.push("campeon");
    for (const prediccion of predicciones) {
      categoriasARecalcular.push({
        usuario_id: prediccion.usuario_id,
        categoria: "campeon",
        partido_id: null,
        puntos_obtenidos: calcularPuntosCampeon(
          prediccion.campeon_equipo_id,
          hitos.campeon_equipo_id
        ),
        timestamp_calculo: timestampCalculo,
      });
    }
  }

  if (categoriasDefinidas.length > 0) {
    await db.puntaje.deleteMany({
      where: { partido_id: null, categoria: { in: categoriasDefinidas } },
    });
  }
  if (categoriasARecalcular.length > 0) {
    await db.puntaje.createMany({ data: categoriasARecalcular });
  }
}
