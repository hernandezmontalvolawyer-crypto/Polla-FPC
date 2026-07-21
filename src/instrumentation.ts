// Gancho de arranque de Next.js (Eslabón 4, tarea 2): register() corre una
// sola vez cuando el proceso del servidor inicia (`next dev`, `next start`,
// o el primer arranque en frío de una función serverless en Vercel) — antes
// de atender ninguna petición real. NO corre durante `next build`.
//
// Si una variable de entorno crítica falta o es incoherente, el arranque
// falla de forma explícita y ruidosa aquí, en vez de que cada guard, cada
// Server Action o cada login se degrade en silencio (o peor, con un error
// distinto según cuál sea la primera petición que la necesite).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { verificarEntornoCritico } = await import("@/lib/arranque/verificar-entorno");
  const resultado = verificarEntornoCritico();

  if (!resultado.ok) {
    const detalle = resultado.chequeos
      .filter((c) => !c.ok)
      .map((c) => `  - ${c.etiqueta}: ${c.detalle}`)
      .join("\n");
    throw new Error(
      `Arranque detenido: variables de entorno críticas ausentes o incoherentes.\n${detalle}`
    );
  }
}
