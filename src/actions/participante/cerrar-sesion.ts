"use server";

import { redirect } from "next/navigation";
import { cerrarSesionLocal } from "@/lib/auth/modo-local";
import {
  crearClienteSupabaseServidor,
  supabaseConfigurado,
} from "@/lib/supabase/server";

// Cierre de sesión para ambos modos de autenticación: revoca la sesión de
// Supabase si está configurado y elimina la cookie del modo local.
export async function cerrarSesion(): Promise<void> {
  if (supabaseConfigurado()) {
    const supabase = await crearClienteSupabaseServidor();
    await supabase.auth.signOut();
  }
  await cerrarSesionLocal();
  redirect("/");
}
