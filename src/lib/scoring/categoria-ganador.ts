import { signoDeMarcador, type Marcador, type SignoResultado } from "./tipos";

export const PUNTOS_GANADOR = 3;

// Categoría 6 — Ganador/empate (D.5): 3 puntos si el signo predicho (derivado
// del marcador predicho: victoria local / empate / victoria visitante)
// coincide con el resultado oficial.
//
// En Fase I el ganador oficial se deriva del marcador real. En Fase II/III el
// "ganador" es el equipo que CLASIFICA según el reglamento de la llave
// (penales/prórroga incluidos), registrado por el administrador en
// resultado_oficial.equipo_ganador_id — no necesariamente el ganador del
// partido individual. Resolución confirmada 2026-07-11 ([COMPLETAR] #8 del PRD): el
// clasificado se registra a nivel de partido (en el partido que define la
// llave); si se decide modelarlo a nivel de llave, este módulo es el único
// punto a ajustar.
export function calcularPuntosGanador(args: {
  prediccion: Marcador;
  real: Marcador;
  // Ganador/clasificado oficial (null = empate sin clasificado definido).
  equipoGanadorOficialId: number | null;
  equipoLocalId: number;
  equipoVisitanteId: number;
}): number {
  const signoPredicho = signoDeMarcador(args.prediccion);

  let signoOficial: SignoResultado;
  if (args.equipoGanadorOficialId === null) {
    signoOficial = signoDeMarcador(args.real);
  } else if (args.equipoGanadorOficialId === args.equipoLocalId) {
    signoOficial = "local";
  } else {
    signoOficial = "visitante";
  }

  return signoPredicho === signoOficial ? PUNTOS_GANADOR : 0;
}
