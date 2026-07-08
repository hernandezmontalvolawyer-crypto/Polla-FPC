export const PUNTOS_POR_CLASIFICADO = 10;

// Categoría 3 — Clasificados a cuadrangulares (D.5): 10 puntos por cada
// equipo en la intersección entre los 8 predichos y los 8 oficiales (máximo
// teórico: 80). Sin bonificación por posición ni por cabeza de grupo (regla
// explícita del punto 4 del contexto del PRD).
export function calcularPuntosClasificados(
  clasificadosPredichosIds: number[],
  clasificadosOficialesIds: number[]
): number {
  const oficiales = new Set(clasificadosOficialesIds);
  const aciertos = new Set(
    clasificadosPredichosIds.filter((id) => oficiales.has(id))
  ).size;

  return aciertos * PUNTOS_POR_CLASIFICADO;
}
