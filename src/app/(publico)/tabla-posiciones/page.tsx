import {
  CATEGORIAS_ORDENADAS,
  obtenerTablaPosiciones,
} from "@/lib/scoring/tabla-general";

// HU-P05 - Tabla de posiciones publica con desglose por categoria.
export const dynamic = "force-dynamic";

const ENCABEZADOS: Record<(typeof CATEGORIAS_ORDENADAS)[number], string> = {
  campeon: "Campeon",
  finalistas: "Finalistas",
  clasificados_cuadrangulares: "Clasificados",
  resultado_exacto: "Resultado exacto",
  ganador_partido: "Ganador",
  goleador: "Goleador",
};

export default async function PaginaTablaPosiciones() {
  if (!process.env.DATABASE_URL) {
    return (
      <main>
        <header className="page-header">
          <p className="eyebrow">Ranking publico</p>
          <h1>Tabla de posiciones</h1>
        </header>
        <p role="alert">
          La base de datos aun no esta configurada: falta DATABASE_URL.
        </p>
      </main>
    );
  }

  const filas = await obtenerTablaPosiciones();

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Ranking publico</p>
        <h1>Tabla de posiciones</h1>
        <p>
          Clasificacion general con desglose por categoria. Los empates se
          resuelven por el envio mas temprano de la prediccion inicial y, si
          persisten, por mas aciertos de marcador exacto.
        </p>
      </header>

      {filas.length === 0 ? (
        <section className="panel">
          <p>Aun no hay participantes activos con pago validado en la polla.</p>
        </section>
      ) : (
        <section className="panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Participante</th>
                  {CATEGORIAS_ORDENADAS.map((categoria) => (
                    <th key={categoria}>{ENCABEZADOS[categoria]}</th>
                  ))}
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((fila, indice) => (
                  <tr key={fila.usuarioId}>
                    <td>
                      <span className="badge">{indice + 1}</span>
                    </td>
                    <td>
                      <strong>{fila.nombre}</strong>
                    </td>
                    {CATEGORIAS_ORDENADAS.map((categoria) => (
                      <td key={categoria}>{fila.puntos[categoria]}</td>
                    ))}
                    <td>
                      <strong>{fila.total}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
