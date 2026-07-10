"use client";

import { useActionState, useState } from "react";
import { eliminarPartido } from "@/actions/admin/eliminar-partido";
import { programarPartido } from "@/actions/admin/programar-partido";
import { reprogramarPartido } from "@/actions/admin/reprogramar-partido";
import type { ResultadoAccion } from "@/actions/tipos";

type EquipoOpcion = { id: number; nombre: string };

const estadoInicial: ResultadoAccion = {};

const JORNADA_MAXIMA: Record<string, number> = {
  fase_1: 19,
  fase_2: 6,
  fase_3: 2,
};

// HU-A03 - Alta de un partido del fixture. La fecha/hora se captura en hora
// Colombia; el cierre de predicciones (inicio - 1 h) lo calcula el servidor.
export function FormularioProgramarPartido({
  equipos,
}: {
  equipos: EquipoOpcion[];
}) {
  const [estado, accion, pendiente] = useActionState(
    programarPartido,
    estadoInicial
  );
  const [fase, setFase] = useState("fase_1");

  return (
    <form action={accion}>
      <fieldset>
        <legend>Programar partido</legend>
        <div className="form-row">
          <label>
            Fase
            <select
              name="fase"
              required
              value={fase}
              onChange={(e) => setFase(e.target.value)}
            >
              <option value="fase_1">Fase I — Todos contra Todos</option>
              <option value="fase_2">Fase II — Cuadrangulares</option>
              <option value="fase_3">Fase III — Final</option>
            </select>
          </label>
          <label>
            Jornada
            <input
              type="number"
              name="jornada"
              min={1}
              max={JORNADA_MAXIMA[fase]}
              required
              placeholder={`1–${JORNADA_MAXIMA[fase]}`}
            />
          </label>
          {fase === "fase_2" && (
            <label>
              Grupo
              <select name="grupo" required defaultValue="">
                <option value="" disabled>
                  Selecciona
                </option>
                <option value="A">Grupo A</option>
                <option value="B">Grupo B</option>
              </select>
            </label>
          )}
        </div>
        <div className="form-row">
          <label>
            Equipo local
            <select name="equipo_local" required defaultValue="">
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
            Equipo visitante
            <select name="equipo_visitante" required defaultValue="">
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
            Inicio (hora Colombia)
            <input type="datetime-local" name="fecha_hora" required />
          </label>
        </div>
      </fieldset>

      {estado.error && <p role="alert">{estado.error}</p>}
      {estado.exito && (
        <p role="status">
          Partido programado; el cierre de predicciones quedo fijado 1 hora
          antes del inicio.
        </p>
      )}

      <button type="submit" disabled={pendiente}>
        {pendiente ? "Guardando..." : "Programar partido"}
      </button>
    </form>
  );
}

// HU-A03 - Reprogramacion inline (aplazamientos). El servidor recalcula el
// cierre de predicciones con la nueva hora.
export function FormularioReprogramarPartido({
  partidoId,
  fechaHoraActualCot,
}: {
  partidoId: number;
  fechaHoraActualCot: string;
}) {
  const [estado, accion, pendiente] = useActionState(
    reprogramarPartido,
    estadoInicial
  );

  return (
    <form action={accion} className="compact-actions">
      <input type="hidden" name="partido_id" value={partidoId} />
      <input
        type="datetime-local"
        name="fecha_hora"
        defaultValue={fechaHoraActualCot}
        required
        aria-label="Nueva fecha y hora (hora Colombia)"
      />
      <button type="submit" className="button secondary" disabled={pendiente}>
        {pendiente ? "Guardando..." : "Reprogramar"}
      </button>
      {estado.error && <p role="alert">{estado.error}</p>}
      {estado.exito && <p role="status">Partido reprogramado.</p>}
    </form>
  );
}

// HU-A03 - Eliminacion de un partido creado por error (sin predicciones,
// puntajes ni resultado asociados).
export function FormularioEliminarPartido({
  partidoId,
}: {
  partidoId: number;
}) {
  const [estado, accion, pendiente] = useActionState(
    eliminarPartido,
    estadoInicial
  );

  return (
    <form
      action={accion}
      className="compact-actions"
      onSubmit={(e) => {
        if (!window.confirm("¿Eliminar este partido del calendario?")) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="partido_id" value={partidoId} />
      <button type="submit" className="button danger" disabled={pendiente}>
        {pendiente ? "Eliminando..." : "Eliminar"}
      </button>
      {estado.error && <p role="alert">{estado.error}</p>}
    </form>
  );
}
