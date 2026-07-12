import type { CategoriaPuntaje } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { compararFilasTabla } from "./desempate";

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
  // Desempate subsidiario D.6 (#9): más aciertos de marcador exacto (los
  // puntos de la categoría 5 son proporcionales a los aciertos).
  puntosResultadoExacto: number;
};

// Tabla de posiciones general (HU-P05) con desglose por categoría, ordenada
// con el comparador puro de ./desempate (D.6). Solo se listan participantes
// activos (pago validado, D.3).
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
      puntosResultadoExacto: puntos.resultado_exacto,
    };
  });

  filas.sort(compararFilasTabla);

  return filas;
}
