export const PUNTOS_FINALISTAS = 20;

// Categoría 2 — Finalistas (D.5): 20 puntos únicamente si el par predicho es
// idéntico al par oficial, sin importar el orden. NO existe puntaje parcial
// por acertar solo uno de los dos.
export function calcularPuntosFinalistas(
  prediccion: {
    finalista1Id: number | null;
    finalista2Id: number | null;
  },
  oficial: { finalista1Id: number; finalista2Id: number }
): number {
  if (prediccion.finalista1Id === null || prediccion.finalista2Id === null) {
    return 0;
  }

  const parPredicho = new Set([prediccion.finalista1Id, prediccion.finalista2Id]);
  const acierto =
    parPredicho.has(oficial.finalista1Id) && parPredicho.has(oficial.finalista2Id);

  return acierto ? PUNTOS_FINALISTAS : 0;
}
