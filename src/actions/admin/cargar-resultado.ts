"use server";

import type { ResultadoAccion } from "@/actions/tipos";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { revalidarTablaPosiciones } from "@/lib/observabilidad/estado-sistema";
import { recalcularPuntajesPartido } from "@/lib/scoring/calcular-puntajes-partido";
import { signoDeMarcador } from "@/lib/scoring/tipos";
import { estaAbiertoParaPrediccion } from "@/lib/time/plazos";
import { parseGoles, parseId } from "@/lib/validaciones/entrada";

// HU-A04 — Carga/edición manual del resultado oficial de un partido.
// El ingreso es exclusivamente manual (sin integración con fuentes externas).
// Al guardar: registra el evento en la bitácora (con valor anterior y nuevo
// si es edición, D.8), recalcula las categorías 5, 6 y 7 de forma idempotente
// y revalida la tabla de posiciones — todo en una sola transacción.

type FilaGol = { jugadorId: number | null; esAutogol: boolean };

// Filas de gol enviadas por el formulario como JSON (una fila por gol).
function parseGoleadores(valor: FormDataEntryValue | null): FilaGol[] | null {
  if (typeof valor !== "string") {
    return null;
  }
  let crudo: unknown;
  try {
    crudo = JSON.parse(valor);
  } catch {
    return null;
  }
  if (!Array.isArray(crudo) || crudo.length > 30) {
    return null;
  }
  const filas: FilaGol[] = [];
  for (const fila of crudo) {
    if (typeof fila !== "object" || fila === null) {
      return null;
    }
    const { jugadorId, esAutogol } = fila as Record<string, unknown>;
    const idValido =
      jugadorId === null || (typeof jugadorId === "number" && Number.isInteger(jugadorId) && jugadorId > 0);
    if (!idValido || typeof esAutogol !== "boolean") {
      return null;
    }
    filas.push({ jugadorId: jugadorId as number | null, esAutogol });
  }
  return filas;
}

export async function cargarResultado(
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
    include: { resultado_oficial: { include: { goleadores: true } } },
  });
  if (!partido) {
    return { error: "El partido no existe." };
  }

  // HU-A04: el resultado solo puede ingresarse cuando las predicciones del
  // partido ya cerraron (estado predicciones_cerradas / resultado_pendiente).
  // Cargarlo antes filtraría información con el formulario aún abierto.
  if (estaAbiertoParaPrediccion(partido.hora_cierre_predicciones)) {
    return {
      error:
        "Las predicciones de este partido aún están abiertas: el resultado solo puede ingresarse después del cierre (HU-A04).",
    };
  }

  const golesLocal = parseGoles(formData.get("goles_local"));
  const golesVisitante = parseGoles(formData.get("goles_visitante"));
  if (golesLocal === null || golesVisitante === null) {
    return { error: "El marcador debe indicar goles como enteros entre 0 y 99." };
  }

  const goleadores = parseGoleadores(formData.get("goleadores"));
  if (goleadores === null) {
    return { error: "La lista de goles es inválida." };
  }

  // Consistencia verificable: una fila por gol. La suma de filas debe
  // coincidir con el marcador (los autogoles cuentan para el marcador aunque
  // se excluyan de la categoría goleador).
  if (goleadores.length !== golesLocal + golesVisitante) {
    return {
      error:
        `El marcador suma ${golesLocal + golesVisitante} gol(es) pero se registraron ` +
        `${goleadores.length} fila(s) de gol. Registra una fila por cada gol (incluidos autogoles).`,
    };
  }

  // Cada goleador (no autogol) debe pertenecer a la nómina de los dos equipos
  // del partido. Un autogol puede registrarse sin jugador identificado.
  const jugadoresDelPartido = new Set(
    (
      await prisma.jugador.findMany({
        where: {
          equipo_id: {
            in: [partido.equipo_local_id, partido.equipo_visitante_id],
          },
        },
        select: { id: true },
      })
    ).map((j) => j.id)
  );
  for (const gol of goleadores) {
    if (!gol.esAutogol && gol.jugadorId === null) {
      return { error: "Todo gol que no sea autogol debe tener goleador identificado." };
    }
    if (gol.jugadorId !== null && !jugadoresDelPartido.has(gol.jugadorId)) {
      return {
        error: "Todos los goleadores deben pertenecer a la nómina de los dos equipos del partido.",
      };
    }
  }

  // Ganador oficial (insumo de la categoría 6):
  // - Fase I: derivado del marcador (null si empate). El administrador no lo
  //   elige, evitando inconsistencias marcador/ganador.
  // - Fase II/III: el administrador puede marcar el equipo que CLASIFICA según
  //   el reglamento de la llave (penales/prórroga) aunque el partido haya
  //   terminado empatado — resolución confirmada 2026-07-11 ([COMPLETAR] #8 del PRD).
  //   Si no lo marca, se deriva del marcador.
  const signo = signoDeMarcador({ golesLocal, golesVisitante });
  const ganadorDerivado =
    signo === "local"
      ? partido.equipo_local_id
      : signo === "visitante"
        ? partido.equipo_visitante_id
        : null;

  let equipoGanadorId: number | null = ganadorDerivado;
  if (partido.fase !== "fase_1") {
    const ganadorLlaveCrudo = formData.get("ganador_llave");
    if (typeof ganadorLlaveCrudo === "string" && ganadorLlaveCrudo !== "") {
      const ganadorLlave = parseId(ganadorLlaveCrudo);
      if (
        ganadorLlave !== partido.equipo_local_id &&
        ganadorLlave !== partido.equipo_visitante_id
      ) {
        return { error: "El clasificado de la llave debe ser uno de los dos equipos del partido." };
      }
      equipoGanadorId = ganadorLlave;
    }
  }

  const esEdicion = partido.resultado_oficial !== null;
  const valorAnterior = partido.resultado_oficial
    ? {
        goles_local_real: partido.resultado_oficial.goles_local_real,
        goles_visitante_real: partido.resultado_oficial.goles_visitante_real,
        equipo_ganador_id: partido.resultado_oficial.equipo_ganador_id,
        goleadores: partido.resultado_oficial.goleadores.map((g) => ({
          jugador_id: g.jugador_id,
          es_autogol: g.es_autogol,
        })),
      }
    : null;
  const valorNuevo = {
    goles_local_real: golesLocal,
    goles_visitante_real: golesVisitante,
    equipo_ganador_id: equipoGanadorId,
    goleadores: goleadores.map((g) => ({
      jugador_id: g.jugadorId,
      es_autogol: g.esAutogol,
    })),
  };

  await prisma.$transaction(async (tx) => {
    const resultado = await tx.resultadoOficial.upsert({
      where: { partido_id: partido.id },
      update: {
        goles_local_real: golesLocal,
        goles_visitante_real: golesVisitante,
        equipo_ganador_id: equipoGanadorId,
        ingresado_por_usuario_id: admin.id,
        timestamp_ingreso: new Date(),
      },
      create: {
        partido_id: partido.id,
        goles_local_real: golesLocal,
        goles_visitante_real: golesVisitante,
        equipo_ganador_id: equipoGanadorId,
        ingresado_por_usuario_id: admin.id,
      },
    });

    await tx.resultadoGoleador.deleteMany({
      where: { resultado_oficial_id: resultado.id },
    });
    if (goleadores.length > 0) {
      await tx.resultadoGoleador.createMany({
        data: goleadores.map((g) => ({
          resultado_oficial_id: resultado.id,
          jugador_id: g.jugadorId,
          es_autogol: g.esAutogol,
        })),
      });
    }

    // D.8 / HU-A07: carga y toda edición posterior quedan en la bitácora con
    // valor anterior y nuevo — trazabilidad para corregir errores de digitación.
    await registrarEvento(
      {
        usuario_admin_id: admin.id,
        accion: esEdicion ? "edicion_resultado" : "carga_resultado",
        entidad_afectada: "resultado_oficial",
        entidad_id: resultado.id,
        valor_anterior: valorAnterior ?? undefined,
        valor_nuevo: valorNuevo,
      },
      tx
    );

    // Recálculo idempotente de las categorías 5, 6 y 7 (misma transacción:
    // resultado y puntajes quedan consistentes o no se guarda nada).
    await recalcularPuntajesPartido(partido.id, tx);

    await tx.partido.update({
      where: { id: partido.id },
      data: { estado: "puntaje_calculado" },
    });
  });

  // La tabla pública se actualiza inmediatamente (arquitectura, sección (d)).
  await revalidarTablaPosiciones();

  return { exito: true };
}
