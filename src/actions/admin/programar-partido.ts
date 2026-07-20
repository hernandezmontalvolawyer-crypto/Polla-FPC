"use server";

import { Prisma, type Fase, type Grupo } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type { ResultadoAccion } from "@/actions/tipos";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { parsearFechaHoraCot } from "@/lib/time/cot";
import { calcularHoraCierrePredicciones } from "@/lib/time/plazos";
import { parseId } from "@/lib/validaciones/entrada";

// HU-A03 — Programación de un partido del fixture oficial (27 en total).
// La fecha/hora se ingresa en hora Colombia y se almacena en UTC (D.1);
// hora_cierre_predicciones se calcula siempre en el servidor (inicio − 1 h).

// Rango de jornadas por fase (comentario del modelo `partido`). El fixture
// de la polla es de 27 partidos seleccionados: un partido por fecha/jornada
// de cada fase (en Fase II el grupo del partido elegido es descriptivo).
// La unicidad (fase, jornada) está garantizada además por la base de datos.
const JORNADAS_POR_FASE: Record<Fase, number> = {
  fase_1: 19,
  fase_2: 6,
  fase_3: 2,
};

function parseFase(valor: FormDataEntryValue | null): Fase | null {
  return valor === "fase_1" || valor === "fase_2" || valor === "fase_3"
    ? valor
    : null;
}

function parseGrupo(valor: FormDataEntryValue | null): Grupo | null {
  return valor === "A" || valor === "B" ? valor : null;
}

export async function programarPartido(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  const admin = await requireAdmin();

  const fase = parseFase(formData.get("fase"));
  if (fase === null) {
    return { error: "Selecciona la fase del partido." };
  }

  const jornada = parseId(formData.get("jornada"));
  if (
    jornada === null ||
    jornada < 1 ||
    jornada > JORNADAS_POR_FASE[fase]
  ) {
    return {
      error: `La jornada debe estar entre 1 y ${JORNADAS_POR_FASE[fase]} para la fase seleccionada.`,
    };
  }

  const grupo = parseGrupo(formData.get("grupo"));
  if (fase === "fase_2" && grupo === null) {
    return { error: "Los partidos de cuadrangulares requieren grupo (A o B)." };
  }
  if (fase !== "fase_2" && grupo !== null) {
    return { error: "El grupo solo aplica a la Fase II (cuadrangulares)." };
  }

  const equipoLocalId = parseId(formData.get("equipo_local"));
  const equipoVisitanteId = parseId(formData.get("equipo_visitante"));
  if (equipoLocalId === null || equipoVisitanteId === null) {
    return { error: "Selecciona los dos equipos del partido." };
  }
  if (equipoLocalId === equipoVisitanteId) {
    return { error: "El equipo local y el visitante deben ser distintos." };
  }

  const fechaHoraPartido = parsearFechaHoraCot(formData.get("fecha_hora"));
  if (fechaHoraPartido === null) {
    return { error: "Indica fecha y hora del partido (hora Colombia)." };
  }

  const equiposExistentes = await prisma.equipo.count({
    where: { id: { in: [equipoLocalId, equipoVisitanteId] } },
  });
  if (equiposExistentes !== 2) {
    return { error: "La selección incluye equipos inexistentes." };
  }

  // Un partido por fecha/jornada (fixture de 27). El chequeo previo produce
  // un mensaje claro; la restricción única de la BD cubre la condición de
  // carrera (el catch de P2002 más abajo).
  const ocupada = await prisma.partido.findUnique({
    where: { fase_jornada: { fase, jornada } },
    select: { id: true },
  });
  if (ocupada) {
    return {
      error:
        `Ya existe un partido programado para la jornada ${jornada} de esa fase. ` +
        "El fixture admite un solo partido por fecha/jornada: reprograma o elimina el existente.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const partido = await tx.partido.create({
        data: {
          fase,
          jornada,
          grupo,
          equipo_local_id: equipoLocalId,
          equipo_visitante_id: equipoVisitanteId,
          fecha_hora_partido: fechaHoraPartido,
          hora_cierre_predicciones:
            calcularHoraCierrePredicciones(fechaHoraPartido),
        },
      });

      await registrarEvento(
        {
          usuario_admin_id: admin.id,
          accion: "programar_partido",
          entidad_afectada: "partido",
          entidad_id: partido.id,
          valor_nuevo: {
            fase,
            jornada,
            grupo,
            equipo_local_id: equipoLocalId,
            equipo_visitante_id: equipoVisitanteId,
            fecha_hora_partido: fechaHoraPartido.toISOString(),
          },
        },
        tx
      );
    });
  } catch (error) {
    // Condición de carrera sobre la restricción única (fase, jornada): dos
    // envíos simultáneos pasan el chequeo previo, pero la BD rechaza el
    // segundo con P2002.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error:
          `Ya existe un partido programado para la jornada ${jornada} de esa fase. ` +
          "El fixture admite un solo partido por fecha/jornada.",
      };
    }
    throw error;
  }

  revalidatePath("/partidos");
  revalidatePath("/");
  return { exito: true };
}
