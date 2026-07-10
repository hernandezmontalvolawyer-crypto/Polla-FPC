"use client";

import { useState } from "react";
import { crearClienteSupabaseNavegador } from "@/lib/supabase/client";

type Props = {
  supabaseConfigurado: boolean;
};

// HU-P02 - Autenticacion por magic link (Supabase Auth).
export function FormularioLogin({ supabaseConfigurado }: Props) {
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
        setMensajeError(error.message);
        setEstado("error");
        return;
      }
      setEstado("enviado");
    } catch {
      setMensajeError("No fue posible contactar el servicio de autenticacion.");
      setEstado("error");
    }
  }

  if (!supabaseConfigurado) {
    return (
      <p role="alert">
        La autenticacion aun no esta configurada en este entorno: faltan las
        credenciales de Supabase.
      </p>
    );
  }

  if (estado === "enviado") {
    return (
      <p role="status">
        Revisa tu correo: enviamos un enlace de acceso de un solo uso. Abrelo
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
        {estado === "enviando" ? "Enviando..." : "Enviarme enlace de acceso"}
      </button>
      {estado === "error" && <p role="alert">{mensajeError}</p>}
    </form>
  );
}
