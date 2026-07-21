"use client";

import { useActionState, useState } from "react";
import { iniciarSesionLocal } from "@/actions/participante/iniciar-sesion-local";
import type { ResultadoAccion } from "@/actions/tipos";
import { crearClienteSupabaseNavegador } from "@/lib/supabase/client";

type Props = {
  supabaseConfigurado: boolean;
  modoLocal: boolean;
};

const estadoInicialLocal: ResultadoAccion = {};

// HU-P02 (modo local) - Acceso directo con correo registrado, sin magic link.
// El servidor valida el correo contra la tabla `usuario` y emite una cookie
// de sesion firmada.
function FormularioLoginLocal() {
  const [estado, accion, pendiente] = useActionState(
    iniciarSesionLocal,
    estadoInicialLocal
  );

  return (
    <form action={accion}>
      <label>
        Correo registrado
        <input
          type="email"
          name="correo"
          required
          placeholder="tu@correo.com"
        />
      </label>
      <button type="submit" disabled={pendiente}>
        {pendiente ? "Ingresando…" : "Ingresar"}
      </button>
      {estado.error && <p role="alert">{estado.error}</p>}
      <p className="eyebrow">Modo de acceso local (sin correo de enlace)</p>
    </form>
  );
}

// HU-P02 - Autenticacion por magic link (Supabase Auth).
export function FormularioLogin({ supabaseConfigurado, modoLocal }: Props) {
  const [correo, setCorreo] = useState("");
  const [estado, setEstado] = useState<
    "inicial" | "enviando" | "enviado" | "error"
  >("inicial");
  const [mensajeError, setMensajeError] = useState("");

  async function manejarEnvio(evento: React.FormEvent) {
    evento.preventDefault();
    setEstado("enviando");
    try {
      const supabase = crearClienteSupabaseNavegador();
      const { error } = await supabase.auth.signInWithOtp({
        email: correo.trim().toLowerCase(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/confirm`,
        },
      });
      if (error) {
        // No se muestra error.message: el texto del proveedor puede incluir
        // detalles internos (límites de tasa, configuración del servicio)
        // que no le corresponden al participante (Eslabón 5, tarea 6).
        setMensajeError(
          "No pudimos enviar el enlace de acceso. Verifica el correo e inténtalo de nuevo en unos minutos."
        );
        setEstado("error");
        return;
      }
      setEstado("enviado");
    } catch {
      setMensajeError("No fue posible contactar el servicio de autenticación.");
      setEstado("error");
    }
  }

  if (!supabaseConfigurado) {
    if (modoLocal) {
      return <FormularioLoginLocal />;
    }
    return (
      <p role="alert">
        La autenticación aún no está configurada en este entorno: faltan las
        credenciales de Supabase.
      </p>
    );
  }

  if (estado === "enviado") {
    return (
      <p role="status">
        Revisa tu correo: enviamos un enlace de acceso de un solo uso. Ábrelo
        en este mismo dispositivo.
      </p>
    );
  }

  return (
    <form onSubmit={manejarEnvio}>
      <label>
        Correo registrado
        <input
          type="email"
          required
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          placeholder="tu@correo.com"
        />
      </label>
      <button type="submit" disabled={estado === "enviando"}>
        {estado === "enviando" ? "Enviando…" : "Enviarme enlace de acceso"}
      </button>
      {estado === "error" && <p role="alert">{mensajeError}</p>}
    </form>
  );
}
