import {
  CATEGORIAS_ORDENADAS,
  obtenerTablaPosiciones,
} from "@/lib/scoring/tabla-general";

// HU-P05 — Tabla de posiciones pública con desglose por categoría. Se sirve
// siempre fresca (force-dynamic): se actualiza en cuanto el administrador
// carga un resultado o marca un hito (las Server Actions además revalidan
// esta ruta). Orden: total desc; empates por timestamp de predicción inicial
// más temprano (D.6).
export const dynamic = "force-dynamic";

const ENCABEZADOS: Record<(typeof CATEGORIAS_ORDENADAS)[number], string> = {
  campeon: "Campeón",
  finalistas: "Finalistas",
  clasificados_cuadrangulares: "Clasificados",
  resultado_exacto: "Resultado exacto",
  ganador_partido: "Ganador",
  goleador: "Goleador",
};

export default async function PaginaTablaPosiciones() {
  // Única página pública que consulta la base de datos: si el entorno aún no
  // está configurado (checklist (g) de la arquitectura), se informa en lugar
  // de fallar con un error de servidor.
  if (!process.env.DATABASE_URL) {
    return (
      <main>
        <h1>Tabla de posiciones</h1>
        <p role="alert">
          La base de datos aún no está configurada (falta DATABASE_URL — ver
          README).
        </p>
      </main>
    );
  }

  const filas = await obtenerTablaPosiciones();

  return (
    <main>
      <h1>Tabla de posiciones</h1>
      {filas.length === 0 ? (
        <p>
          Aún no hay participantes activos (con pago validado) en la polla.
        </p>
      ) : (
        <>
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
                  <td>{indice + 1}</td>
                  <td>{fila.nombre}</td>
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
          <p>
            Empates en el total se resuelven a favor del participante que
            envió antes su predicción inicial (D.6).
          </p>
        </>
      )}
    </main>
  );
}
