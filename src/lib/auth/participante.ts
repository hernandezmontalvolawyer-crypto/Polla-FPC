import { redirect } from "next/navigation";
import { requireParticipante } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

// Resuelve el registro `usuario` del participante autenticado. La sesión de
// Supabase (magic link) identifica por correo; el correo se almacena en
// minúsculas en `usuario.correo` (HU-P01).
// TODO [COMPLETAR] #3 del PRD: definir si un usuario con pago pendiente de
// validación tiene acceso de solo lectura o bloqueo total. Hoy no se bloquea.
export async function getParticipanteActual() {
  const sesion = await requireParticipante();
  const correo = sesion.email?.toLowerCase();

  if (!correo) {
    redirect("/login");
  }

  const usuario = await prisma.usuario.findUnique({ where: { correo } });

  // Sesión válida pero sin registro en la polla: debe completar HU-P01.
  if (!usuario) {
    redirect("/registro");
  }

  return usuario;
}
