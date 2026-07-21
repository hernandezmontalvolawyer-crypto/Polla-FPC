import { NextResponse } from "next/server";
import { getAdminActual } from "@/lib/auth/guards";
import { revalidarTablaPosiciones } from "@/lib/observabilidad/estado-sistema";

// Endpoint de revalidación manual (respaldo — la vía principal es
// revalidatePath() dentro de las Server Actions administrativas).
// Autorización unificada con requireAdmin() vía getAdminActual(): sesión,
// correo en ADMIN_EMAILS y rol `administrador` en la base de datos (cierre
// del hallazgo #3 de la bitácora: antes no consultaba el rol). Responde 401
// sin revelar información.
export async function POST() {
  const admin = await getAdminActual();

  if (!admin) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  await revalidarTablaPosiciones();
  return NextResponse.json({ revalidated: true });
}
