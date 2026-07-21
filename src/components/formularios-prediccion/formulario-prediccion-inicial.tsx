"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { enviarPrediccionInicial } from "@/actions/participante/enviar-prediccion-inicial";
import type { ResultadoAccion } from "@/actions/tipos";
import { EscudoEquipo } from "@/components/ui/escudo-equipo";
import { useEnvioTardando, useEstadoConexion } from "@/lib/hooks/usar-estado-conexion";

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

// Formulario HU-P03. La validación VINCULANTE sigue ocurriendo en la Server
// Action (enviar-prediccion-inicial.ts, sin cambios): lo de aquí es
// prevención de error en el momento de la interacción (Eslabón 5, tarea 3)
// — mensajes en lenguaje llano mientras el participante completa el
// formulario, y una confirmación explícita con resumen legible antes del
// envío definitivo, porque este formulario no admite corrección después del
// cierre y tiene efecto sobre el desempate económico de la polla.
export function FormularioPrediccionInicial({
  equipos,
  prediccionActual,
}: Props) {
  const [estado, accion, pendiente] = useActionState(
    enviarPrediccionInicial,
    estadoInicial
  );
  const enLinea = useEstadoConexion();
  const tardando = useEnvioTardando(pendiente);

  const [campeonId, setCampeonId] = useState<number | null>(
    prediccionActual?.campeonId ?? null
  );
  const [finalista1Id, setFinalista1Id] = useState<number | null>(
    prediccionActual?.finalista1Id ?? null
  );
  const [finalista2Id, setFinalista2Id] = useState<number | null>(
    prediccionActual?.finalista2Id ?? null
  );
  const [seleccionados, setSeleccionados] = useState<Set<number>>(
    () => new Set(prediccionActual?.clasificadosIds ?? [])
  );
  const [errorRevision, setErrorRevision] = useState<string | null>(null);

  const dialogoRef = useRef<HTMLDialogElement>(null);
  const campeonRef = useRef<HTMLSelectElement>(null);
  const finalista1Ref = useRef<HTMLSelectElement>(null);
  const finalista2Ref = useRef<HTMLSelectElement>(null);

  const equipoPorId = new Map(equipos.map((e) => [e.id, e.nombre]));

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

  // ── Coherencia en vivo (D.4) — mismas reglas que la Server Action, solo
  // para mostrar la pista mientras el participante todavía está eligiendo,
  // no para decidir si el envío es válido (eso lo hace siempre el servidor).
  const finalistasElegidos = finalista1Id !== null && finalista2Id !== null;
  const finalistasDistintos =
    finalistasElegidos && finalista1Id !== finalista2Id;
  const finalistasRepetidos = finalistasElegidos && !finalistasDistintos;

  const clasificadosCompletos = seleccionados.size === 8;

  const campeonEsFinalista =
    campeonId !== null &&
    (campeonId === finalista1Id || campeonId === finalista2Id);
  const mostrarAvisoCampeon =
    campeonId !== null && finalistasDistintos && !campeonEsFinalista;

  const finalistasEnClasificados =
    finalistasDistintos &&
    finalista1Id !== null &&
    finalista2Id !== null &&
    seleccionados.has(finalista1Id) &&
    seleccionados.has(finalista2Id);
  const mostrarAvisoClasificados =
    clasificadosCompletos && finalistasDistintos && !finalistasEnClasificados;

  function revisarYConfirmar() {
    if (campeonId === null) {
      setErrorRevision("Selecciona el campeón antes de continuar.");
      campeonRef.current?.focus();
      return;
    }
    if (finalista1Id === null || finalista2Id === null) {
      setErrorRevision("Selecciona los dos finalistas antes de continuar.");
      (finalista1Id === null ? finalista1Ref : finalista2Ref).current?.focus();
      return;
    }
    if (finalistasRepetidos) {
      setErrorRevision("Los dos finalistas deben ser equipos distintos.");
      finalista2Ref.current?.focus();
      return;
    }
    if (!clasificadosCompletos) {
      setErrorRevision(
        `Debes marcar exactamente 8 equipos como clasificados (llevas ${seleccionados.size}).`
      );
      return;
    }
    if (!campeonEsFinalista) {
      setErrorRevision("Tu campeón debe ser uno de tus dos finalistas.");
      campeonRef.current?.focus();
      return;
    }
    if (!finalistasEnClasificados) {
      setErrorRevision(
        "Tus dos finalistas deben estar entre tus 8 clasificados a cuadrangulares."
      );
      return;
    }
    setErrorRevision(null);
    dialogoRef.current?.showModal();
  }

  // El diálogo se cierra solo cuando el servidor ya respondió (éxito o
  // error): así el participante ve el resultado real en la página, nunca
  // detrás del modal.
  useEffect(() => {
    if ((estado.exito || estado.error) && dialogoRef.current?.open) {
      dialogoRef.current.close();
    }
  }, [estado]);

  const clasificadosOrdenados = equipos.filter((e) => seleccionados.has(e.id));

  return (
    <form action={accion}>
      {!enLinea && (
        <p role="alert">
          Sin conexión a internet: tu predicción NO se ha enviado. Reconéctate
          para poder guardarla — nada de lo que ya elegiste se pierde
          mientras tanto.
        </p>
      )}

      <fieldset>
        <legend>Campeón (25 puntos)</legend>
        <select
          ref={campeonRef}
          name="campeon"
          required
          aria-label="Equipo campeón"
          value={campeonId ?? ""}
          onChange={(e) =>
            setCampeonId(e.target.value === "" ? null : Number(e.target.value))
          }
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
        {mostrarAvisoCampeon && (
          <p className="pista-coherencia" role="status">
            Tu campeón debe ser uno de tus dos finalistas.
          </p>
        )}
      </fieldset>

      <fieldset>
        <legend>Finalistas (20 puntos — par exacto, sin orden)</legend>
        <div className="form-row">
          <label>
            Finalista 1
            <select
              ref={finalista1Ref}
              name="finalista_1"
              required
              value={finalista1Id ?? ""}
              onChange={(e) =>
                setFinalista1Id(
                  e.target.value === "" ? null : Number(e.target.value)
                )
              }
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
              ref={finalista2Ref}
              name="finalista_2"
              required
              value={finalista2Id ?? ""}
              onChange={(e) =>
                setFinalista2Id(
                  e.target.value === "" ? null : Number(e.target.value)
                )
              }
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
        {finalistasRepetidos && (
          <p className="pista-coherencia" role="status">
            Los dos finalistas deben ser equipos distintos.
          </p>
        )}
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
        {mostrarAvisoClasificados && (
          <p className="pista-coherencia" role="status">
            Tus dos finalistas deben estar entre tus 8 clasificados a
            cuadrangulares.
          </p>
        )}
      </fieldset>

      {errorRevision && <p role="alert">{errorRevision}</p>}
      {estado.error && <p role="alert">{estado.error}</p>}
      {estado.exito && (
        <p role="status">
          Predicción inicial guardada. Puedes editarla hasta el cierre; cada
          edición actualiza el timestamp de desempate.
        </p>
      )}
      {tardando && (
        <p role="status">
          Esto está tardando más de lo normal — si tu conexión es
          intermitente, espera un momento. Tu envío anterior sigue vigente
          hasta que este termine; no se duplica ni se pierde.
        </p>
      )}

      <button
        type="button"
        disabled={pendiente || !enLinea}
        onClick={revisarYConfirmar}
      >
        {pendiente ? "Guardando…" : "Revisar y confirmar"}
      </button>

      <dialog
        ref={dialogoRef}
        className="dialogo-confirmacion"
        aria-labelledby="titulo-confirmacion-prediccion"
      >
        <div className="dialogo-confirmacion-inner">
          <h2 id="titulo-confirmacion-prediccion">
            Confirma tu predicción inicial
          </h2>
          <p>
            Esta hora quedará sellada como tu criterio de desempate. Revisa
            que sea justo lo que quieres antes de confirmar.
          </p>
          <ul className="resumen-prediccion">
            <li>
              <strong>Campeón</strong>
              {campeonId !== null ? equipoPorId.get(campeonId) : "—"}
            </li>
            <li>
              <strong>Finalistas</strong>
              {finalista1Id !== null ? equipoPorId.get(finalista1Id) : "—"} y{" "}
              {finalista2Id !== null ? equipoPorId.get(finalista2Id) : "—"}
            </li>
            <li>
              <strong>8 clasificados a cuadrangulares</strong>
              {clasificadosOrdenados.map((e) => e.nombre).join(", ")}
            </li>
          </ul>
          <div className="dialogo-acciones">
            <button
              type="button"
              className="button secondary"
              onClick={() => dialogoRef.current?.close()}
            >
              Volver a editar
            </button>
            <button type="submit" disabled={pendiente || !enLinea}>
              {pendiente ? "Guardando…" : "Confirmar y enviar"}
            </button>
          </div>
        </div>
      </dialog>
    </form>
  );
}
