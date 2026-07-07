"use server";

// HU-A02 — Validación de pagos. Marcará el pago como validado/rechazado,
// actualizará el estado del usuario y registrará el evento en la bitácora.
// Protegida por requireAdmin().
// TODO: implementar junto con el panel de pagos.
export async function validarPago(): Promise<never> {
  throw new Error("No implementado (HU-A02) — prompt posterior.");
}
