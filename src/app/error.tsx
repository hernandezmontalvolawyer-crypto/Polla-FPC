"use client";

// Límite de errores para rutas de la aplicación. Evita que un fallo temporal
// de datos deje al participante ante una pantalla técnica sin salida.
export default function PaginaError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  void error;

  return (
    <main>
      <section className="estado-vacio" role="alert">
        <strong>No pudimos cargar esta sección</strong>
        <p>
          Puede ser un problema temporal. Intenta de nuevo; si persiste,
          comunícate con la administración de la polla.
        </p>
        <button type="button" className="button" onClick={reset}>
          Reintentar
        </button>
      </section>
    </main>
  );
}
