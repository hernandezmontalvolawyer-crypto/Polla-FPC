"use client";

import { useActionState } from "react";
import { enviarPrediccionPartido } from "@/actions/participante/enviar-prediccion-partido";
import type { ResultadoAccion } from "@/actions/tipos";

type JugadorOpcion = { id: number; nombre: string };

type Props = {
  partidoId: number;
  nombreLocal: string;
  nombreVisitante: string;
  jugadoresLocal: JugadorOpcion[];
  jugadoresVisitante: JugadorOpcion[];
  prediccionActual: {
    golesLocal: number;
    golesVisitante: number;
    goleadorId: number | null;
  } | null;
};

const estadoInicial: ResultadoAccion = {};

// Formulario HU-P04. Marcador exacto (cat. 5), ganador/empate derivado del
// marcador (cat. 6) y goleador (cat. 7). La lista de goleadores solo incluye
// jugadores de los dos equipos — no existe opción de autogol por diseño.
// Validación vinculante en la Server Action (cierre 1 h antes, nómina).
export function FormularioPrediccionPartido({
  partidoId,
  nombreLocal,
  nombreVisitante,
  jugadoresLocal,
  jugadoresVisitante,
  prediccionActual,
}: Props) {
  const [estado, accion, pendiente] = useActionState(
    enviarPrediccionPartido,
    estadoInicial
  );

  return (
    <form action={accion}>
      <input type="hidden" name="partido_id" value={partidoId} />

      <fieldset>
        <legend>
          Marcador exacto (5 puntos) — el ganador/empate (3 puntos) se deriva
          de tu marcador
        </legend>
        <label>
          {nombreLocal}{" "}
          <input
            type="number"
            name="goles_local"
            min={0}
            max={99}
            required
            defaultValue={prediccionActual?.golesLocal ?? ""}
          />
        </label>{" "}
        —{" "}
        <label>
          <input
            type="number"
            name="goles_visitante"
            min={0}
            max={99}
            required
            defaultValue={prediccionActual?.golesVisitante ?? ""}
          />{" "}
          {nombreVisitante}
        </label>
      </fieldset>

      <fieldset>
        <legend>Goleador (2 puntos — opcional)</legend>
        <select
          name="goleador"
          defaultValue={prediccionActual?.goleadorId ?? ""}
        >
          <option value="">— Sin predicción de goleador —</option>
          <optgroup label={nombreLocal}>
            {jugadoresLocal.map((jugador) => (
              <option key={jugador.id} value={jugador.id}>
                {jugador.nombre}
              </option>
            ))}
          </optgroup>
          <optgroup label={nombreVisitante}>
            {jugadoresVisitante.map((jugador) => (
              <option key={jugador.id} value={jugador.id}>
                {jugador.nombre}
              </option>
            ))}
          </optgroup>
        </select>
      </fieldset>

      {estado.error && <p role="alert">⚠ {estado.error}</p>}
      {estado.exito && (
        <p role="status">
          ✔ Predicción guardada. Puedes editarla hasta 1 hora antes del
          partido.
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar predicción"}
      </button>
    </form>
  );
}
