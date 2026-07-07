// HU-P04 — Envío de predicción por partido (marcador, ganador/empate, goleador).
// TODO: formulario con cierre 1 h antes del partido (server-side, D.1/D.2).
// Bloqueado parcialmente por [COMPLETAR] #5 del PRD (fuente de la nómina).
export default async function PaginaPrediccionPartido({
  params,
}: {
  params: Promise<{ partidoId: string }>;
}) {
  const { partidoId } = await params;
  return (
    <main>
      <h1>Predicción del partido {partidoId}</h1>
      <p>Pendiente de implementación (HU-P04).</p>
    </main>
  );
}
