"use server";

import type { ResultadoAccion } from "@/actions/tipos";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { VERSION_AVISO_DATOS, VERSION_REGLAMENTO } from "@/lib/legal/version-reglamento";
import { ahoraUtc, formatearEnCot } from "@/lib/time/cot";
import {
  estaAbiertaInscripcion,
  FECHA_LIMITE_INSCRIPCION_UTC,
} from "@/lib/time/plazos";
import { CUPO_MAXIMO } from "@/lib/validaciones/cupos";
import { parseTexto } from "@/lib/validaciones/entrada";

// HU-P01 — Autorregistro de participante. Pública (sin sesión): el
// participante se registra, luego paga y el administrador valida (HU-A02).
// Todas las reglas se validan en el servidor:
//   - Fecha límite de inscripción (D.3, reloj del servidor).
//   - Un cupo por registro — unicidad por correo ([COMPLETAR] #1 del PRD,
//     criterio confirmado 2026-07-11).
//   - Rechazo del registro 51+ (HU-P01): las excepciones las registra el
//     administrador desde su panel (autorización expresa).
//   - Aceptación explícita del reglamento y del aviso de tratamiento de
//     datos (Eslabón 2): el checkbox deshabilitado/oculto en el cliente es
//     solo cortesía — esta comprobación en el servidor es la que de verdad
//     bloquea un registro sin aceptación, incluida una petición manipulada.
export async function registrarUsuario(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  if (!estaAbiertaInscripcion()) {
    return {
      error:
        `Las inscripciones cerraron el ${formatearEnCot(FECHA_LIMITE_INSCRIPCION_UTC)} (COT). ` +
        "No se admiten registros posteriores (D.3).",
    };
  }

  const nombre = parseTexto(formData.get("nombre"), { minimo: 3, maximo: 120 });
  const correoCrudo = parseTexto(formData.get("correo"), {
    minimo: 5,
    maximo: 254,
  });
  const telefono = parseTexto(formData.get("telefono"), {
    minimo: 7,
    maximo: 20,
  });
  const documento = parseTexto(formData.get("documento"), {
    minimo: 5,
    maximo: 20,
  });

  if (nombre === null) {
    return { error: "El nombre completo es obligatorio (mínimo 3 caracteres)." };
  }
  const correo = correoCrudo?.toLowerCase() ?? null;
  if (correo === null || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    return { error: "Debes indicar un correo válido: es tu medio de acceso (magic link)." };
  }

  const aceptaTerminos = formData.get("acepta_terminos");
  if (aceptaTerminos !== "on") {
    return {
      error:
        "Debes aceptar el reglamento y el aviso de tratamiento de datos personales para registrarte.",
    };
  }
  const terminosAceptadosEn = ahoraUtc();

  try {
    await prisma.$transaction(
      async (tx) => {
        // Un cupo por registro (D.3) — unicidad provisional por correo.
        const existente = await tx.usuario.findUnique({ where: { correo } });
        if (existente) {
          throw new Error("CORREO_DUPLICADO");
        }

        // HU-P01: el sistema rechaza el registro 51 en adelante, salvo
        // autorización expresa del administrador. El aislamiento serializable
        // evita que dos autorregistros concurrentes ocupen el cupo 51.
        const registrados = await tx.usuario.count({
          where: { rol: { nombre: "participante" } },
        });
        if (registrados >= CUPO_MAXIMO) {
          throw new Error("CUPO_COMPLETO");
        }

        await tx.usuario.create({
          data: {
            nombre_completo: nombre,
            correo,
            telefono,
            documento_identidad: documento,
            estado_pago: "pendiente",
            activo: false,
            reglamento_version_aceptada: VERSION_REGLAMENTO,
            aviso_datos_version_aceptada: VERSION_AVISO_DATOS,
            terminos_aceptados_en: terminosAceptadosEn,
            rol: {
              connectOrCreate: {
                where: { nombre: "participante" },
                create: { nombre: "participante" },
              },
            },
            // El registro queda "pendiente de validación de pago" (HU-P01).
            pagos: { create: { estado: "pendiente" } },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "CORREO_DUPLICADO") {
      return {
        error:
          "Ya existe un registro con ese correo. Si crees que es un error, contacta al administrador.",
      };
    }
    if (error instanceof Error && error.message === "CUPO_COMPLETO") {
      return {
        error:
          `El cupo de ${CUPO_MAXIMO} participantes está completo (D.3). ` +
          "Contacta al administrador si necesitas una excepción autorizada.",
      };
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return {
        error:
          "Hubo otra inscripción al mismo tiempo. Intenta registrarte nuevamente.",
      };
    }
    throw error;
  }

  return { exito: true };
}
