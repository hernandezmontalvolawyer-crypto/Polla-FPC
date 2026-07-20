// Skeleton genérico de página: encabezado + bloques de contenido con shimmer.

export function EsqueletoPagina({ filas = 3 }: { filas?: number }) {
  return (
    <main aria-busy="true" aria-label="Cargando contenido">
      <div
        className="skeleton"
        style={{ height: "130px", marginBottom: "20px" }}
      />
      <div style={{ display: "grid", gap: "14px" }}>
        {Array.from({ length: filas }).map((_, indice) => (
          <div key={indice} className="skeleton" style={{ height: "110px" }} />
        ))}
      </div>
    </main>
  );
}
