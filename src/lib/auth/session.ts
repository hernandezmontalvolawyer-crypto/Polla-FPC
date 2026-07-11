import {
  crearClienteSupabaseServidor,
  supabaseConfigurado,
} from "@/lib/supabase/server";
import { leerSesionLocal, modoLocalActivo } from "@/lib/auth/modo-local";

// Identidad mínima que consumen los guards y las vistas: correo e id del
// proveedor de autenticación. `origen` distingue el vínculo con auth.users
// de Supabase (solo aplica a sesiones supabase).
export type UsuarioSesion = {
  id: string;
  email: string | null;
  origen: "supabase" | "local";
};

// Lectura de la sesión en el servidor (arquitectura, sección (b)). Devuelve
// el usuario autenticado o null. Nunca se confía en estado de sesión
// mantenido en el cliente: Supabase valida el JWT y el modo local verifica
// la firma HMAC de la cookie.
export async function getUsuarioSesion(): Promise<UsuarioSesion | null> {
  if (supabaseConfigurado()) {
    const supabase = await crearClienteSupabaseServidor();
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
      return null;
    }

    return {
      id: data.user.id,
      email: data.user.email ?? null,
      origen: "supabase",
    };
  }

  if (modoLocalActivo()) {
    const correo = await leerSesionLocal();
    if (correo) {
      return { id: `local:${correo}`, email: correo, origen: "local" };
    }
  }

  return null;
}
