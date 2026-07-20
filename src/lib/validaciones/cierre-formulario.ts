import { prisma } from "@/lib/db/prisma";
import { formatearEnCot } from "@/lib/time/cot";
import {
  calcularCierrePrediccionInicial,
  estaAbiertaPrediccionInicial,
  estaAbiertoParaPrediccion,
} from "@/lib/time/plazos";

// Validaciones de cierre temporal (D.1 / D.2 del PRD).
//
// Principio rector: la hora de referencia es SIEMPRE el reloj del servidor
// (UTC, convertido a COT solo para mostrar). La hora, zona horaria o cualquier
// manipulación del dispositivo del cliente no participa en estas decisiones:
// estas funciones se invocan dentro de las Server Actions, inmediatamente
// antes de escribir, de modo que ni el formulario deshabilitado en el
// navegador ni una petición manipulada vía herramientas de red pueden
// saltarse el bloqueo.

export type EstadoCierre =
  | { abierto: true; cierre: Date }
  | { abierto: false; cierre: Date | null; motivo: string };

// HU-P03: la predicción inicial cierra en el MÁS TARDÍO entre 24 horas antes
// del inicio de la Fecha 1 y el cierre de inscripciones (Eslabón 2: decisión
// del propietario ante la colisión de plazos — un inscrito de último minuto
// debe poder predecir). El inicio de la Fecha 1 se toma del partido más
// temprano con fase_1/jornada 1 registrado por el administrador (HU-A03).
// Si el calendario de la Fecha 1 aún no existe, el formulario permanece
// cerrado: sin fecha de referencia el cierre natural no puede evaluarse y
// abrirlo permitiría envíos sin límite temporal verificable.
export async function obtenerEstadoPrediccionInicial(): Promise<EstadoCierre> {
  const primerPartidoFecha1 = await prisma.partido.findFirst({
    where: { fase: "fase_1", jornada: 1 },
    orderBy: { fecha_hora_partido: "asc" },
  });

  const cierre = calcularCierrePrediccionInicial(
    primerPartidoFecha1?.fecha_hora_partido ?? null
  );

  if (cierre === null) {
    return {
      abierto: false,
      cierre: null,
      motivo:
        "El calendario de la Fecha 1 aún no ha sido publicado por el administrador. " +
        "El formulario se habilitará cuando exista la fecha de referencia del cierre.",
    };
  }

  if (!estaAbiertaPrediccionInicial(cierre)) {
    return {
      abierto: false,
      cierre,
      motivo:
        `La predicción inicial cerró el ${formatearEnCot(cierre)} (COT) — ` +
        "24 horas antes del inicio de la Fecha 1, o el cierre de inscripciones " +
        "si este es posterior (lo que ocurra más tarde). No se admite envío ni " +
        "edición posterior.",
    };
  }

  return { abierto: true, cierre };
}

// HU-P04: cada partido cierra 1 hora antes de su hora programada
// (partido.hora_cierre_predicciones, mantenida por la aplicación). El cierre
// de un partido no afecta a los demás (D.2).
export function obtenerEstadoPrediccionPartido(partido: {
  hora_cierre_predicciones: Date;
}): EstadoCierre {
  const cierre = partido.hora_cierre_predicciones;

  if (!estaAbiertoParaPrediccion(cierre)) {
    return {
      abierto: false,
      cierre,
      motivo:
        `Las predicciones de este partido cerraron el ${formatearEnCot(cierre)} (COT) — ` +
        "1 hora antes del inicio del partido (HU-P04). " +
        "No se admite envío ni edición posterior.",
    };
  }

  return { abierto: true, cierre };
}
