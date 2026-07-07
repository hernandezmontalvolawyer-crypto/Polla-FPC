// Categoría 6 — Ganador/empate (D.5): 3 puntos si el signo predicho (local /
// empate / visitante) coincide con el oficial. En Fase II/III el "ganador" es
// el clasificado según el reglamento de desempate de la llave, no el ganador
// del partido individual — la complejidad de esa regla se aísla en este módulo.
// Bloqueado por [COMPLETAR] #8 del PRD (modelado del clasificado de llave).
// TODO: implementar en el prompt del motor de puntuación.
export function calcularPuntosGanador(): never {
  throw new Error(
    "No implementado: motor de puntuación (categoría ganador/empate) — prompt posterior."
  );
}
