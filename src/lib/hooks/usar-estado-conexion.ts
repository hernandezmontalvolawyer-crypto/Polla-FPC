"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// Eslabón 5, tarea 5 — visibilidad explícita de conectividad para los
// formularios de predicción: sin conexión, el envío queda bloqueado con un
// mensaje inequívoco en vez de intentarlo y quedar "Guardando…" sin
// desenlace claro (pérdida silenciosa percibida, aunque el dato en sí sea
// idempotente en el servidor — ver docs/bitacora-mejoras.md, Eslabón 5).
//
// useSyncExternalStore (en vez de useState + useEffect) evita el
// desajuste de hidratación: el servidor no tiene navigator.onLine, así que
// se asume en línea hasta que React confirma el snapshot real del cliente.
function suscribirConexion(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function snapshotConexion() {
  return navigator.onLine;
}

function snapshotConexionServidor() {
  return true;
}

export function useEstadoConexion(): boolean {
  return useSyncExternalStore(
    suscribirConexion,
    snapshotConexion,
    snapshotConexionServidor
  );
}

// Complementa navigator.onLine (que solo refleja si hay una interfaz de red
// activa, no si las peticiones concretas están teniendo éxito): si el envío
// lleva más de `umbralMs` "pendiente", probablemente hay una conexión
// intermitente en curso — se informa sin bloquear ni cancelar el envío real.
export function useEnvioTardando(pendiente: boolean, umbralMs = 12_000): boolean {
  const [tardando, setTardando] = useState(false);

  useEffect(() => {
    if (!pendiente) {
      return;
    }
    const temporizador = setTimeout(() => setTardando(true), umbralMs);
    return () => {
      clearTimeout(temporizador);
      setTardando(false);
    };
  }, [pendiente, umbralMs]);

  return tardando;
}
