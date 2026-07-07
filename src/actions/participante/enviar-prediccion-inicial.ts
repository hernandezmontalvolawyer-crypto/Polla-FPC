"use server";

// HU-P03 — Envío de predicción inicial. Validará server-side el cierre
// (24 h antes de la Fecha 1, D.1/D.2) y la integridad D.4 (8 clasificados
// distintos, 2 finalistas distintos) antes de escribir.
// TODO: implementar junto con el formulario de predicción inicial.
export async function enviarPrediccionInicial(): Promise<never> {
  throw new Error("No implementado (HU-P03) — prompt posterior.");
}
