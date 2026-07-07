"use client";

import { useActionState } from "react";
import { enviarPrediccionInicial } from "@/actions/participante/enviar-prediccion-inicial";
import type { ResultadoAccion } from "@/actions/tipos";

type EquipoOpcion = { id: number; nombre: string };

type Props = {
  equipos: EquipoOpcion[];
  prediccionActual: {
    campeonId: number | null;
    finalista1Id: number | null;
    finalista2Id: number | null;
    clasificadosIds: number[];
  } | null;
};

const estadoInicial: ResultadoAccion = {};

// Formulario HU-P03. Los atributos `required` y la selección limitada son
// cortesía de UX sin valor de seguridad: la validación vinculante (cierre a
// 24 h de la Fecha 1, integridad D.4) ocurre en la Server Action.
export function FormularioPrediccionInicial({
  equipos,
  prediccionActual,
}: Props) {
  const [estado, accion, pendiente] = useActionState(
    enviarPrediccionInicial,
    estadoInicial
  );

  return (
    <form action={accion}>
      <fieldset>
        <legend>Campeón (25 puntos)</legend>
        <select
          name="campeon"
          required
          defaultValue={prediccionActual?.campeonId ?? ""}
        >
          <option value="" disabled>
            — Selecciona el campeón —
          </option>
          {equipos.map((equipo) => (
            <option key={equipo.id} value={equipo.id}>
              {equipo.nombre}
            </option>
          ))}
        </select>
      </fieldset>

      <fieldset>
        <legend>Finalistas (20 puntos — par exacto, sin orden)</legend>
        <select
          name="finalista_1"
          required
          defaultValue={prediccionActual?.finalista1Id ?? ""}
        >
          <option value="" disabled>
            — Finalista 1 —
          </option>
          {equipos.map((equipo) => (
            <option key={equipo.id} value={equipo.id}>
              {equipo.nombre}
            </option>
          ))}
        </select>
        <select
          name="finalista_2"
          required
          defaultValue={prediccionActual?.finalista2Id ?? ""}
        >
          <option value="" disabled>
            — Finalista 2 —
          </option>
          {equipos.map((equipo) => (
            <option key={equipo.id} value={equipo.id}>
              {equipo.nombre}
            </option>
          ))}
        </select>
      </fieldset>

      <fieldset>
        <legend>
          Clasificados a cuadrangulares (10 puntos por acierto — marca
          exactamente 8)
        </legend>
        {equipos.map((equipo) => (
          <label key={equipo.id} style={{ display: "block" }}>
            <input
              type="checkbox"
              name="clasificados"
              value={equipo.id}
              defaultChecked={
                prediccionActual?.clasificadosIds.includes(equipo.id) ?? false
              }
            />{" "}
            {equipo.nombre}
          </label>
        ))}
      </fieldset>

      {estado.error && <p role="alert">⚠ {estado.error}</p>}
      {estado.exito && (
        <p role="status">
          ✔ Predicción inicial guardada. El timestamp de este envío es tu
          criterio de desempate; puedes editarla hasta el cierre (cada edición
          actualiza el timestamp).
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar predicción inicial"}
      </button>
    </form>
  );
}
