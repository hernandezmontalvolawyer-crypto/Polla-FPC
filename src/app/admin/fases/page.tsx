import {
  FormularioClasificados,
  FormularioFinal,
} from "@/components/admin/formulario-fases";
import { prisma } from "@/lib/db/prisma";

// HU-A05 - Marcacion de hitos oficiales del torneo.
export default async function PaginaAdminFases() {
  const [equipos, clasificados, hitos] = await Promise.all([
    prisma.equipo.findMany({ orderBy: { nombre: "asc" } }),
    prisma.clasificadoOficial.findMany({ include: { equipo: true } }),
    prisma.resultadoTorneo.findUnique({
      where: { id: 1 },
      include: { campeon: true, finalista_1: true, finalista_2: true },
    }),
  ]);

  const opcionesEquipo = equipos.map((e) => ({ id: e.id, nombre: e.nombre }));

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Hitos oficiales</p>
        <h1>Fases del torneo</h1>
        <p>
          Marca clasificados, finalistas y campeón para recalcular categorías de
          largo plazo.
        </p>
      </header>

      <section className="grid-cards">
        <article className="card">
          <h3>Clasificados oficiales</h3>
          <p>
            {clasificados.length === 8
              ? clasificados.map((c) => c.equipo.nombre).join(", ")
              : "Sin marcar"}
          </p>
        </article>
        <article className="card">
          <h3>Finalistas oficiales</h3>
          <p>
            {hitos?.finalista_1 && hitos.finalista_2
              ? `${hitos.finalista_1.nombre} y ${hitos.finalista_2.nombre}`
              : "Sin marcar"}
          </p>
        </article>
        <article className="card">
          <h3>Campeón oficial</h3>
          <p>{hitos?.campeon?.nombre ?? "Sin marcar"}</p>
        </article>
      </section>

      {equipos.length === 0 ? (
        <section className="panel">
          <p>No hay equipos cargados todavía.</p>
        </section>
      ) : (
        <>
          <section className="panel">
            <FormularioClasificados
              equipos={opcionesEquipo}
              clasificadosActuales={clasificados.map((c) => c.equipo_id)}
            />
          </section>
          <section className="panel">
            <FormularioFinal
              equipos={opcionesEquipo}
              actual={{
                campeonId: hitos?.campeon_equipo_id ?? null,
                finalista1Id: hitos?.finalista_1_equipo_id ?? null,
                finalista2Id: hitos?.finalista_2_equipo_id ?? null,
              }}
            />
          </section>
        </>
      )}
    </main>
  );
}
