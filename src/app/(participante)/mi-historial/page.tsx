import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { BotonImprimir } from "@/components/ui/boton-imprimir";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { etiquetaFase } from "@/lib/presentacion/etiquetas";
import { obtenerTablaPosiciones } from "@/lib/scoring/tabla-general";
import { formatearEnCot } from "@/lib/time/cot";
import {
  obtenerEstadoPrediccionInicial,
  obtenerEstadoPrediccionPartido,
} from "@/lib/validaciones/cierre-formulario";

export const dynamic = "force-dynamic";

export default async function PaginaMiHistorial() {
  const usuario = await getParticipanteActual();

  const [estadoInicial, prediccionInicial, partidos, predicciones, tabla] =
    await Promise.all([
      obtenerEstadoPrediccionInicial(),
      prisma.prediccionInicial.findUnique({
        where: { usuario_id: usuario.id },
        include: {
          campeon: true,
          finalista_1: true,
          finalista_2: true,
          clasificados: { include: { equipo: true } },
        },
      }),
      prisma.partido.findMany({
        orderBy: { fecha_hora_partido: "asc" },
        include: {
          equipo_local: true,
          equipo_visitante: true,
          resultado_oficial: true,
        },
      }),
      prisma.prediccionPartido.findMany({
        where: { usuario_id: usuario.id },
        include: { jugador_goleador: true },
      }),
      obtenerTablaPosiciones(),
    ]);

  const prediccionPorPartido = new Map(
    predicciones.map((p) => [p.partido_id, p])
  );

  const miIndice = tabla.findIndex((fila) => fila.usuarioId === usuario.id);
  const miFila = miIndice >= 0 ? tabla[miIndice] : null;

  // Aciertos calculados sobre los resultados oficiales ya cargados.
  let aciertosExactos = 0;
  let aciertosGanador = 0;
  for (const partido of partidos) {
    const resultado = partido.resultado_oficial;
    const prediccion = prediccionPorPartido.get(partido.id);
    if (!resultado || !prediccion) {
      continue;
    }
    const exacto =
      prediccion.goles_local_predicho === resultado.goles_local_real &&
      prediccion.goles_visitante_predicho === resultado.goles_visitante_real;
    if (exacto) {
      aciertosExactos += 1;
    }
    const signo = (local: number, visitante: number) =>
      local === visitante ? 0 : local > visitante ? 1 : -1;
    if (
      signo(prediccion.goles_local_predicho, prediccion.goles_visitante_predicho) ===
      signo(resultado.goles_local_real, resultado.goles_visitante_real)
    ) {
      aciertosGanador += 1;
    }
  }

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Zona participante</p>
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <Avatar nombre={usuario.nombre_completo} tamano="lg" />
          <div>
            <h1 style={{ marginBottom: "4px" }}>{usuario.nombre_completo}</h1>
            <p style={{ margin: 0 }}>
              Tu perfil: predicciones, aciertos y posición en la polla.
            </p>
          </div>
        </div>
      </header>

      <section className="metric-grid" aria-label="Tus estadísticas">
        <article className="metric metric-oro">
          <strong className="numero">
            {miFila ? `${miIndice + 1}.º` : "—"}
          </strong>
          <span>Posición en la tabla</span>
        </article>
        <article className="metric">
          <strong className="numero">{miFila?.total ?? 0}</strong>
          <span>Puntos totales</span>
        </article>
        <article className="metric">
          <strong className="numero">{predicciones.length}</strong>
          <span>Pronósticos enviados</span>
        </article>
        <article className="metric">
          <strong className="numero">{aciertosExactos}</strong>
          <span>Marcadores exactos</span>
        </article>
        <article className="metric">
          <strong className="numero">{aciertosGanador}</strong>
          <span>Ganadores acertados</span>
        </article>
      </section>

      <section className="panel">
        <h2>Predicción inicial</h2>
        <p>
          Estado:{" "}
          <span className={`badge ${estadoInicial.abierto ? "" : "muted"}`}>
            {estadoInicial.abierto
              ? `Abierta hasta ${formatearEnCot(estadoInicial.cierre)} COT`
              : "Cerrada"}
          </span>
        </p>
        {prediccionInicial?.estado === "enviada" ? (
          <div className="grid-cards">
            <article className="card">
              <h3>Campeón</h3>
              <p>{prediccionInicial.campeon?.nombre ?? "—"}</p>
            </article>
            <article className="card">
              <h3>Finalistas</h3>
              <p>
                {prediccionInicial.finalista_1?.nombre ?? "—"} y{" "}
                {prediccionInicial.finalista_2?.nombre ?? "—"}
              </p>
            </article>
            <article className="card">
              <h3>Enviada</h3>
              <p>
                {prediccionInicial.timestamp_envio
                  ? `${formatearEnCot(prediccionInicial.timestamp_envio)} COT`
                  : "—"}
              </p>
            </article>
          </div>
        ) : (
          <p>
            {estadoInicial.abierto ? (
              <>
                Aún no has enviado tu predicción inicial.{" "}
                <Link href="/prediccion-inicial">Envíala aquí</Link>.
              </>
            ) : (
              "Sin envío: 0 puntos en las categorías 1, 2 y 3."
            )}
          </p>
        )}
      </section>

      <section className="panel">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <h2 style={{ margin: 0 }}>Predicciones por partido</h2>
          {partidos.length > 0 && <BotonImprimir />}
        </div>
        <p className="ayuda no-imprimir">
          Comprobante propio: hora de sellado (servidor) y estado de cada
          predicción, tal como quedaron registrados — útil ante cualquier
          reclamo (HU-P06).
        </p>
        {partidos.length === 0 ? (
          <EstadoVacio
            icono={CalendarClock}
            titulo="Sin calendario todavía"
            mensaje="El administrador aún no ha publicado el calendario del torneo."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Partido</th>
                  <th scope="col">Fase / Jornada</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Sellada (COT)</th>
                  <th scope="col">Tu marcador</th>
                  <th scope="col">Resultado</th>
                  <th scope="col">Goleador</th>
                  <th scope="col">Acierto</th>
                </tr>
              </thead>
              <tbody>
                {partidos.map((partido) => {
                  const prediccion = prediccionPorPartido.get(partido.id);
                  const resultado = partido.resultado_oficial;
                  const abierto =
                    obtenerEstadoPrediccionPartido(partido).abierto;

                  let acierto: React.ReactNode = (
                    <span className="badge muted">Pendiente</span>
                  );
                  if (resultado && prediccion) {
                    const exacto =
                      prediccion.goles_local_predicho ===
                        resultado.goles_local_real &&
                      prediccion.goles_visitante_predicho ===
                        resultado.goles_visitante_real;
                    const signo = (a: number, b: number) =>
                      a === b ? 0 : a > b ? 1 : -1;
                    const ganador =
                      signo(
                        prediccion.goles_local_predicho,
                        prediccion.goles_visitante_predicho
                      ) ===
                      signo(
                        resultado.goles_local_real,
                        resultado.goles_visitante_real
                      );
                    acierto = exacto ? (
                      <span className="badge oro">Exacto</span>
                    ) : ganador ? (
                      <span className="badge">Ganador</span>
                    ) : (
                      <span className="badge danger">Fallado</span>
                    );
                  } else if (resultado && !prediccion) {
                    acierto = <span className="badge danger">Sin envío</span>;
                  } else if (abierto && !prediccion) {
                    acierto = <span className="badge warning">Por enviar</span>;
                  }

                  return (
                    <tr key={partido.id}>
                      <td>
                        <Link href={`/partidos/${partido.id}`}>
                          {partido.equipo_local.nombre} vs{" "}
                          {partido.equipo_visitante.nombre}
                        </Link>
                      </td>
                      <td>
                        {etiquetaFase(partido.fase)} · J{partido.jornada}
                        {partido.grupo ? ` (${partido.grupo})` : ""}
                      </td>
                      <td>
                        <span className={`badge ${abierto ? "" : "muted"}`}>
                          {abierto ? "Abierta" : "Cerrada"}
                        </span>
                      </td>
                      <td>
                        {prediccion ? formatearEnCot(prediccion.timestamp_envio) : "—"}
                      </td>
                      <td className="numero">
                        {prediccion
                          ? `${prediccion.goles_local_predicho} : ${prediccion.goles_visitante_predicho}`
                          : "—"}
                      </td>
                      <td className="numero">
                        {resultado
                          ? `${resultado.goles_local_real} : ${resultado.goles_visitante_real}`
                          : "—"}
                      </td>
                      <td>{prediccion?.jugador_goleador?.nombre ?? "—"}</td>
                      <td>{acierto}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
