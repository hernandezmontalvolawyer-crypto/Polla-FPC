import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Indica si las credenciales públicas de Supabase están configuradas.
// Permite que el proyecto arranque en local antes de crear el proyecto
// Supabase (checklist (g) de la arquitectura): sin credenciales, no hay
// sesión y los guards redirigen a /login.
export function supabaseConfigurado(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

// Cliente Supabase para Server Components, Server Actions y Route Handlers.
// Usa la anon key (protegida por RLS). Las operaciones administrativas de alto
// impacto usarán la service role key exclusivamente en Server Actions.
export async function crearClienteSupabaseServidor() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Llamado desde un Server Component: las cookies solo pueden
            // escribirse en Server Actions / Route Handlers. Ignorable.
          }
        },
      },
    }
  );
}
