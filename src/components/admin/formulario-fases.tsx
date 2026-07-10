"use client";

import { useActionState } from "react";
import { marcarCampeonYFinalistas } from "@/actions/admin/marcar-campeon-y-finalistas";
import { marcarClasificados } from "@/actions/admin/marcar-clasificados";
import type { ResultadoAccion } from "@/actions/tipos";

type EquipoOpcion = { id: number; nombre: string };

const estadoInicial: ResultadoAccion = {};

// HU-A05 - Formularios de hitos oficiales del torneo.
export function FormularioClasificados({
  equipos,
  clasificadosActuales,
}: {
  equipos: EquipoOpcion[];
  clasificadosActuales: number[];
}) {
  const [estado, accion, pendiente] = useActionState(
    marcarClasificados,
    estadoInicial
  );

  return (
    <form action={accion}>
      <fieldset>
        <legend>Clasificados oficiales a cuadrangulares</legend>
        <div className="grid-cards">
          {equipos.map((equipo) => (
            <label key={equipo.id}>
              <span>
                <input
                  type="checkbox"
                  name="clasificados"
                  value={equipo.id}
                  defaultChecked={clasificadosActuales.includes(equipo.id)}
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
          Clasificados oficiales guardados y categoria 3 recalculada.
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando..." : "Guardar clasificados oficiales"}
      </button>
    </form>
  );
}

export function FormularioFinal({
  equipos,
  actual,
}: {
  equipos: EquipoOpcion[];
  actual: {
    campeonId: number | null;
    finalista1Id: number | null;
    finalista2Id: number | null;
  };
}) {
  const [estado, accion, pendiente] = useActionState(
    marcarCampeonYFinalistas,
    estadoInicial
  );

  return (
    <form action={accion}>
      <fieldset>
        <legend>Finalistas y campeon oficiales</legend>
        <div className="form-row">
          <label>
            Finalista 1
            <select
              name="finalista_1"
              required
              defaultValue={actual.finalista1Id ?? ""}
            >
              <option value="" disabled>
                Selecciona
              </option>
              {equipos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </label>
          <label>
            Finalista 2
            <select
              name="finalista_2"
              required
              defaultValue={actual.finalista2Id ?? ""}
            >
              <option value="" disabled>
                Selecciona
              </option>
              {equipos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </label>
          <label>
            Campeon
            <select name="campeon" required defaultValue={actual.campeonId ?? ""}>
              <option value="" disabled>
                Selecciona
              </option>
              {equipos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>

      {estado.error && <p role="alert">{estado.error}</p>}
      {estado.exito && (
        <p role="status">
          Campeon y finalistas guardados; categorias 1 y 2 recalculadas.
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando..." : "Guardar campeon y finalistas"}
      </button>
    </form>
  );
}
