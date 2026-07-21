"use client";

import { Printer } from "lucide-react";

// Comprobante imprimible (HU-P06 — Eslabón 4, tarea 7): window.print() usa la
// hoja de estilos @media print de globals.css, que oculta la navegación y
// deja solo el contenido en blanco y negro.
export function BotonImprimir() {
  return (
    <button
      type="button"
      className="button secondary no-imprimir"
      onClick={() => window.print()}
    >
      <Printer size={16} aria-hidden="true" />
      Imprimir comprobante
    </button>
  );
}
