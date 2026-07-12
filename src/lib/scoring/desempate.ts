// Comparador puro de la tabla general (D.6) — extraído para poder probarlo
// automáticamente sin base de datos.
//
// Orden: 1) total descendente; 2) ante empate, timestamp de envío de la
// predicción inicial más temprano primero — quien no envió va después de
// quien sí envió; 3) desempate subsidiario ([COMPLETAR] #9, decisión
// confirmada 2026-07-11): más aciertos de marcador exacto primero. Los
// puntos de la categoría 5 son proporcionales a los aciertos (5 pts por
// acierto), así que comparar puntos equivale a comparar aciertos;
// 4) último recurso para determinismo: id de usuario ascendente.

export type FilaOrdenable = {
  usuarioId: number;
  total: number;
  timestampPrediccionInicial: Date | null;
  puntosResultadoExacto: number;
};

export function compararFilasTabla(a: FilaOrdenable, b: FilaOrdenable): number {
  if (b.total !== a.total) {
    return b.total - a.total;
  }

  const ta = a.timestampPrediccionInicial;
  const tb = b.timestampPrediccionInicial;
  if (ta !== null && tb !== null && ta.getTime() !== tb.getTime()) {
    return ta.getTime() - tb.getTime();
  }
  if (ta !== null && tb === null) return -1;
  if (ta === null && tb !== null) return 1;

  if (b.puntosResultadoExacto !== a.puntosResultadoExacto) {
    return b.puntosResultadoExacto - a.puntosResultadoExacto;
  }

  return a.usuarioId - b.usuarioId;
}
