"use client";

import { useActionState, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { enviarPrediccionPartido } from "@/actions/participante/enviar-prediccion-partido";
import type { ResultadoAccion } from "@/actions/tipos";
import { useEnvioTardando, useEstadoConexion } from "@/lib/hooks/usar-estado-conexion";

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

// Stepper de goles: control táctil con botones +/− sobre el mismo input
// numérico que envía el formulario (la Server Action sigue validando).
function StepperGoles({
  name,
  etiqueta,
  valorInicial,
}: {
  name: string;
  etiqueta: string;
  valorInicial: number | null;
}) {
  const [valor, setValor] = useState<number | "">(valorInicial ?? "");

  const ajustar = (delta: number) =>
    setValor((previo) => {
      const base = previo === "" ? (delta > 0 ? -1 : 1) : previo;
      return Math.max(0, Math.min(99, base + delta));
    });

  return (
    <label>
      {etiqueta}
      <div className="stepper">
        <button
          type="button"
          onClick={() => ajustar(-1)}
          aria-label={`Restar un gol a ${etiqueta}`}
        >
          <Minus size={18} aria-hidden="true" />
        </button>
        <input
          type="number"
          name={name}
          min={0}
          max={99}
          required
          inputMode="numeric"
          value={valor}
          onChange={(e) =>
            setValor(
              e.target.value === ""
                ? ""
                : Math.max(0, Math.min(99, Number(e.target.value)))
            )
          }
        />
        <button
          type="button"
          onClick={() => ajustar(1)}
          aria-label={`Sumar un gol a ${etiqueta}`}
        >
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>
    </label>
  );
}

// Formulario HU-P04. La validación vinculante ocurre en la Server Action.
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
  const enLinea = useEstadoConexion();
  const tardando = useEnvioTardando(pendiente);

  return (
    <form action={accion}>
      <input type="hidden" name="partido_id" value={partidoId} />

      {!enLinea && (
        <p role="alert">
          Sin conexión a internet: tu predicción NO se ha enviado. Reconéctate
          para poder guardarla.
        </p>
      )}

      <fieldset>
        <legend>Marcador exacto (5 pts)</legend>
        <div className="score-form-row">
          <StepperGoles
            name="goles_local"
            etiqueta={nombreLocal}
            valorInicial={prediccionActual?.golesLocal ?? null}
          />
          <span className="separador" aria-hidden="true">
            :
          </span>
          <StepperGoles
            name="goles_visitante"
            etiqueta={nombreVisitante}
            valorInicial={prediccionActual?.golesVisitante ?? null}
          />
        </div>
      </fieldset>

      <fieldset>
        <legend>Goleador (2 pts, opcional)</legend>
        <select
          name="goleador"
          aria-label="Goleador (opcional)"
          defaultValue={prediccionActual?.goleadorId ?? ""}
        >
          <option value="">Sin predicción de goleador</option>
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
          Predicción guardada. Puedes editarla hasta 1 hora antes del partido.
        </p>
      )}
      {tardando && (
        <p role="status">
          Esto está tardando más de lo normal — si tu conexión es
          intermitente, espera un momento. Tu envío anterior sigue vigente
          hasta que este termine; no se duplica ni se pierde.
        </p>
      )}

      <button type="submit" disabled={pendiente || !enLinea}>
        {pendiente ? "Guardando…" : "Guardar predicción"}
      </button>
    </form>
  );
}
