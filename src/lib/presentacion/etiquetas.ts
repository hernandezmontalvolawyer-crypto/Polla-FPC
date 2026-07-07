import type { Fase } from "@prisma/client";

// Etiquetas de presentación compartidas por las vistas de partidos.
export function etiquetaFase(fase: Fase): string {
  switch (fase) {
    case "fase_1":
      return "Fase I — Todos contra Todos";
    case "fase_2":
      return "Fase II — Cuadrangulares";
    case "fase_3":
      return "Fase III — Final";
  }
}
