export const PUNTOS_CAMPEON = 25;

// Categoría 1 — Campeón (D.5): 25 puntos, binario — el campeón predicho en la
// predicción inicial coincide o no con el campeón oficial.
export function calcularPuntosCampeon(
  campeonPredichoId: number | null,
  campeonOficialId: number
): number {
  return campeonPredichoId === campeonOficialId ? PUNTOS_CAMPEON : 0;
}
