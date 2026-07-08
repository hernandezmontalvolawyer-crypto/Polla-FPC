import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import {
  crearClienteSupabaseServidor,
  supabaseConfigurado,
} from "@/lib/supabase/server";

// HU-P02 — Destino del magic link. Supabase redirige aquí con `code` (flujo
// PKCE) o con `token_hash` + `type` (plantilla de correo clásica); ambos se
// canjean por una sesión en el servidor y se redirige al panel del
// participante. Esta URL debe estar en las Redirect URLs de Supabase Auth.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  // Destino post-login restringido a rutas internas (evita open redirect).
  const siguienteCrudo = url.searchParams.get("next") ?? "/mi-historial";
  const siguiente = siguienteCrudo.startsWith("/") ? siguienteCrudo : "/mi-historial";

  if (!supabaseConfigurado()) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  const supabase = await crearClienteSupabaseServidor();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(siguiente, url.origin));
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(new URL(siguiente, url.origin));
    }
  }

  return NextResponse.redirect(
    new URL("/login?error=enlace_invalido", url.origin)
  );
}
