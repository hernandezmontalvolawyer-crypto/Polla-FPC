// HU-A04 — Ingreso manual del resultado oficial de un partido.
// Al guardar se dispara el cálculo de puntajes (categorías 5, 6 y 7).
export default async function PaginaAdminResultado({
  params,
}: {
  params: Promise<{ partidoId: string }>;
}) {
  const { partidoId } = await params;
  return (
    <main>
      <h1>Resultado oficial — partido {partidoId}</h1>
      <p>Pendiente de implementación (HU-A04).</p>
    </main>
  );
}
