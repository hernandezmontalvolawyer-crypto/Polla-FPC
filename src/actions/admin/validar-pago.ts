"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { recalcularFondoPremios } from "@/lib/scoring/recalcular-fondo-premios";
import { ahoraUtc } from "@/lib/time/cot";
import { parseId } from "@/lib/validaciones/entrada";

// HU-A02 — Validación/rechazo del pago de inscripción de un participante.
// Al validar: el registro pasa a activo (cupo ocupado) y se recalcula el
// fondo de premios (D.7). Al rechazar: "inscripción no confirmada".
// El cupo máximo de 50 activos (D.3) se exige aquí, salvo cupo_autorizado_extra.
export async function validarPago(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const usuarioId = parseId(formData.get("usuario_id"));
  const decision = formData.get("decision");

  if (usuarioId === null || (decision !== "validado" && decision !== "rechazado")) {
    redirect(`/admin/pagos?error=${encodeURIComponent("Solicitud inválida.")}`);
  }

  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    include: { rol: true, pagos: { orderBy: { id: "desc" }, take: 1 } },
  });
  if (!usuario || usuario.rol.nombre !== "participante") {
    redirect(`/admin/pagos?error=${encodeURIComponent("Participante no encontrado.")}`);
  }

  // D.3: máximo 50 participantes activos, salvo excepción auditada (HU-A02).
  if (decision === "validado" && !usuario.cupo_autorizado_extra) {
    const activos = await prisma.usuario.count({
      where: { activo: true, id: { not: usuario.id } },
    });
    if (activos >= 50) {
      redirect(
        `/admin/pagos?error=${encodeURIComponent(
          "Cupo máximo de 50 participantes activos alcanzado (D.3). Autoriza cupo extra para este participante antes de validar su pago."
        )}`
      );
    }
  }

  const ahora = ahoraUtc();
  const pagoExistente = usuario.pagos[0] ?? null;
  const esValidado = decision === "validado";

  await prisma.$transaction(async (tx) => {
    const pago = pagoExistente
      ? await tx.pago.update({
          where: { id: pagoExistente.id },
          data: {
            estado: decision,
            fecha_pago: pagoExistente.fecha_pago ?? (esValidado ? ahora : null),
            validado_por_usuario_id: admin.id,
            fecha_validacion: ahora,
          },
        })
      : await tx.pago.create({
          data: {
            usuario_id: usuario.id,
            estado: decision,
            fecha_pago: esValidado ? ahora : null,
            validado_por_usuario_id: admin.id,
            fecha_validacion: ahora,
          },
        });

    await tx.usuario.update({
      where: { id: usuario.id },
      data: { estado_pago: decision, activo: esValidado },
    });

    await registrarEvento(
      {
        usuario_admin_id: admin.id,
        accion: "validacion_pago",
        entidad_afectada: "pago",
        entidad_id: pago.id,
        valor_anterior: {
          estado: pagoExistente?.estado ?? "pendiente",
          usuario_activo: usuario.activo,
        },
        valor_nuevo: { estado: decision, usuario_activo: esValidado },
      },
      tx
    );

    // D.7: el fondo de premios se recalcula con cada cambio de pagos
    // validados y queda una instantánea con fecha para transparencia.
    await recalcularFondoPremios(tx);
  });

  revalidatePath("/tabla-posiciones");
  redirect(
    `/admin/pagos?mensaje=${encodeURIComponent(
      `Pago de ${usuario.nombre_completo} marcado como ${decision}.`
    )}`
  );
}
