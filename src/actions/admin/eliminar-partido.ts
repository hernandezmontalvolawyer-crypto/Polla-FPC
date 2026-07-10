"use server";

import { revalidatePath } from "next/cache";
import type { ResultadoAccion } from "@/actions/tipos";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { parseId } from "@/lib/validaciones/entrada";

// HU-A03 — Eliminación de un partido programado por error. Solo procede si
// nadie ha predicho sobre él y no tiene resultado oficial: con datos de
// participantes asociados la corrección es reprogramar, nunca borrar.
export async function eliminarPartido(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  const admin = await requireAdmin();

  const partidoId = parseId(formData.get("partido_id"));
  if (partidoId === null) {
    return { error: "Partido inválido." };
  }

  const partido = await prisma.partido.findUnique({
    where: { id: partidoId },
    include: {
      resultado_oficial: true,
      _count: { select: { predicciones: true, puntajes: true } },
    },
  });
  if (!partido) {
    return { error: "El partido no existe." };
  }
  if (
    partido.resultado_oficial ||
    partido._count.predicciones > 0 ||
    partido._count.puntajes > 0
  ) {
    return {
      error:
        "El partido tiene predicciones, puntajes o resultado asociados; reprográmalo en lugar de eliminarlo.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.partido.delete({ where: { id: partido.id } });

    await registrarEvento(
      {
        usuario_admin_id: admin.id,
        accion: "eliminar_partido",
        entidad_afectada: "partido",
        entidad_id: partido.id,
        valor_anterior: {
          fase: partido.fase,
          jornada: partido.jornada,
          grupo: partido.grupo,
          equipo_local_id: partido.equipo_local_id,
          equipo_visitante_id: partido.equipo_visitante_id,
          fecha_hora_partido: partido.fecha_hora_partido.toISOString(),
        },
      },
      tx
    );
  });

  revalidatePath("/partidos");
  revalidatePath("/");
  return { exito: true };
}
