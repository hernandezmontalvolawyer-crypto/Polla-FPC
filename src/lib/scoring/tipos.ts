// Tipos compartidos del motor de puntuación. Cada categoría es una función
// pura (predicción + resultado oficial → puntos): determinística, idempotente
// y verificable a mano contra las reglas D.5 del PRD.

export type Marcador = {
  golesLocal: number;
  golesVisitante: number;
};

export type SignoResultado = "local" | "empate" | "visitante";

export function signoDeMarcador(marcador: Marcador): SignoResultado {
  if (marcador.golesLocal > marcador.golesVisitante) return "local";
  if (marcador.golesLocal < marcador.golesVisitante) return "visitante";
  return "empate";
}
