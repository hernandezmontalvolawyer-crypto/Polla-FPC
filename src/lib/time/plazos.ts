import { ahoraUtc } from "@/lib/time/cot";

// Fuente ÚNICA de las tres fechas críticas del calendario (D.1, D.2, D.3).
// Ningún otro módulo debe derivar estos plazos por su cuenta: todo el
// código que necesite un cierre importa de aquí. Ver
// docs/bitacora-mejoras.md, "Eslabón 2 — Reglas del certamen", para el
// porqué de la corrección de D.1 de abajo.
//
// Principio rector (igual que en cot.ts): toda comparación usa el reloj del
// servidor (ahoraUtc()), nunca el del cliente.

// ---------------------------------------------------------------------------
// D.3 — cierre de inscripciones
// ---------------------------------------------------------------------------

// Jueves 23 de julio de 2026, 23:59:59.999 COT (UTC−5 → 2026-07-24T04:59:59.999Z).
// Confirmada 2026-07-11 ([COMPLETAR] #6 del PRD). Único punto para cambiarla.
export const FECHA_LIMITE_INSCRIPCION_UTC = new Date(
  "2026-07-24T04:59:59.999Z"
);

// ¿Sigue abierta la inscripción? Evaluado SIEMPRE con el reloj del servidor.
export function estaAbiertaInscripcion(ahora: Date = ahoraUtc()): boolean {
  return ahora.getTime() <= FECHA_LIMITE_INSCRIPCION_UTC.getTime();
}

// ---------------------------------------------------------------------------
// D.2 — cierre por partido
// ---------------------------------------------------------------------------

export const HORAS_CIERRE_POR_PARTIDO = 1;
export const VENTANA_CIERRE_PARTIDO_MS = HORAS_CIERRE_POR_PARTIDO * 60 * 60 * 1000;

// hora_cierre_predicciones = fecha_hora_partido − 1 hora (modelo `partido`,
// HU-P04). El cierre de un partido no afecta a los demás.
export function calcularHoraCierrePredicciones(fechaHoraPartido: Date): Date {
  return new Date(fechaHoraPartido.getTime() - VENTANA_CIERRE_PARTIDO_MS);
}

// ¿Sigue abierto el formulario de predicción de un partido?
export function estaAbiertoParaPrediccion(
  horaCierrePredicciones: Date,
  ahora: Date = ahoraUtc()
): boolean {
  return ahora.getTime() < horaCierrePredicciones.getTime();
}

// ---------------------------------------------------------------------------
// D.1 — cierre de la predicción inicial (corregido: Eslabón 2)
// ---------------------------------------------------------------------------

export const HORAS_CIERRE_PREDICCION_INICIAL_ANTES_FECHA_1 = 24;
export const VENTANA_CIERRE_PREDICCION_INICIAL_MS =
  HORAS_CIERRE_PREDICCION_INICIAL_ANTES_FECHA_1 * 60 * 60 * 1000;

// Cierre "natural": inicio de la Fecha 1 − 24 horas (HU-P03, regla original).
function calcularCierrePrediccionInicialNatural(inicioFecha1: Date): Date {
  return new Date(inicioFecha1.getTime() - VENTANA_CIERRE_PREDICCION_INICIAL_MS);
}

// Invariante verificable (Eslabón 2, tarea 2): el cierre de inscripciones
// NUNCA puede ser posterior al cierre de la predicción inicial — si lo
// fuera, un participante podría inscribirse válidamente y quedar
// imposibilitado de predecir (perjuicio económico vía el desempate D.6).
//
// La función de abajo garantiza la invariante POR CONSTRUCCIÓN (toma el más
// tardío entre el cierre natural y el cierre de inscripciones), así que
// nunca debería poder violarse. Esta aserción es la red de seguridad: si un
// futuro cambio rompe esa construcción, falla de inmediato y de forma
// ruidosa (excepción no capturada) en vez de dejar pasar un cierre
// incorrecto en silencio hacia una decisión con efecto económico.
function verificarInvarianteInscripcionAntesDePrediccionInicial(
  cierrePrediccionInicial: Date
): void {
  if (
    FECHA_LIMITE_INSCRIPCION_UTC.getTime() > cierrePrediccionInicial.getTime()
  ) {
    throw new Error(
      "Invariante de plazos violada: el cierre de inscripciones " +
        `(${FECHA_LIMITE_INSCRIPCION_UTC.toISOString()}) es posterior al cierre ` +
        `de predicción inicial calculado (${cierrePrediccionInicial.toISOString()}). ` +
        "Eso permitiría una inscripción válida sin predicción inicial posible."
    );
  }
}

// Cierre EFECTIVO de la predicción inicial — decisión del propietario ante
// la colisión de plazos: los inscritos tardíos deben poder enviar su
// predicción inicial hasta el cierre de inscripciones, aunque eso sea
// después del cierre natural (Fecha 1 − 24 h). Por eso el cierre efectivo es
// el MÁS TARDÍO entre ambos: nunca es anterior al cierre de inscripciones.
//
// Devuelve null si la Fecha 1 aún no existe en el calendario: sin fecha de
// referencia el cierre natural no puede calcularse, así que el formulario
// permanece cerrado (comportamiento ya documentado en cierre-formulario.ts;
// es una limitación operativa — el administrador debe programar la Fecha 1
// con margen — no una ambigüedad de cómputo).
export function calcularCierrePrediccionInicial(
  inicioFecha1: Date | null
): Date | null {
  if (inicioFecha1 === null) {
    return null;
  }

  const cierreNatural = calcularCierrePrediccionInicialNatural(inicioFecha1);
  const cierreEfectivo =
    cierreNatural.getTime() > FECHA_LIMITE_INSCRIPCION_UTC.getTime()
      ? cierreNatural
      : FECHA_LIMITE_INSCRIPCION_UTC;

  verificarInvarianteInscripcionAntesDePrediccionInicial(cierreEfectivo);
  return cierreEfectivo;
}

// ¿Sigue abierta la predicción inicial?
export function estaAbiertaPrediccionInicial(
  cierrePrediccionInicial: Date,
  ahora: Date = ahoraUtc()
): boolean {
  return ahora.getTime() < cierrePrediccionInicial.getTime();
}

// Autocomprobación en tiempo de CARGA DEL MÓDULO (no de petición): ejecuta
// la invariante contra el peor caso posible (una Fecha 1 hipotética en el
// pasado remoto, donde el cierre natural sería muy anterior al cierre de
// inscripciones). Como es código de nivel de módulo, corre una sola vez
// cuando el proceso del servidor importa este archivo por primera vez —
// antes de atender ninguna petición real—, no en medio de la validación de
// un formulario. Si una regresión futura rompe la fórmula del "más tardío"
// de arriba, el proceso falla al arrancar en vez de servir un cierre
// incorrecto en producción.
verificarInvarianteInscripcionAntesDePrediccionInicial(
  calcularCierrePrediccionInicial(new Date(0)) as Date
);
