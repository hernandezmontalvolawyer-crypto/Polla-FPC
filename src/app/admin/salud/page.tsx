import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { verificarEntornoCritico } from "@/lib/arranque/verificar-entorno";
import { obtenerEstadoSistema } from "@/lib/observabilidad/estado-sistema";
import { ahoraUtc, formatearEnCot } from "@/lib/time/cot";

// Eslabón 4 (tarea 5) — vista única de salud del sistema. Los seis
// indicadores cubren los tres riesgos operativos del eslabón: pausa de
// infraestructura (keep-alive), dependencia frágil del correo (indirecto: sin
// alertas de fallo aquí no hay señal de que el SMTP dejó de entregar, salvo
// vía participantes sin predicción — ver más abajo) y ceguera ante fallos
// (última revalidación + variables de entorno). La protección de acceso es
// exclusivamente el layout (`await requireAdmin()` en src/app/admin/layout.tsx):
// esta página no consulta datos de un participante específico, solo agregados
// y conteos — nada aquí distingue predicciones o pagos de un participante
// frente a otro.
export const dynamic = "force-dynamic";

export default async function PaginaSalud() {
  const ahora = ahoraUtc();

  const [
    partidosVencidosSinResultado,
    participantesSinPrediccionInicial,
    participantesConPagoPendiente,
    estadoSistema,
  ] = await Promise.all([
    prisma.partido.findMany({
      where: { fecha_hora_partido: { lt: ahora }, resultado_oficial: null },
      include: { equipo_local: true, equipo_visitante: true },
      orderBy: { fecha_hora_partido: "asc" },
    }),
    prisma.usuario.findMany({
      where: {
        rol: { nombre: "participante" },
        OR: [
          { prediccion_inicial: null },
          { prediccion_inicial: { estado: { not: "enviada" } } },
        ],
      },
      select: { id: true, nombre_completo: true },
      orderBy: { nombre_completo: "asc" },
    }),
    prisma.usuario.findMany({
      where: { rol: { nombre: "participante" }, estado_pago: "pendiente" },
      select: { id: true, nombre_completo: true },
      orderBy: { nombre_completo: "asc" },
    }),
    obtenerEstadoSistema(),
  ]);

  const entorno = verificarEntornoCritico();

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Continuidad y observabilidad</p>
        <h1>Salud del sistema</h1>
        <p>
          Seis señales operativas en un solo lugar: nada aquí depende de que
          alguien lo recuerde.
        </p>
      </header>

      <section className="metric-grid" aria-label="Resumen de salud">
        <article className={`metric${partidosVencidosSinResultado.length > 0 ? " metric-alerta" : ""}`}>
          <strong className="numero">{partidosVencidosSinResultado.length}</strong>
          <span>Partidos vencidos sin resultado</span>
        </article>
        <article className={`metric${participantesSinPrediccionInicial.length > 0 ? " metric-alerta" : ""}`}>
          <strong className="numero">{participantesSinPrediccionInicial.length}</strong>
          <span>Sin predicción inicial</span>
        </article>
        <article className={`metric${participantesConPagoPendiente.length > 0 ? " metric-alerta" : ""}`}>
          <strong className="numero">{participantesConPagoPendiente.length}</strong>
          <span>Con pago pendiente</span>
        </article>
      </section>

      <section className="panel">
        <h2>1. Partidos vencidos sin resultado cargado</h2>
        {partidosVencidosSinResultado.length === 0 ? (
          <p>Ninguno. Todos los partidos ya iniciados tienen resultado oficial.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Partido</th>
                  <th>Fase / Jornada</th>
                  <th>Hora de inicio (COT)</th>
                </tr>
              </thead>
              <tbody>
                {partidosVencidosSinResultado.map((partido) => (
                  <tr key={partido.id}>
                    <td>
                      {partido.equipo_local.nombre} vs {partido.equipo_visitante.nombre}
                    </td>
                    <td>
                      {partido.fase} · J{partido.jornada}
                    </td>
                    <td>{formatearEnCot(partido.fecha_hora_partido)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>2. Participantes sin predicción inicial</h2>
        {participantesSinPrediccionInicial.length === 0 ? (
          <p>Todos los participantes registrados enviaron su predicción inicial.</p>
        ) : (
          <ul className="lista-simple">
            {participantesSinPrediccionInicial.map((u) => (
              <li key={u.id}>{u.nombre_completo}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>3. Participantes con pago pendiente</h2>
        {participantesConPagoPendiente.length === 0 ? (
          <p>Ningún pago pendiente de validación.</p>
        ) : (
          <ul className="lista-simple">
            {participantesConPagoPendiente.map((u) => (
              <li key={u.id}>{u.nombre_completo}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>4. Última revalidación exitosa de la tabla pública</h2>
        <p>
          {estadoSistema?.tabla_posiciones_revalidada_en
            ? `${formatearEnCot(estadoSistema.tabla_posiciones_revalidada_en)} COT`
            : "Aún no se ha registrado ninguna revalidación en esta base de datos."}
        </p>
      </section>

      <section className="panel">
        <h2>5. Último keep-alive registrado</h2>
        <p>
          {estadoSistema?.ultimo_keep_alive_en
            ? `${formatearEnCot(estadoSistema.ultimo_keep_alive_en)} COT`
            : "Aún no se ha registrado ningún keep-alive en esta base de datos."}
        </p>
        <p className="ayuda">
          La tarea programada corre una vez al día (ver vercel.json); si esta
          fecha tiene más de 2 días de antigüedad, revisa Vercel → Settings →
          Cron Jobs.
        </p>
      </section>

      <section className="panel">
        <h2>6. Variables de entorno críticas</h2>
        <p className="ayuda">
          Solo se muestra si cada variable está presente y es coherente —
          nunca su valor.
        </p>
        <ul className="lista-chequeos">
          {entorno.chequeos.map((chequeo) => (
            <li key={chequeo.clave}>
              {chequeo.ok ? (
                <CheckCircle2 size={16} aria-hidden="true" className="icono-ok" />
              ) : (
                <AlertTriangle size={16} aria-hidden="true" className="icono-alerta" />
              )}
              <span>
                <strong>{chequeo.etiqueta}</strong>
                <br />
                <span className={`badge${chequeo.ok ? "" : " danger"}`}>
                  {chequeo.ok ? "Presente" : "Ausente o incoherente"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
