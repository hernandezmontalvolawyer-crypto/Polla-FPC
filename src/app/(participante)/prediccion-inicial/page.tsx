import { FormularioPrediccionInicial } from "@/components/formularios-prediccion/formulario-prediccion-inicial";
import { CuentaRegresiva } from "@/components/ui/cuenta-regresiva";
import { EscudoEquipo } from "@/components/ui/escudo-equipo";
import { getParticipanteActual } from "@/lib/auth/participante";
import { prisma } from "@/lib/db/prisma";
import { formatearEnCot } from "@/lib/time/cot";
import { obtenerEstadoPrediccionInicial } from "@/lib/validaciones/cierre-formulario";

export const dynamic = "force-dynamic";

export default async function PaginaPrediccionInicial() {
  const usuario = await getParticipanteActual();

  const [estadoCierre, equipos, prediccion] = await Promise.all([
    obtenerEstadoPrediccionInicial(),
    prisma.equipo.findMany({ orderBy: { nombre: "asc" } }),
    prisma.prediccionInicial.findUnique({
      where: { usuario_id: usuario.id },
      include: {
        campeon: true,
        finalista_1: true,
        finalista_2: true,
        clasificados: { include: { equipo: true } },
      },
    }),
  ]);

  const resumenEnviado = prediccion?.estado === "enviada" && (
    <section className="panel">
      <h2>Tu predicción enviada</h2>
      <p>
        Enviada el{" "}
        <strong>
          {prediccion.timestamp_envio
            ? `${formatearEnCot(prediccion.timestamp_envio)} COT`
            : "—"}
        </strong>{" "}
        como criterio de desempate.
      </p>
      <div className="grid-cards">
        <article className="card">
          <h3>Campeón</h3>
          <p
            style={{ display: "flex", alignItems: "center", gap: "8px" }}
          >
            {prediccion.campeon && (
              <EscudoEquipo
                nombre={prediccion.campeon.nombre}
                escudoUrl={prediccion.campeon.escudo_url}
                tamano="sm"
                campeon
              />
            )}
            {prediccion.campeon?.nombre ?? "—"}
          </p>
        </article>
        <article className="card">
          <h3>Finalistas</h3>
          <p>
            {prediccion.finalista_1?.nombre ?? "—"} y{" "}
            {prediccion.finalista_2?.nombre ?? "—"}
          </p>
        </article>
        <article className="card">
          <h3>Clasificados</h3>
          <p>{prediccion.clasificados.map((c) => c.equipo.nombre).join(", ")}</p>
        </article>
      </div>
    </section>
  );

  if (!estadoCierre.abierto) {
    return (
      <main>
        <header className="page-header">
          <p className="eyebrow">Categorías 1, 2 y 3</p>
          <h1>Predicción inicial</h1>
        </header>
        <p role="alert">{estadoCierre.motivo}</p>
        {resumenEnviado || (
          <section className="panel">
            <p>
              No enviaste predicción inicial: quedas con 0 puntos en las
              categorías de largo plazo.
            </p>
          </section>
        )}
      </main>
    );
  }

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Categorías 1, 2 y 3</p>
        <h1>Predicción inicial</h1>
        <p>
          Formulario abierto hasta el{" "}
          <strong>{formatearEnCot(estadoCierre.cierre)} COT</strong>
        </p>
      </header>
      {/* Fuera del page-header y con position:sticky (.barra-cierre) para
          que el tiempo restante siga visible mientras el participante se
          desplaza por un formulario largo (Eslabón 5, tarea 4) — el cierre
          en sí siempre viene calculado por el servidor (estadoCierre.cierre);
          el reloj del navegador solo anima el conteo dentro de
          CuentaRegresiva, nunca decide si el formulario sigue abierto. */}
      <p className="barra-cierre">
        <CuentaRegresiva cierreIso={estadoCierre.cierre.toISOString()} />
      </p>
      {resumenEnviado}
      <section className="panel">
        <h2>{prediccion?.estado === "enviada" ? "Editar predicción" : "Arma tu quiniela"}</h2>
        <FormularioPrediccionInicial
          equipos={equipos.map((e) => ({ id: e.id, nombre: e.nombre }))}
          prediccionActual={
            prediccion
              ? {
                  campeonId: prediccion.campeon_equipo_id,
                  finalista1Id: prediccion.finalista_1_equipo_id,
                  finalista2Id: prediccion.finalista_2_equipo_id,
                  clasificadosIds: prediccion.clasificados.map(
                    (c) => c.equipo_id
                  ),
                }
              : null
          }
        />
      </section>
    </main>
  );
}
