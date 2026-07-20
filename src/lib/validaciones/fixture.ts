import type { Fase } from "@prisma/client";

// Fuente única del tamaño del fixture seleccionado (19 + 6 + 2 = 27,
// decisión registrada en docs/bitacora-mejoras.md — "Eslabón 1, pista de
// diagnóstico funcional"). Tanto la Server Action de programación individual
// (@/actions/admin/programar-partido) como la carga masiva
// (scripts/cargar-datos-maestros.ts) importan de aquí para no poder divergir.
export const JORNADAS_POR_FASE: Record<Fase, number> = {
  fase_1: 19,
  fase_2: 6,
  fase_3: 2,
};
