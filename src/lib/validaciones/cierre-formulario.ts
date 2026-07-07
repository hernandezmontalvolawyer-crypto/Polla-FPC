// Validaciones de cierre temporal (D.1 / D.2): toda escritura en
// prediccion_inicial o prediccion_partido debe validarse aquí, dentro de la
// Server Action, contra hora_cierre_predicciones — nunca en el cliente.
// TODO: implementar junto con los formularios de predicción, apoyándose en
// las utilidades puras de src/lib/time/cot.ts.
export function validarCierreFormulario(): never {
  throw new Error(
    "No implementado: validación de cierre de formularios — prompt posterior."
  );
}
