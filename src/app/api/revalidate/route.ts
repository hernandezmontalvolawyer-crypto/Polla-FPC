import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getUsuarioSesion } from "@/lib/auth/session";

// Endpoint de revalidación manual (respaldo — la vía principal es
// revalidatePath() dentro de las Server Actions administrativas).
// Hallazgo QA corregido: antes era invocable sin autenticación. Ahora exige
// sesión con correo presente en ADMIN_EMAILS; de lo contrario responde 401
// sin revelar información.
export async function POST() {
  const usuarioSesion = await getUsuarioSesion();

  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const correo = usuarioSesion?.email?.toLowerCase();
  if (!correo || !adminEmails.includes(correo)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  revalidatePath("/tabla-posiciones");
  return NextResponse.json({ revalidated: true });
}
