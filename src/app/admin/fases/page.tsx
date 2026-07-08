import {
  FormularioClasificados,
  FormularioFinal,
} from "@/components/admin/formulario-fases";
import { prisma } from "@/lib/db/prisma";

// HU-A05 — Marcación de hitos oficiales del torneo: 8 clasificados (cierre
// Fase I → categoría 3), finalistas y campeón (cierre Final → categorías 1 y
// 2). Cada guardado recalcula de forma idempotente y queda en la bitácora.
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
      <h1>Fases del torneo — hitos oficiales</h1>

      <section>
        <h2>Estado actual</h2>
        <ul>
          <li>
            Clasificados oficiales:{" "}
            {clasificados.length === 8
              ? clasificados.map((c) => c.equipo.nombre).join(", ")
              : "sin marcar"}
          </li>
          <li>
            Finalistas oficiales:{" "}
            {hitos?.finalista_1 && hitos.finalista_2
              ? `${hitos.finalista_1.nombre} y ${hitos.finalista_2.nombre}`
              : "sin marcar"}
          </li>
          <li>Campeón oficial: {hitos?.campeon?.nombre ?? "sin marcar"}</li>
        </ul>
      </section>

      {equipos.length === 0 ? (
        <p>No hay equipos cargados todavía.</p>
      ) : (
        <>
          <FormularioClasificados
            equipos={opcionesEquipo}
            clasificadosActuales={clasificados.map((c) => c.equipo_id)}
          />
          <hr />
          <FormularioFinal
            equipos={opcionesEquipo}
            actual={{
              campeonId: hitos?.campeon_equipo_id ?? null,
              finalista1Id: hitos?.finalista_1_equipo_id ?? null,
              finalista2Id: hitos?.finalista_2_equipo_id ?? null,
            }}
          />
        </>
      )}
    </main>
  );
}
