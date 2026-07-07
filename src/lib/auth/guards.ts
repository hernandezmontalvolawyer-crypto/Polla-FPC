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

// Exige rol administrador con defensa en profundidad:
//   1. Sesión válida de Supabase.
//   2. Correo presente en ADMIN_EMAILS (contención ante errores de datos).
//   3. Rol `administrador` en la tabla `usuario` (fuente de verdad).
export async function requireAdmin() {
  const usuarioSesion = await getUsuarioSesion();

  if (!usuarioSesion?.email) {
    redirect("/login");
  }

  const correo = usuarioSesion.email.toLowerCase();

  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (!adminEmails.includes(correo)) {
    redirect("/");
  }

  // Import diferido: evita instanciar el cliente Prisma en rutas que
  // redirigen antes de llegar a la consulta.
  const { prisma } = await import("@/lib/db/prisma");
  const usuario = await prisma.usuario.findUnique({
    where: { correo },
    include: { rol: true },
  });

  if (usuario?.rol.nombre !== "administrador") {
    redirect("/");
  }

  return usuario;
}
