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
        Registro recibido: tu cupo queda pendiente de validacion de pago. Ya
        puedes <a href="/login">iniciar sesion</a> con tu correo.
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
          Telefono
          <input type="tel" name="telefono" />
        </label>
        <label>
          Documento de identidad
          <input type="text" name="documento" />
        </label>
      </div>
      {estado.error && <p role="alert">{estado.error}</p>}
      <button type="submit" disabled={pendiente}>
        {pendiente ? "Registrando..." : "Registrarme"}
      </button>
    </form>
  );
}
