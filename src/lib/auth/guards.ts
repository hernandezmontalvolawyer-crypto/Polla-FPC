import { redirect } from "next/navigation";
import { getUsuarioSesion } from "@/lib/auth/session";

// Guards de autorización server-side (arquitectura, sección (b)).
// Se invocan desde layouts, Server Actions y Route Handlers protegidos.

// Exige sesión de participante autenticado; redirige a /login si no la hay.
export async function requireParticipante() {
  const usuarioSesion = await getUsuarioSesion();

  if (!usuarioSesion) {
    redirect("/login");
  }

  return usuarioSesion;
}

// Comprueba las tres condiciones de administrador sin redirigir y devuelve
// el usuario o null. Es el único criterio de autorización administrativa:
// requireAdmin() (páginas y Server Actions) y los Route Handlers que
// responden 401 en JSON lo comparten para que no puedan divergir.
//   1. Sesión válida (Supabase o modo local).
//   2. Correo presente en ADMIN_EMAILS (contención ante errores de datos).
//   3. Rol `administrador` en la tabla `usuario` (fuente de verdad).
export async function getAdminActual() {
  const usuarioSesion = await getUsuarioSesion();
  const correo = usuarioSesion?.email?.toLowerCase();

  if (!correo) {
    return null;
  }

  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (!adminEmails.includes(correo)) {
    return null;
  }

  // Import diferido: evita instanciar el cliente Prisma en rutas que
  // se resuelven antes de llegar a la consulta.
  const { prisma } = await import("@/lib/db/prisma");
  const usuario = await prisma.usuario.findUnique({
    where: { correo },
    include: { rol: true },
  });

  return usuario?.rol.nombre === "administrador" ? usuario : null;
}

// Exige rol administrador con defensa en profundidad (ver getAdminActual);
// redirige a /login sin sesión y a la portada si la sesión no es de admin.
export async function requireAdmin() {
  const usuarioSesion = await getUsuarioSesion();

  if (!usuarioSesion?.email) {
    redirect("/login");
  }

  const usuario = await getAdminActual();

  if (!usuario) {
    redirect("/");
  }

  return usuario;
}
