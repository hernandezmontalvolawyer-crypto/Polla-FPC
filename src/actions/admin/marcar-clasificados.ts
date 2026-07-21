"use server";

import type { ResultadoAccion } from "@/actions/tipos";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { revalidarTablaPosiciones } from "@/lib/observabilidad/estado-sistema";
import { recalcularPuntajesLargoPlazo } from "@/lib/scoring/recalcular-puntajes-largo-plazo";
import { parseId } from "@/lib/validaciones/entrada";

// HU-A05 — Marca los 8 clasificados oficiales a cuadrangulares (cierre de la
// Fase I) y dispara el cálculo de la categoría 3 (10 pts por acierto) para
// todos los participantes con predicción inicial enviada. Editable con
// trazabilidad: cada marcación queda en la bitácora con el conjunto anterior
// y el nuevo, y el recálculo es idempotente.
export async function marcarClasificados(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  const admin = await requireAdmin();

  const clasificadosIds = formData
    .getAll("clasificados")
    .map(parseId)
    .filter((id): id is number => id !== null);

  const unicos = new Set(clasificadosIds);
  if (clasificadosIds.length !== 8 || unicos.size !== 8) {
    return {
      error:
        "Debes marcar exactamente 8 equipos distintos como clasificados oficiales (HU-A05).",
    };
  }

  const existentes = await prisma.equipo.count({
    where: { id: { in: clasificadosIds } },
  });
  if (existentes !== 8) {
    return { error: "La selección incluye equipos inexistentes." };
  }

  await prisma.$transaction(async (tx) => {
    const anteriores = await tx.clasificadoOficial.findMany();

    await tx.clasificadoOficial.deleteMany({});
    await tx.clasificadoOficial.createMany({
      data: clasificadosIds.map((equipoId) => ({ equipo_id: equipoId })),
    });

    await registrarEvento(
      {
        usuario_admin_id: admin.id,
        accion: "marcar_clasificados",
        entidad_afectada: "clasificado_oficial",
        entidad_id: 1,
        valor_anterior: { equipos: anteriores.map((c) => c.equipo_id) },
        valor_nuevo: { equipos: clasificadosIds },
      },
      tx
    );

    await recalcularPuntajesLargoPlazo(tx);
  });

  await revalidarTablaPosiciones();
  return { exito: true };
}
