"use server";

import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { revalidarTablaPosiciones } from "@/lib/observabilidad/estado-sistema";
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

  const ahora = ahoraUtc();
  const pagoExistente = usuario.pagos[0] ?? null;
  const esValidado = decision === "validado";

  try {
    await prisma.$transaction(async (tx) => {
      // D.3: máximo 50 participantes activos, salvo excepción auditada
      // (HU-A02). La consulta queda dentro de una transacción serializable
      // para que dos validaciones concurrentes no habiliten un cupo 51.
      if (esValidado && !usuario.cupo_autorizado_extra) {
        const activos = await tx.usuario.count({
          where: { activo: true, id: { not: usuario.id } },
        });
        if (activos >= 50) {
          throw new Error("CUPO_ACTIVO_COMPLETO");
        }
      }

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
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "CUPO_ACTIVO_COMPLETO") {
      redirect(
        `/admin/pagos?error=${encodeURIComponent(
          "Cupo máximo de 50 participantes activos alcanzado (D.3). Autoriza cupo extra para este participante antes de validar su pago."
        )}`
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      redirect(
        `/admin/pagos?error=${encodeURIComponent(
          "Otra validación se procesó al mismo tiempo. Revisa el estado y vuelve a intentarlo."
        )}`
      );
    }
    throw error;
  }

  await revalidarTablaPosiciones();
  redirect(
    `/admin/pagos?mensaje=${encodeURIComponent(
      `Pago de ${usuario.nombre_completo} marcado como ${decision}.`
    )}`
  );
}
