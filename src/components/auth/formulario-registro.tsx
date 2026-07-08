"use client";

import { useActionState } from "react";
import { registrarUsuario } from "@/actions/participante/registrar-usuario";
import type { ResultadoAccion } from "@/actions/tipos";

const estadoInicial: ResultadoAccion = {};

// HU-P01 — Formulario de autorregistro. Las reglas vinculantes (fecha límite,
// unicidad, cupo 50) viven en la Server Action; aquí solo hay cortesía de UX.
export function FormularioRegistro() {
  const [estado, accion, pendiente] = useActionState(
    registrarUsuario,
    estadoInicial
  );

  if (estado.exito) {
    return (
      <p role="status">
        ✔ Registro recibido: tu cupo queda <strong>pendiente de validación
        de pago</strong>. Realiza el pago de $50.000 según las instrucciones
        del administrador; cuando lo valide, tu participación quedará activa.
        Ya puedes <a href="/login">iniciar sesión</a> con tu correo.
      </p>
    );
  }

  return (
    <form action={accion}>
      <label>
        Nombre completo{" "}
        <input type="text" name="nombre" required minLength={3} />
      </label>
      <br />
      <label>
        Correo (será tu medio de acceso){" "}
        <input type="email" name="correo" required />
      </label>
      <br />
      <label>
        Teléfono <input type="tel" name="telefono" />
      </label>
      <br />
      <label>
        Documento de identidad (opcional){" "}
        <input type="text" name="documento" />
      </label>
      <br />
      {estado.error && <p role="alert">⚠ {estado.error}</p>}
      <button type="submit" disabled={pendiente}>
        {pendiente ? "Registrando…" : "Registrarme"}
      </button>
    </form>
  );
}
