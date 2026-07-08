"use client";

import { useState } from "react";
import { crearClienteSupabaseNavegador } from "@/lib/supabase/client";

type Props = {
  // Calculado en el servidor: evita instanciar el cliente Supabase en el
  // navegador cuando las credenciales públicas no están configuradas.
  supabaseConfigurado: boolean;
};

// HU-P02 — Autenticación por magic link (Supabase Auth): el participante
// recibe un enlace de un solo uso en su correo; no hay contraseñas que
// administrar (arquitectura, sección (b)).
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
      setMensajeError("No fue posible contactar el servicio de autenticación.");
      setEstado("error");
    }
  }

  if (!supabaseConfigurado) {
    return (
      <p role="alert">
        La autenticación aún no está configurada en este entorno (faltan las
        credenciales de Supabase — ver README).
      </p>
    );
  }

  if (estado === "enviado") {
    return (
      <p role="status">
        ✔ Revisa tu correo: te enviamos un enlace de acceso de un solo uso.
        Ábrelo en este mismo dispositivo.
      </p>
    );
  }

  return (
    <form onSubmit={manejarEnvio}>
      <label>
        Correo registrado{" "}
        <input
          type="email"
          required
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
        />
      </label>{" "}
      <button type="submit" disabled={estado === "enviando"}>
        {estado === "enviando" ? "Enviando…" : "Enviarme el enlace de acceso"}
      </button>
      {estado === "error" && <p role="alert">⚠ {mensajeError}</p>}
    </form>
  );
}
