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

// Formulario HU-P04. La validacion vinculante ocurre en la Server Action.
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
        <legend>Marcador exacto</legend>
        <div className="score-form-row">
          <label>
            {nombreLocal}
            <input
              type="number"
              name="goles_local"
              min={0}
              max={99}
              required
              defaultValue={prediccionActual?.golesLocal ?? ""}
            />
          </label>
          <label>
            {nombreVisitante}
            <input
              type="number"
              name="goles_visitante"
              min={0}
              max={99}
              required
              defaultValue={prediccionActual?.golesVisitante ?? ""}
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Goleador (opcional)</legend>
        <select
          name="goleador"
          defaultValue={prediccionActual?.goleadorId ?? ""}
        >
          <option value="">Sin prediccion de goleador</option>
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

      {estado.error && <p role="alert">{estado.error}</p>}
      {estado.exito && (
        <p role="status">
          Prediccion guardada. Puedes editarla hasta 1 hora antes del partido.
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando..." : "Guardar prediccion"}
      </button>
    </form>
  );
}
