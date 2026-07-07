import type { User } from "@supabase/supabase-js";
import {
  crearClienteSupabaseServidor,
  supabaseConfigurado,
} from "@/lib/supabase/server";

// Lectura de la sesión de Supabase en el servidor (arquitectura, sección (b)).
// Devuelve el usuario autenticado o null. Nunca se confía en estado de sesión
// mantenido en el cliente.
export async function getUsuarioSesion(): Promise<User | null> {
  if (!supabaseConfigurado()) {
    return null;
  }

  const supabase = await crearClienteSupabaseServidor();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  return data.user;
}
