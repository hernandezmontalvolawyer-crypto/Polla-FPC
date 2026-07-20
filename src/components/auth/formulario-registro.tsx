"use client";

import { useActionState } from "react";
import { registrarUsuario } from "@/actions/participante/registrar-usuario";
import type { ResultadoAccion } from "@/actions/tipos";

const estadoInicial: ResultadoAccion = {};

// HU-P01 - Formulario de autorregistro.
export function FormularioRegistro() {
  const [estado, accion, pendiente] = useActionState(
    registrarUsuario,
    estadoInicial
  );

  if (estado.exito) {
    return (
      <p role="status">
        Registro recibido: tu cupo queda pendiente de validación de pago. Ya
        puedes <a href="/login">iniciar sesión</a> con tu correo.
      </p>
    );
  }

  return (
    <form action={accion}>
      <div className="form-row">
        <label>
          Nombre completo
          <input type="text" name="nombre" required minLength={3} />
        </label>
        <label>
          Correo
          <input type="email" name="correo" required />
        </label>
      </div>
      <div className="form-row">
        <label>
          Teléfono
          <input type="tel" name="telefono" />
        </label>
        <label>
          Documento de identidad
          <input type="text" name="documento" />
        </label>
      </div>
      <div className="form-row">
        <label style={{ flexDirection: "row", alignItems: "flex-start", gap: "8px" }}>
          <input type="checkbox" name="acepta_terminos" required style={{ marginTop: "3px" }} />
          <span>
            He leído y acepto el{" "}
            <a href="/reglamento" target="_blank" rel="noopener noreferrer">
              reglamento
            </a>{" "}
            y el aviso de tratamiento de datos personales.
          </span>
        </label>
      </div>
      {estado.error && <p role="alert">{estado.error}</p>}
      <button type="submit" disabled={pendiente}>
        {pendiente ? "Registrando…" : "Registrarme"}
      </button>
    </form>
  );
}
