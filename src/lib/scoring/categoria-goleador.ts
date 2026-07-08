export const PUNTOS_GOLEADOR = 2;

// Categoría 7 — Goleador (D.5): 2 puntos si el jugador predicho anotó en el
// partido con es_autogol = false. Los autogoles cuentan para el marcador pero
// nunca para esta categoría. El punto se otorga UNA sola vez aunque el
// jugador haya anotado varios goles.
export function calcularPuntosGoleador(
  jugadorPredichoId: number | null,
  goleadoresOficiales: { jugador_id: number | null; es_autogol: boolean }[]
): number {
  if (jugadorPredichoId === null) {
    return 0;
  }

  const acerto = goleadoresOficiales.some(
    (gol) => !gol.es_autogol && gol.jugador_id === jugadorPredichoId
  );

  return acerto ? PUNTOS_GOLEADOR : 0;
}
