"use server";

import { redirect } from "next/navigation";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { parseId, parseTexto } from "@/lib/validaciones/entrada";

// HU-A02 — Autoriza una excepción de cupo (cupo 51+ o cupo adicional).
// La justificación es obligatoria: toda excepción queda en la bitácora con el
// administrador responsable, fecha y motivo (criterio de aceptación HU-A02).
export async function autorizarCupoExtra(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const usuarioId = parseId(formData.get("usuario_id"));
  const justificacion = parseTexto(formData.get("justificacion"), {
    minimo: 5,
    maximo: 500,
  });

  if (usuarioId === null) {
    redirect(`/admin/pagos?error=${encodeURIComponent("Solicitud inválida.")}`);
  }
  if (justificacion === null) {
    redirect(
      `/admin/pagos?error=${encodeURIComponent(
        "La justificación de la excepción de cupo es obligatoria (mínimo 5 caracteres, HU-A02)."
      )}`
    );
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    include: { rol: true },
  });
  if (!usuario || usuario.rol.nombre !== "participante") {
    redirect(`/admin/pagos?error=${encodeURIComponent("Participante no encontrado.")}`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({
      where: { id: usuario.id },
      data: { cupo_autorizado_extra: true },
    });

    await registrarEvento(
      {
        usuario_admin_id: admin.id,
        accion: "autorizacion_cupo_extra",
        entidad_afectada: "usuario",
        entidad_id: usuario.id,
        valor_anterior: { cupo_autorizado_extra: usuario.cupo_autorizado_extra },
        valor_nuevo: { cupo_autorizado_extra: true, justificacion },
      },
      tx
    );
  });

  redirect(
    `/admin/pagos?mensaje=${encodeURIComponent(
      `Cupo extra autorizado para ${usuario.nombre_completo}.`
    )}`
  );
}
