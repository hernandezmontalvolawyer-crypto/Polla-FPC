import { formatInTimeZone } from "date-fns-tz";
import { es } from "date-fns/locale";
import { ZONA_HORARIA_COT } from "@/lib/time/cot";

// Formatos de fecha en español para la capa de presentación. Complementan a
// formatearEnCot (formato técnico) con variantes legibles para la UI.

export function formatearFechaCorta(fecha: Date): string {
  return formatInTimeZone(fecha, ZONA_HORARIA_COT, "EEE d MMM · h:mm a", {
    locale: es,
  });
}

export function formatearFechaLarga(fecha: Date): string {
  return formatInTimeZone(
    fecha,
    ZONA_HORARIA_COT,
    "EEEE d 'de' MMMM · h:mm a",
    { locale: es }
  );
}
