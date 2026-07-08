"use client";

import { useActionState, useState } from "react";
import { cargarResultado } from "@/actions/admin/cargar-resultado";
import type { ResultadoAccion } from "@/actions/tipos";

type JugadorOpcion = { id: number; nombre: string };
type FilaGol = { jugadorId: number | null; esAutogol: boolean };

type Props = {
  partidoId: number;
  fase: "fase_1" | "fase_2" | "fase_3";
  equipoLocal: { id: number; nombre: string };
  equipoVisitante: { id: number; nombre: string };
  jugadoresLocal: JugadorOpcion[];
  jugadoresVisitante: JugadorOpcion[];
  resultadoActual: {
    golesLocal: number;
    golesVisitante: number;
    equipoGanadorId: number | null;
    goleadores: FilaGol[];
  } | null;
};

const estadoInicial: ResultadoAccion = {};

// Formulario HU-A04 de ingreso manual del resultado oficial. Una fila por
// gol: goleador identificado o autogol (los autogoles cuentan para el
// marcador pero se excluyen de la categoría goleador). La validación
// vinculante (marcador vs. filas, nómina, predicciones cerradas) vive en la
// Server Action.
export function FormularioResultado({
  partidoId,
  fase,
  equipoLocal,
  equipoVisitante,
  jugadoresLocal,
  jugadoresVisitante,
  resultadoActual,
}: Props) {
  const [estado, accion, pendiente] = useActionState(
    cargarResultado,
    estadoInicial
  );
  const [filas, setFilas] = useState<FilaGol[]>(
    resultadoActual?.goleadores ?? []
  );

  const agregarFila = () =>
    setFilas((previas) => [...previas, { jugadorId: null, esAutogol: false }]);
  const quitarFila = (indice: number) =>
    setFilas((previas) => previas.filter((_, i) => i !== indice));
  const actualizarFila = (indice: number, cambio: Partial<FilaGol>) =>
    setFilas((previas) =>
      previas.map((fila, i) => (i === indice ? { ...fila, ...cambio } : fila))
    );

  return (
    <form action={accion}>
      <input type="hidden" name="partido_id" value={partidoId} />
      <input type="hidden" name="goleadores" value={JSON.stringify(filas)} />

      <fieldset>
        <legend>Marcador final</legend>
        <label>
          {equipoLocal.nombre}{" "}
          <input
            type="number"
            name="goles_local"
            min={0}
            max={99}
            required
            defaultValue={resultadoActual?.golesLocal ?? ""}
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
            defaultValue={resultadoActual?.golesVisitante ?? ""}
          />{" "}
          {equipoVisitante.nombre}
        </label>
      </fieldset>

      <fieldset>
        <legend>
          Goles del partido (una fila por gol, incluidos autogoles)
        </legend>
        {filas.length === 0 && <p>Sin goles registrados (marcador 0 — 0).</p>}
        {filas.map((fila, indice) => (
          <div key={indice}>
            <select
              value={fila.jugadorId ?? ""}
              onChange={(e) =>
                actualizarFila(indice, {
                  jugadorId: e.target.value === "" ? null : Number(e.target.value),
                })
              }
            >
              <option value="">
                {fila.esAutogol ? "— Autogol sin identificar —" : "— Selecciona goleador —"}
              </option>
              <optgroup label={equipoLocal.nombre}>
                {jugadoresLocal.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nombre}
                  </option>
                ))}
              </optgroup>
              <optgroup label={equipoVisitante.nombre}>
                {jugadoresVisitante.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nombre}
                  </option>
                ))}
              </optgroup>
            </select>{" "}
            <label>
              <input
                type="checkbox"
                checked={fila.esAutogol}
                onChange={(e) =>
                  actualizarFila(indice, { esAutogol: e.target.checked })
                }
              />{" "}
              Autogol
            </label>{" "}
            <button type="button" onClick={() => quitarFila(indice)}>
              Quitar
            </button>
          </div>
        ))}
        <button type="button" onClick={agregarFila}>
          Agregar gol
        </button>
      </fieldset>

      {fase !== "fase_1" && (
        <fieldset>
          <legend>
            Clasificado de la llave (fase eliminatoria — penales/prórroga según
            reglamento)
          </legend>
          <select
            name="ganador_llave"
            defaultValue={resultadoActual?.equipoGanadorId ?? ""}
          >
            <option value="">
              — Derivar del marcador (partido que no define la llave) —
            </option>
            <option value={equipoLocal.id}>{equipoLocal.nombre}</option>
            <option value={equipoVisitante.id}>{equipoVisitante.nombre}</option>
          </select>
          <p>
            Si este partido define la llave, marca el equipo que clasifica
            según el reglamento (puede no coincidir con el ganador del partido
            individual). La categoría &quot;ganador/empate&quot; se puntúa
            contra este valor.
          </p>
        </fieldset>
      )}

      {estado.error && <p role="alert">⚠ {estado.error}</p>}
      {estado.exito && (
        <p role="status">
          ✔ Resultado guardado y puntajes recalculados (categorías 5, 6 y 7).
          El cambio quedó en la bitácora de auditoría.
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando y recalculando…" : "Guardar resultado oficial"}
      </button>
    </form>
  );
}
