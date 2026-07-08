import type { Marcador } from "./tipos";

export const PUNTOS_RESULTADO_EXACTO = 5;

// Categoría 5 — Resultado exacto (D.5): 5 puntos si ambos goles coinciden
// exactamente. Acumulable con la categoría 6 (acierto exacto = 5 + 3 = 8).
export function calcularPuntosResultadoExacto(
  prediccion: Marcador,
  real: Marcador
): number {
  const acierto =
    prediccion.golesLocal === real.golesLocal &&
    prediccion.golesVisitante === real.golesVisitante;
  return acierto ? PUNTOS_RESULTADO_EXACTO : 0;
}
