"use server";

// HU-A04 — Carga del resultado oficial. Al guardar: dispara el cálculo de
// puntajes (categorías 5, 6 y 7), registra en la bitácora e invoca
// revalidatePath('/tabla-posiciones') (arquitectura, sección (d)).
// Protegida por requireAdmin().
// TODO: implementar junto con el motor de puntuación.
export async function cargarResultado(): Promise<never> {
  throw new Error("No implementado (HU-A04) — prompt posterior.");
}
