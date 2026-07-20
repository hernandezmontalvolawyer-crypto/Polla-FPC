"use client";

import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";

// Cuenta regresiva visual al cierre de un formulario. Es SOLO presentación:
// la validación vinculante del cierre ocurre siempre en las Server Actions
// con el reloj del servidor (D.1); este componente no habilita ni bloquea
// nada por sí mismo.

type Props = {
  cierreIso: string;
  etiqueta?: string;
  etiquetaExpirado?: string;
};

type Restante = { texto: string; urgente: boolean } | null;

function calcularRestante(cierreMs: number): Restante {
  const diferencia = cierreMs - Date.now();
  if (diferencia <= 0) {
    return null;
  }
  const urgente = diferencia < 60 * 60 * 1000;
  const segundos = Math.floor(diferencia / 1000);
  const dias = Math.floor(segundos / 86400);
  const horas = Math.floor((segundos % 86400) / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const soloSegundos = segundos % 60;
  if (dias > 0) {
    return { texto: `${dias}d ${horas}h`, urgente };
  }
  if (horas > 0) {
    return { texto: `${horas}h ${minutos}m`, urgente };
  }
  return {
    texto: `${minutos}m ${String(soloSegundos).padStart(2, "0")}s`,
    urgente,
  };
}

export function CuentaRegresiva({
  cierreIso,
  etiqueta = "Cierra en",
  etiquetaExpirado = "Cerrada",
}: Props) {
  const cierreMs = new Date(cierreIso).getTime();
  // Se renderiza neutro en el servidor y se hidrata en el cliente para evitar
  // desajustes de hidratación por diferencia de relojes.
  const [restante, setRestante] = useState<Restante | undefined>(undefined);

  useEffect(() => {
    const actualizar = () => setRestante(calcularRestante(cierreMs));
    actualizar();
    const intervalo = setInterval(actualizar, 1000);
    return () => clearInterval(intervalo);
  }, [cierreMs]);

  if (restante === undefined) {
    return (
      <span className="chip-cierre" suppressHydrationWarning>
        <Clock3 size={13} aria-hidden="true" />
        {etiqueta}…
      </span>
    );
  }

  if (restante === null) {
    return (
      <span className="chip-cierre expirado">
        <Clock3 size={13} aria-hidden="true" />
        {etiquetaExpirado}
      </span>
    );
  }

  return (
    <span className={`chip-cierre${restante.urgente ? " urgente" : ""}`}>
      <Clock3 size={13} aria-hidden="true" />
      {etiqueta} {restante.texto}
    </span>
  );
}
