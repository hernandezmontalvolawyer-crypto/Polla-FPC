"use server";

import type { ResultadoAccion } from "@/actions/tipos";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { revalidarTablaPosiciones } from "@/lib/observabilidad/estado-sistema";
import { recalcularPuntajesLargoPlazo } from "@/lib/scoring/recalcular-puntajes-largo-plazo";
import { parseId } from "@/lib/validaciones/entrada";

// HU-A05 — Marca los finalistas oficiales y el campeón (cierre de la Final) y
// dispara el cálculo de las categorías 1 (25 pts) y 2 (20 pts). Editable con
// trazabilidad en la bitácora; recálculo idempotente.
export async function marcarCampeonYFinalistas(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  const admin = await requireAdmin();

  const campeonId = parseId(formData.get("campeon"));
  const finalista1Id = parseId(formData.get("finalista_1"));
  const finalista2Id = parseId(formData.get("finalista_2"));

  if (campeonId === null || finalista1Id === null || finalista2Id === null) {
    return { error: "Debes indicar campeón y los dos finalistas oficiales." };
  }
  if (finalista1Id === finalista2Id) {
    return { error: "Los dos finalistas deben ser equipos distintos." };
  }
  // Regla factual del torneo: el campeón sale de la final disputada por los
  // dos finalistas (no es la validación de coherencia de predicciones del
  // [COMPLETAR] #4 — esto es el resultado oficial).
  if (campeonId !== finalista1Id && campeonId !== finalista2Id) {
    return { error: "El campeón oficial debe ser uno de los dos finalistas oficiales." };
  }

  const existentes = await prisma.equipo.count({
    where: { id: { in: [finalista1Id, finalista2Id] } },
  });
  if (existentes !== 2) {
    return { error: "La selección incluye equipos inexistentes." };
  }

  await prisma.$transaction(async (tx) => {
    const anterior = await tx.resultadoTorneo.findUnique({ where: { id: 1 } });

    await tx.resultadoTorneo.upsert({
      where: { id: 1 },
      update: {
        campeon_equipo_id: campeonId,
        finalista_1_equipo_id: finalista1Id,
        finalista_2_equipo_id: finalista2Id,
      },
      create: {
        id: 1,
        campeon_equipo_id: campeonId,
        finalista_1_equipo_id: finalista1Id,
        finalista_2_equipo_id: finalista2Id,
      },
    });

    await registrarEvento(
      {
        usuario_admin_id: admin.id,
        accion: "marcar_campeon_finalistas",
        entidad_afectada: "resultado_torneo",
        entidad_id: 1,
        valor_anterior: anterior
          ? {
              campeon_equipo_id: anterior.campeon_equipo_id,
              finalista_1_equipo_id: anterior.finalista_1_equipo_id,
              finalista_2_equipo_id: anterior.finalista_2_equipo_id,
            }
          : undefined,
        valor_nuevo: {
          campeon_equipo_id: campeonId,
          finalista_1_equipo_id: finalista1Id,
          finalista_2_equipo_id: finalista2Id,
        },
      },
      tx
    );

    await recalcularPuntajesLargoPlazo(tx);
  });

  await revalidarTablaPosiciones();
  return { exito: true };
}
