import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";

// Huella durable de dos señales operativas (Eslabón 4) que de otro modo no
// serían consultables: revalidatePath() no expone "cuándo fue la última vez
// que corrió con éxito" y un ping de keep-alive que nadie ve no distingue de
// uno que dejó de dispararse. `estado_sistema` es una fila singleton
// (id = 1, mismo patrón que `resultado_torneo`).

async function upsertEstadoSistema(
  data: Partial<{ tabla_posiciones_revalidada_en: Date; ultimo_keep_alive_en: Date }>
) {
  await prisma.estadoSistema.upsert({
    where: { id: 1 },
    create: { id: 1, ...data },
    update: data,
  });
}

// Envoltorio de revalidatePath("/tabla-posiciones"): TODA Server Action o
// route handler que revalide la tabla pública debe llamar a esta función y
// no a revalidatePath() directamente, para que /admin/salud y el sello
// "última actualización" de la tabla pública nunca queden desincronizados
// de la caché real.
export async function revalidarTablaPosiciones(): Promise<void> {
  revalidatePath("/tabla-posiciones");
  await upsertEstadoSistema({ tabla_posiciones_revalidada_en: new Date() });
}

// Llamado por GET /api/keep-alive tras una consulta trivial exitosa.
export async function registrarKeepAlive(): Promise<void> {
  await upsertEstadoSistema({ ultimo_keep_alive_en: new Date() });
}

export async function obtenerEstadoSistema() {
  return prisma.estadoSistema.findUnique({ where: { id: 1 } });
}
