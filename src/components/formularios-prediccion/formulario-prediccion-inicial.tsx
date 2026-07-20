"use client";

import { useActionState, useState } from "react";
import { enviarPrediccionInicial } from "@/actions/participante/enviar-prediccion-inicial";
import type { ResultadoAccion } from "@/actions/tipos";
import { EscudoEquipo } from "@/components/ui/escudo-equipo";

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

// Formulario HU-P03. La validación vinculante ocurre en la Server Action;
// el contador de clasificados es solo ayuda visual.
export function FormularioPrediccionInicial({
  equipos,
  prediccionActual,
}: Props) {
  const [estado, accion, pendiente] = useActionState(
    enviarPrediccionInicial,
    estadoInicial
  );
  const [seleccionados, setSeleccionados] = useState<Set<number>>(
    () => new Set(prediccionActual?.clasificadosIds ?? [])
  );

  const alternarClasificado = (id: number, marcado: boolean) =>
    setSeleccionados((previos) => {
      const siguientes = new Set(previos);
      if (marcado) {
        siguientes.add(id);
      } else {
        siguientes.delete(id);
      }
      return siguientes;
    });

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
            Selecciona el campeón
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
        <legend>Clasificados a cuadrangulares (10 pts por acierto)</legend>
        <p
          style={{ margin: 0, color: "var(--graderia)", fontSize: "0.85rem" }}
        >
          Marca exactamente 8 equipos · llevas{" "}
          <span
            className={`badge ${seleccionados.size === 8 ? "" : "warning"}`}
          >
            {seleccionados.size} / 8
          </span>
        </p>
        <div className="chips-equipos">
          {equipos.map((equipo) => (
            <label key={equipo.id} className="chip-equipo">
              <input
                type="checkbox"
                name="clasificados"
                value={equipo.id}
                checked={seleccionados.has(equipo.id)}
                onChange={(e) =>
                  alternarClasificado(equipo.id, e.target.checked)
                }
              />
              <EscudoEquipo nombre={equipo.nombre} tamano="sm" />
              {equipo.nombre}
            </label>
          ))}
        </div>
      </fieldset>

      {estado.error && <p role="alert">{estado.error}</p>}
      {estado.exito && (
        <p role="status">
          Predicción inicial guardada. Puedes editarla hasta el cierre; cada
          edición actualiza el timestamp de desempate.
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar predicción inicial"}
      </button>
    </form>
  );
}
