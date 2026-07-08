import type { Fase } from "@prisma/client";

// Formato de moneda para el fondo de premios (pesos colombianos, sin
// decimales — los montos derivan de inscripciones de $50.000).
export function formatearCOP(valor: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(valor);
}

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
