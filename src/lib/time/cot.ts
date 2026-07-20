import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

// Fuente de verdad temporal del sistema (regla D.1 del PRD, sección (e) de la
// arquitectura): los timestamps se almacenan y comparan en UTC; la conversión
// a COT ocurre solo en la capa de presentación. La hora del dispositivo del
// usuario nunca participa en las validaciones.
//
// El cómputo de los tres cierres críticos (D.1/D.2/D.3) vive exclusivamente
// en @/lib/time/plazos — este módulo solo ofrece las utilidades genéricas de
// reloj y zona horaria de las que ese módulo (y el resto del código) depende.

export const ZONA_HORARIA_COT = process.env.TIMEZONE ?? "America/Bogota";

// "Ahora" del entorno serverless (UTC). Único punto de lectura del reloj.
export function ahoraUtc(): Date {
  return new Date();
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
