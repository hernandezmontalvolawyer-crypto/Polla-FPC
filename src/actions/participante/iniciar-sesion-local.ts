"use server";

import { redirect } from "next/navigation";
import type { ResultadoAccion } from "@/actions/tipos";
import { crearSesionLocal, modoLocalActivo } from "@/lib/auth/modo-local";
import { prisma } from "@/lib/db/prisma";
import { parseTexto } from "@/lib/validaciones/entrada";

// HU-P02 (modo local) — Inicio de sesión sin Supabase: verifica que el
// correo esté registrado en la polla y emite la cookie de sesión firmada.
// Solo disponible cuando el modo local está activo (ver lib/auth/modo-local).
export async function iniciarSesionLocal(
  _estadoAnterior: ResultadoAccion,
  formData: FormData
): Promise<ResultadoAccion> {
  if (!modoLocalActivo()) {
    return {
      error:
        "El modo de acceso local no está activo en este entorno. Usa el enlace de acceso por correo.",
    };
  }

  const correoCrudo = parseTexto(formData.get("correo"), { maximo: 254 });
  const correo = correoCrudo?.toLowerCase() ?? null;
  if (correo === null || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    return { error: "Debes indicar un correo válido." };
  }

  const usuario = await prisma.usuario.findUnique({ where: { correo } });
  if (!usuario) {
    return {
      error:
        "Ese correo no está registrado en la polla. Regístrate primero para obtener tu cupo.",
    };
  }

  await crearSesionLocal(correo);
  redirect("/mi-historial");
}
