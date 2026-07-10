import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

// Fuente de verdad temporal del sistema (regla D.1 del PRD, sección (e) de la
// arquitectura): los timestamps se almacenan y comparan en UTC; la conversión
// a COT ocurre solo en la capa de presentación. La hora del dispositivo del
// usuario nunca participa en las validaciones.

export const ZONA_HORARIA_COT = process.env.TIMEZONE ?? "America/Bogota";

// Milisegundos de la ventana de cierre por partido (1 hora antes, HU-P04).
export const VENTANA_CIERRE_PARTIDO_MS = 60 * 60 * 1000;

// Milisegundos de la ventana de cierre de la predicción inicial
// (24 horas antes de la Fecha 1, HU-P03).
export const VENTANA_CIERRE_PREDICCION_INICIAL_MS = 24 * 60 * 60 * 1000;

// "Ahora" del entorno serverless (UTC). Único punto de lectura del reloj.
export function ahoraUtc(): Date {
  return new Date();
}

// hora_cierre_predicciones = fecha_hora_partido − 1 hora (modelo `partido`).
export function calcularHoraCierrePredicciones(fechaHoraPartido: Date): Date {
  return new Date(fechaHoraPartido.getTime() - VENTANA_CIERRE_PARTIDO_MS);
}

// Cierre de la predicción inicial = inicio de la Fecha 1 − 24 horas.
export function calcularCierrePrediccionInicial(inicioFecha1: Date): Date {
  return new Date(
    inicioFecha1.getTime() - VENTANA_CIERRE_PREDICCION_INICIAL_MS
  );
}

// ¿Sigue abierto el formulario de predicción de un partido?
export function estaAbiertoParaPrediccion(
  horaCierrePredicciones: Date
): boolean {
  return ahoraUtc() < horaCierrePredicciones;
}

// ¿Sigue abierto el formulario de predicción inicial?
export function estaAbiertaPrediccionInicial(
  cierrePrediccionInicial: Date
): boolean {
  return ahoraUtc() < cierrePrediccionInicial;
}

// Interpreta el valor de un <input type="datetime-local"> (yyyy-MM-ddTHH:mm)
// como hora Colombia y lo convierte a UTC para almacenamiento (HU-A03).
export function parsearFechaHoraCot(
  valor: FormDataEntryValue | null
): Date | null {
  if (
    typeof valor !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)
  ) {
    return null;
  }
  const fecha = fromZonedTime(valor, ZONA_HORARIA_COT);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

// Formatea un timestamp UTC en hora Colombia, solo para presentación.
export function formatearEnCot(
  fecha: Date,
  formato = "yyyy-MM-dd HH:mm:ss"
): string {
  return formatInTimeZone(fecha, ZONA_HORARIA_COT, formato);
}
