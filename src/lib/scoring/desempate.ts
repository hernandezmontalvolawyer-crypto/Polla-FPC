// Comparador puro de la tabla general (D.6) — extraído para poder probarlo
// automáticamente sin base de datos.
//
// Orden: 1) total descendente; 2) ante empate, timestamp de envío de la
// predicción inicial más temprano primero — quien no envió va después de
// quien sí envió; 3) desempate subsidiario ([COMPLETAR] #9 del PRD,
// pendiente de definición): provisionalmente id de usuario ascendente
// (orden de registro) para que el resultado sea determinístico.

export type FilaOrdenable = {
  usuarioId: number;
  total: number;
  timestampPrediccionInicial: Date | null;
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

  return a.usuarioId - b.usuarioId;
}
