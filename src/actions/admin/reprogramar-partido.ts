"use server";

import { revalidatePath } from "next/cache";
import type { ResultadoAccion } from "@/actions/tipos";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { parsearFechaHoraCot } from "@/lib/time/cot";
import { calcularHoraCierrePredicciones } from "@/lib/time/plazos";
import { parseId } from "@/lib/validaciones/entrada";

// HU-A03 — Reprogramación de fecha/hora de un partido (aplazamientos).
// Recalcula hora_cierre_predicciones en el servidor (inicio − 1 h): si el
// partido se pospone, las predicciones vuelven a abrirse solas; si se
// adelanta, el cierre se adelanta con él. Con resultado oficial cargado el
// partido ya no es reprogramable.
export async function reprogramarPartido(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  const admin = await requireAdmin();

  const partidoId = parseId(formData.get("partido_id"));
  if (partidoId === null) {
    return { error: "Partido inválido." };
  }

  const nuevaFechaHora = parsearFechaHoraCot(formData.get("fecha_hora"));
  if (nuevaFechaHora === null) {
    return { error: "Indica la nueva fecha y hora (hora Colombia)." };
  }

  const partido = await prisma.partido.findUnique({
    where: { id: partidoId },
    include: { resultado_oficial: true },
  });
  if (!partido) {
    return { error: "El partido no existe." };
  }
  if (partido.resultado_oficial) {
    return {
      error:
        "Este partido ya tiene resultado oficial cargado; no puede reprogramarse (HU-A03).",
    };
  }
  if (partido.fecha_hora_partido.getTime() === nuevaFechaHora.getTime()) {
    return { error: "La nueva fecha y hora es igual a la actual." };
  }

  const nuevoCierre = calcularHoraCierrePredicciones(nuevaFechaHora);

  await prisma.$transaction(async (tx) => {
    await tx.partido.update({
      where: { id: partido.id },
      data: {
        fecha_hora_partido: nuevaFechaHora,
        hora_cierre_predicciones: nuevoCierre,
      },
    });

    await registrarEvento(
      {
        usuario_admin_id: admin.id,
        accion: "reprogramar_partido",
        entidad_afectada: "partido",
        entidad_id: partido.id,
        valor_anterior: {
          fecha_hora_partido: partido.fecha_hora_partido.toISOString(),
          hora_cierre_predicciones:
            partido.hora_cierre_predicciones.toISOString(),
        },
        valor_nuevo: {
          fecha_hora_partido: nuevaFechaHora.toISOString(),
          hora_cierre_predicciones: nuevoCierre.toISOString(),
        },
      },
      tx
    );
  });

  revalidatePath("/partidos");
  revalidatePath("/");
  return { exito: true };
}
