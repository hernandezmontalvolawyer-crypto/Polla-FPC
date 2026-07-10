// HU-A04 - Ingreso manual del resultado oficial de un partido.
export default async function PaginaAdminResultado({
  params,
}: {
  params: Promise<{ partidoId: string }>;
}) {
  const { partidoId } = await params;
  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Resultado oficial</p>
        <h1>Partido {partidoId}</h1>
        <p>
          Al guardar un resultado se recalculan los puntajes y se registra la
          auditoria correspondiente.
        </p>
      </header>
      <section className="panel">
        <p role="status">Formulario pendiente de implementacion.</p>
      </section>
    </main>
  );
}
