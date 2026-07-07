// Orquestador del cálculo de puntajes de un partido (HU-A04): al guardar un
// resultado oficial, calcula las categorías 5, 6 y 7 para todos los
// participantes con predicción en ese partido y persiste los `puntaje`.
// Idempotente: una edición de resultado dispara recálculo, no duplicación.
// TODO: implementar en el prompt del motor de puntuación.
export async function calcularPuntajesPartido(): Promise<never> {
  throw new Error(
    "No implementado: orquestador de puntajes por partido — prompt posterior."
  );
}
