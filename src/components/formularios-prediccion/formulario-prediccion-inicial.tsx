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

// Formulario HU-P03. La validacion vinculante ocurre en la Server Action.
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
        <legend>Campeon (25 puntos)</legend>
        <select
          name="campeon"
          required
          defaultValue={prediccionActual?.campeonId ?? ""}
        >
          <option value="" disabled>
            Selecciona el campeon
          </option>
          {equipos.map((equipo) => (
            <option key={equipo.id} value={equipo.id}>
              {equipo.nombre}
            </option>
          ))}
        </select>
      </fieldset>

      <fieldset>
        <legend>Finalistas (20 puntos - par exacto, sin orden)</legend>
        <div className="form-row">
          <label>
            Finalista 1
            <select
              name="finalista_1"
              required
              defaultValue={prediccionActual?.finalista1Id ?? ""}
            >
              <option value="" disabled>
                Selecciona finalista
              </option>
              {equipos.map((equipo) => (
                <option key={equipo.id} value={equipo.id}>
                  {equipo.nombre}
                </option>
              ))}
            </select>
          </label>
          <label>
            Finalista 2
            <select
              name="finalista_2"
              required
              defaultValue={prediccionActual?.finalista2Id ?? ""}
            >
              <option value="" disabled>
                Selecciona finalista
              </option>
              {equipos.map((equipo) => (
                <option key={equipo.id} value={equipo.id}>
                  {equipo.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Clasificados a cuadrangulares (marca exactamente 8)</legend>
        <div className="grid-cards">
          {equipos.map((equipo) => (
            <label key={equipo.id}>
              <span>
                <input
                  type="checkbox"
                  name="clasificados"
                  value={equipo.id}
                  defaultChecked={
                    prediccionActual?.clasificadosIds.includes(equipo.id) ??
                    false
                  }
                />{" "}
                {equipo.nombre}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {estado.error && <p role="alert">{estado.error}</p>}
      {estado.exito && (
        <p role="status">
          Prediccion inicial guardada. Puedes editarla hasta el cierre; cada
          edicion actualiza el timestamp de desempate.
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando..." : "Guardar prediccion inicial"}
      </button>
    </form>
  );
}
