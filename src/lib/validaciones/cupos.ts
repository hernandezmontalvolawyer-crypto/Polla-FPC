import { ahoraUtc } from "@/lib/time/cot";

// Reglas de cupo e inscripción (D.3 del PRD).

export const CUPO_MAXIMO = 50;

// Fecha máxima de inscripción: jueves 23 de julio de 2026, 23:59 COT
// (UTC−5 → 2026-07-24 04:59 UTC). La hora exacta fue confirmada el 2026-07-11
// ([COMPLETAR] #6): si se define otra, este es el único punto a cambiar.
export const FECHA_LIMITE_INSCRIPCION_UTC = new Date(
  "2026-07-24T04:59:59.999Z"
);

// Evaluada SIEMPRE con el reloj del servidor (D.1), dentro de la Server
// Action de registro: la hora del dispositivo del usuario no participa.
export function estaAbiertaInscripcion(ahora: Date = ahoraUtc()): boolean {
  return ahora <= FECHA_LIMITE_INSCRIPCION_UTC;
}
