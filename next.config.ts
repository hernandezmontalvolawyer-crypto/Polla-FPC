import { PHASE_PRODUCTION_BUILD } from "next/constants";
import type { NextConfig } from "next";

// Aserción en tiempo de construcción (Eslabón 1, hallazgo AUTH_MODO_LOCAL de
// la bitácora): el modo local es un bypass de autenticación intencional para
// desarrollo/demostración sin Supabase. src/lib/auth/modo-local.ts ya evita
// activarlo en tiempo de EJECUCIÓN si hay credenciales de Supabase o si
// corre en Vercel, pero esa es una segunda línea de defensa que depende de
// lógica evaluada en runtime. Esta función es la primera línea: si el
// entorno de build tiene la combinación insegura, el BUILD falla de forma
// explícita en vez de producir un artefacto que dependa únicamente de la
// verificación en runtime.
function verificarModoLocalSeguro(): void {
  const modoLocalDefinido = process.env.AUTH_MODO_LOCAL === "1";
  const credencialesSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const enVercel = Boolean(process.env.VERCEL);

  if (modoLocalDefinido && (credencialesSupabase || enVercel)) {
    throw new Error(
      "Build detenido: AUTH_MODO_LOCAL=1 no puede coexistir con " +
        "NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY ni con la " +
        "variable VERCEL definida. El modo local es un bypass de " +
        "autenticación exclusivo para desarrollo sin Supabase; elimina " +
        "AUTH_MODO_LOCAL del entorno de build para desplegar con Supabase, " +
        "o elimina las credenciales de Supabase si de verdad quieres " +
        "construir en modo local."
    );
  }
}

export default function nextConfig(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) {
    verificarModoLocalSeguro();
  }

  return {};
}
