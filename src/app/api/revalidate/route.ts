import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

// Endpoint de revalidación manual (arquitectura, sección (c) — opcional).
// La vía principal de actualización es revalidatePath() dentro de las Server
// Actions administrativas (sección (d)); este endpoint es un respaldo.
// TODO: proteger con requireAdmin() o un secreto compartido antes de usarlo.
export async function POST() {
  revalidatePath("/tabla-posiciones");
  return NextResponse.json({ revalidated: true });
}
