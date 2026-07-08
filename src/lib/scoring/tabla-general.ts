import type { CategoriaPuntaje } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const CATEGORIAS_ORDENADAS: CategoriaPuntaje[] = [
  "campeon",
  "finalistas",
  "clasificados_cuadrangulares",
  "resultado_exacto",
  "ganador_partido",
  "goleador",
];

export type FilaTabla = {
  usuarioId: number;
  nombre: string;
  puntos: Record<CategoriaPuntaje, number>;
  total: number;
  timestampPrediccionInicial: Date | null;
};

// Tabla de posiciones general (HU-P05) con desglose por categoría.
//
// Orden (D.6): 1) puntaje total descendente; 2) ante empate, timestamp de
// envío de la predicción inicial más temprano primero — quien no envió
// predicción inicial va después de quien sí la envió; 3) [COMPLETAR] #9 del
// PRD (desempate subsidiario entre participantes sin predicción inicial):
// pendiente de definición — provisionalmente, id de usuario ascendente
// (orden de registro) para que el orden sea determinístico.
//
// Solo se listan participantes activos (pago validado, D.3).
export async function obtenerTablaPosiciones(): Promise<FilaTabla[]> {
  const participantes = await prisma.usuario.findMany({
    where: { rol: { nombre: "participante" }, activo: true },
    include: {
      puntajes: true,
      prediccion_inicial: { select: { timestamp_envio: true, estado: true } },
    },
  });

  const filas: FilaTabla[] = participantes.map((usuario) => {
    const puntos: Record<CategoriaPuntaje, number> = {
      campeon: 0,
      finalistas: 0,
      clasificados_cuadrangulares: 0,
      resultado_exacto: 0,
      ganador_partido: 0,
      goleador: 0,
    };
    for (const puntaje of usuario.puntajes) {
      puntos[puntaje.categoria] += puntaje.puntos_obtenidos;
    }
    const total = CATEGORIAS_ORDENADAS.reduce(
      (suma, categoria) => suma + puntos[categoria],
      0
    );
    return {
      usuarioId: usuario.id,
      nombre: usuario.nombre_completo,
      puntos,
      total,
      timestampPrediccionInicial:
        usuario.prediccion_inicial?.estado === "enviada"
          ? usuario.prediccion_inicial.timestamp_envio
          : null,
    };
  });

  filas.sort((a, b) => {
    if (b.total !== a.total) {
      return b.total - a.total;
    }
    // Desempate D.6: timestamp más temprano gana; sin envío va al final.
    const ta = a.timestampPrediccionInicial;
    const tb = b.timestampPrediccionInicial;
    if (ta !== null && tb !== null && ta.getTime() !== tb.getTime()) {
      return ta.getTime() - tb.getTime();
    }
    if (ta !== null && tb === null) return -1;
    if (ta === null && tb !== null) return 1;
    return a.usuarioId - b.usuarioId;
  });

  return filas;
}
