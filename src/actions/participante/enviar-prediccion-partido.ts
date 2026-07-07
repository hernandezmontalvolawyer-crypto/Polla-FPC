"use server";

import type { ResultadoAccion } from "@/actions/tipos";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { ahoraUtc } from "@/lib/time/cot";
import { obtenerEstadoPrediccionPartido } from "@/lib/validaciones/cierre-formulario";

// HU-P04 — Envío/edición de la predicción de un partido (marcador exacto y
// goleador; el "ganador/empate" de la categoría 6 se deriva del marcador
// predicho). Única vía de escritura sobre prediccion_partido: toda petición
// pasa por estas validaciones en el servidor.

function parseId(valor: FormDataEntryValue | null): number | null {
  if (typeof valor !== "string" || !/^\d+$/.test(valor)) {
    return null;
  }
  return Number.parseInt(valor, 10);
}

// Goles: entero 0–99. El límite superior es una cota de sanidad de entrada,
// no una regla de negocio.
function parseGoles(valor: FormDataEntryValue | null): number | null {
  if (typeof valor !== "string" || !/^\d{1,2}$/.test(valor)) {
    return null;
  }
  return Number.parseInt(valor, 10);
}

export async function enviarPrediccionPartido(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  const usuario = await getParticipanteActual();

  const partidoId = parseId(formData.get("partido_id"));
  if (partidoId === null) {
    return { error: "Partido inválido." };
  }

  const partido = await prisma.partido.findUnique({
    where: { id: partidoId },
  });
  if (!partido) {
    return { error: "El partido no existe." };
  }

  // ── Bloqueo temporal (D.1 / D.2 / HU-P04) ────────────────────────────────
  // Cada partido cierra 1 hora antes de su inicio (hora_cierre_predicciones),
  // evaluado con el reloj del servidor inmediatamente antes de escribir.
  // Manipular la hora o la zona horaria del navegador no tiene efecto: el
  // cliente nunca aporta la hora de referencia. El cierre de este partido no
  // afecta la disponibilidad de los demás (D.2).
  const estadoCierre = obtenerEstadoPrediccionPartido(partido);
  if (!estadoCierre.abierto) {
    return { error: estadoCierre.motivo };
  }

  // ── Marcador exacto (categorías 5 y 6) ───────────────────────────────────
  const golesLocal = parseGoles(formData.get("goles_local"));
  const golesVisitante = parseGoles(formData.get("goles_visitante"));
  if (golesLocal === null || golesVisitante === null) {
    return {
      error:
        "El marcador debe indicar goles de local y visitante como enteros entre 0 y 99.",
    };
  }

  // ── Goleador (categoría 7) ───────────────────────────────────────────────
  // Opcional. Si se envía, el jugador debe pertenecer a la nómina de uno de
  // los dos equipos del partido (HU-P04). El formulario solo lista jugadores
  // reales: la opción "autogol" no existe por diseño (la categoría goleador
  // excluye autogoles, D.5 categoría 7).
  const goleadorCrudo = formData.get("goleador");
  let goleadorId: number | null = null;

  if (typeof goleadorCrudo === "string" && goleadorCrudo !== "") {
    goleadorId = parseId(goleadorCrudo);
    if (goleadorId === null) {
      return { error: "Goleador inválido." };
    }

    const jugador = await prisma.jugador.findUnique({
      where: { id: goleadorId },
    });
    const perteneceAlPartido =
      jugador !== null &&
      (jugador.equipo_id === partido.equipo_local_id ||
        jugador.equipo_id === partido.equipo_visitante_id);

    if (!perteneceAlPartido) {
      return {
        error:
          "El goleador predicho debe pertenecer a la nómina de uno de los dos equipos del partido (HU-P04).",
      };
    }
  }

  // ── Escritura + timestamp de envío ───────────────────────────────────────
  // Timestamp con el reloj del servidor (UTC). Cada edición dentro del plazo
  // lo actualiza. La restricción única (usuario_id, partido_id) garantiza una
  // sola predicción por participante y partido.
  await prisma.prediccionPartido.upsert({
    where: {
      usuario_id_partido_id: {
        usuario_id: usuario.id,
        partido_id: partido.id,
      },
    },
    update: {
      goles_local_predicho: golesLocal,
      goles_visitante_predicho: golesVisitante,
      jugador_goleador_predicho_id: goleadorId,
      timestamp_envio: ahoraUtc(),
      estado: "enviada",
    },
    create: {
      usuario_id: usuario.id,
      partido_id: partido.id,
      goles_local_predicho: golesLocal,
      goles_visitante_predicho: golesVisitante,
      jugador_goleador_predicho_id: goleadorId,
      timestamp_envio: ahoraUtc(),
      estado: "enviada",
    },
  });

  return { exito: true };
}
