import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { supabaseConfigurado } from "@/lib/supabase/server";

// Modo de autenticación local (desarrollo/demostración SIN Supabase).
// Sustituye el magic link por una cookie de sesión firmada (HMAC-SHA256)
// emitida por una Server Action tras verificar que el correo está registrado.
//
// Defensa en profundidad — el modo solo se activa si se cumplen LAS TRES:
//   1. AUTH_MODO_LOCAL="1" explícito en el entorno.
//   2. Supabase NO está configurado (con credenciales reales manda Supabase).
//   3. No se ejecuta en Vercel (nunca en producción desplegada).
// Los guards de administrador (ADMIN_EMAILS + rol en BD) aplican igual en
// ambos modos.

const COOKIE_SESION_LOCAL = "polla_sesion_local";
const DURACION_SESION_MS = 30 * 24 * 60 * 60 * 1000; // 30 días

export function modoLocalActivo(): boolean {
  return (
    process.env.AUTH_MODO_LOCAL === "1" &&
    !supabaseConfigurado() &&
    !process.env.VERCEL
  );
}

function secreto(): string {
  const valor = process.env.AUTH_MODO_LOCAL_SECRETO;
  if (!valor || valor.length < 32) {
    throw new Error(
      "AUTH_MODO_LOCAL_SECRETO debe definirse con al menos 32 caracteres para usar el modo local."
    );
  }
  return valor;
}

function firmar(payload: string): string {
  return createHmac("sha256", secreto()).update(payload).digest("base64url");
}

// Emite la cookie de sesión local para un correo ya validado contra la tabla
// `usuario` por el llamador (Server Action de login).
export async function crearSesionLocal(correo: string): Promise<void> {
  const expira = Date.now() + DURACION_SESION_MS;
  const payload = `${Buffer.from(correo.toLowerCase()).toString("base64url")}.${expira}`;
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_SESION_LOCAL, `${payload}.${firmar(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(DURACION_SESION_MS / 1000),
  });
}

// Lee y verifica la cookie de sesión local. Devuelve el correo o null si no
// hay cookie, la firma no coincide o la sesión expiró.
export async function leerSesionLocal(): Promise<string | null> {
  if (!modoLocalActivo()) {
    return null;
  }

  const cookieStore = await cookies();
  const crudo = cookieStore.get(COOKIE_SESION_LOCAL)?.value;
  if (!crudo) {
    return null;
  }

  const partes = crudo.split(".");
  if (partes.length !== 3) {
    return null;
  }
  const [correoB64, expiraTexto, firma] = partes;
  const payload = `${correoB64}.${expiraTexto}`;

  const firmaEsperada = firmar(payload);
  const a = Buffer.from(firma);
  const b = Buffer.from(firmaEsperada);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  const expira = Number.parseInt(expiraTexto, 10);
  if (!Number.isFinite(expira) || Date.now() > expira) {
    return null;
  }

  try {
    return Buffer.from(correoB64, "base64url").toString("utf8");
  } catch {
    return null;
  }
}

export async function cerrarSesionLocal(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_SESION_LOCAL);
}
