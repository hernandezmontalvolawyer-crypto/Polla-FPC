"use server";

import type { ResultadoAccion } from "@/actions/tipos";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { ahoraUtc } from "@/lib/time/cot";
import { obtenerEstadoPrediccionInicial } from "@/lib/validaciones/cierre-formulario";

// HU-P03 — Envío/edición de la predicción inicial (Campeón, Finalistas y
// 8 Clasificados a cuadrangulares). Única vía de escritura sobre
// prediccion_inicial / prediccion_clasificado: toda petición — incluida una
// llamada directa al endpoint de la Server Action — pasa por estas
// validaciones en el servidor.

function parseId(valor: FormDataEntryValue | null): number | null {
  if (typeof valor !== "string" || !/^\d+$/.test(valor)) {
    return null;
  }
  return Number.parseInt(valor, 10);
}

export async function enviarPrediccionInicial(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  const usuario = await getParticipanteActual();

  // ── Bloqueo temporal (D.1 / D.2 / HU-P03) ────────────────────────────────
  // El formulario cierra 24 h antes de la Fecha 1, evaluado con el reloj del
  // servidor. Deshabilitar el formulario en el cliente es solo cortesía:
  // esta comprobación es la que impide el envío tardío, también ante
  // peticiones manipuladas (reloj o zona horaria del dispositivo cambiados,
  // requests directos, etc.).
  const estadoCierre = await obtenerEstadoPrediccionInicial();
  if (!estadoCierre.abierto) {
    return { error: estadoCierre.motivo };
  }

  // ── Lectura y saneamiento de la entrada ──────────────────────────────────
  const campeonId = parseId(formData.get("campeon"));
  const finalista1Id = parseId(formData.get("finalista_1"));
  const finalista2Id = parseId(formData.get("finalista_2"));
  const clasificadosIds = formData
    .getAll("clasificados")
    .map(parseId)
    .filter((id): id is number => id !== null);

  if (campeonId === null || finalista1Id === null || finalista2Id === null) {
    return {
      error:
        "Debes seleccionar campeón y los dos finalistas (categorías 1 y 2).",
    };
  }

  // ── Integridad de la predicción inicial (D.4) ────────────────────────────
  // Finalistas: exactamente 2 equipos distintos. No hay puntaje parcial en la
  // categoría 2, pero la selección debe ser un par válido.
  if (finalista1Id === finalista2Id) {
    return { error: "Los dos finalistas deben ser equipos distintos (D.4)." };
  }

  // Clasificados: exactamente 8 equipos, sin repetición.
  const clasificadosUnicos = new Set(clasificadosIds);
  if (
    clasificadosIds.length !== 8 ||
    clasificadosUnicos.size !== 8
  ) {
    return {
      error:
        "Debes seleccionar exactamente 8 equipos distintos como clasificados a cuadrangulares (D.4).",
    };
  }

  // Todos los IDs referenciados deben existir en `equipo` (integridad
  // referencial validada antes de escribir, además de las FK).
  const idsReferenciados = [
    ...new Set([campeonId, finalista1Id, finalista2Id, ...clasificadosIds]),
  ];
  const equiposExistentes = await prisma.equipo.count({
    where: { id: { in: idsReferenciados } },
  });
  if (equiposExistentes !== idsReferenciados.length) {
    return { error: "La selección incluye equipos inexistentes." };
  }

  // Nota [COMPLETAR] #4 del PRD: no se exige coherencia interna entre
  // campeón, finalistas y clasificados (p. ej. que el campeón esté entre los
  // finalistas). Si se decide exigirla, esta es la sección donde agregarla.

  // ── Escritura atómica + timestamp de desempate ───────────────────────────
  // El timestamp de envío se registra con el reloj del servidor (UTC, con
  // precisión de milisegundos) y es el criterio de desempate de la tabla
  // general (D.6). Cada edición dentro del plazo actualiza el timestamp: la
  // predicción que compite es la última enviada.
  const timestampEnvio = ahoraUtc();

  await prisma.$transaction(async (tx) => {
    const prediccion = await tx.prediccionInicial.upsert({
      where: { usuario_id: usuario.id },
      update: {
        campeon_equipo_id: campeonId,
        finalista_1_equipo_id: finalista1Id,
        finalista_2_equipo_id: finalista2Id,
        timestamp_envio: timestampEnvio,
        estado: "enviada",
      },
      create: {
        usuario_id: usuario.id,
        campeon_equipo_id: campeonId,
        finalista_1_equipo_id: finalista1Id,
        finalista_2_equipo_id: finalista2Id,
        timestamp_envio: timestampEnvio,
        estado: "enviada",
      },
    });

    // Reemplazo completo del conjunto de clasificados (tabla puente).
    await tx.prediccionClasificado.deleteMany({
      where: { prediccion_inicial_id: prediccion.id },
    });
    await tx.prediccionClasificado.createMany({
      data: clasificadosIds.map((equipoId) => ({
        prediccion_inicial_id: prediccion.id,
        equipo_id: equipoId,
      })),
    });
  });

  return { exito: true };
}
