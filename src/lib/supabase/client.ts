import { createBrowserClient } from "@supabase/ssr";

// Cliente Supabase para componentes cliente (formulario de magic link).
// Solo usa la anon key — la service role key jamás llega al navegador.
export function crearClienteSupabaseNavegador() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
