"use server";

// HU-A02 — Autorización de excepciones de cupo (cupo adicional o 51+),
// siempre auditada en bitacora_auditoria con administrador y justificación.
// Protegida por requireAdmin().
// TODO: implementar junto con el panel de pagos.
export async function autorizarCupoExtra(): Promise<never> {
  throw new Error("No implementado (HU-A02) — prompt posterior.");
}
