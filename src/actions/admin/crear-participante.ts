"use server";

import { redirect } from "next/navigation";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { parseTexto } from "@/lib/validaciones/entrada";

// Registro de participantes por el administrador (gestión de inscripciones).
// Provisional mientras se implementa el autorregistro HU-P01: el registro
// creado por el administrador equivale a una inscripción autorizada por él
// (por eso no aplica aquí el rechazo automático del registro 51+ de HU-P01;
// el cupo D.3 se exige al VALIDAR el pago). El participante queda en estado
// "pendiente de validación de pago" con su pago asociado.
export async function crearParticipante(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const nombre = parseTexto(formData.get("nombre"), { minimo: 3, maximo: 120 });
  const correoCrudo = parseTexto(formData.get("correo"), { minimo: 5, maximo: 254 });
  const telefono = parseTexto(formData.get("telefono"), { minimo: 7, maximo: 20 });

  if (nombre === null) {
    redirect(`/admin/pagos?error=${encodeURIComponent("Nombre inválido (mínimo 3 caracteres).")}`);
  }
  const correo = correoCrudo?.toLowerCase() ?? null;
  if (correo === null || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    redirect(`/admin/pagos?error=${encodeURIComponent("Correo inválido.")}`);
  }

  // Unicidad por correo ([COMPLETAR] #1 del PRD, criterio confirmado 2026-07-11).
  const existente = await prisma.usuario.findUnique({ where: { correo } });
  if (existente) {
    redirect(
      `/admin/pagos?error=${encodeURIComponent(
        `Ya existe un registro con el correo ${correo} (un cupo por registro, D.3).`
      )}`
    );
  }

  await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.create({
      data: {
        nombre_completo: nombre,
        correo,
        telefono,
        estado_pago: "pendiente",
        activo: false,
        rol: {
          connectOrCreate: {
            where: { nombre: "participante" },
            create: { nombre: "participante" },
          },
        },
        pagos: { create: { estado: "pendiente" } },
      },
    });

    await registrarEvento(
      {
        usuario_admin_id: admin.id,
        accion: "registro_participante_admin",
        entidad_afectada: "usuario",
        entidad_id: usuario.id,
        valor_nuevo: { nombre_completo: nombre, correo },
      },
      tx
    );
  });

  redirect(
    `/admin/pagos?mensaje=${encodeURIComponent(
      `Participante ${nombre} registrado, pendiente de validación de pago.`
    )}`
  );
}
