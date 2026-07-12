import { redirect } from "next/navigation";
import { requireParticipante } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

// Resuelve el registro `usuario` del participante autenticado. La sesión de
// Supabase (magic link) identifica por correo; el correo se almacena en
// minúsculas en `usuario.correo` (HU-P01).
// [COMPLETAR] #3 del PRD — decisión confirmada 2026-07-11: un usuario con
// pago pendiente de validación NO se bloquea (puede predecir mientras el
// administrador valida; solo los activos aparecen en la tabla, D.3).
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

  // Vínculo perezoso con auth.users de Supabase: en el primer acceso tras el
  // registro se guarda el id del usuario de autenticación. Best-effort — si
  // falla (p. ej. colisión de unicidad), la sesión sigue funcionando por
  // correo. Solo aplica a sesiones Supabase: el id del modo local no es un
  // UUID de auth.users.
  if (sesion.origen === "supabase" && !usuario.auth_user_id) {
    try {
      await prisma.usuario.update({
        where: { id: usuario.id },
        data: { auth_user_id: sesion.id },
      });
    } catch {
      // Ignorado deliberadamente: el vínculo se reintentará en el próximo acceso.
    }
  }

  return usuario;
}
