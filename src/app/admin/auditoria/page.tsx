import { prisma } from "@/lib/db/prisma";
import { formatearEnCot } from "@/lib/time/cot";

// HU-A07 — Bitácora de auditoría (visible solo para el administrador: toda la
// ruta /admin/* pasa por requireAdmin en el layout). Registra qué se cambió,
// quién y cuándo, con valor anterior y nuevo — trazabilidad para resolver
// reclamos y corregir errores de digitación.
export default async function PaginaAdminAuditoria() {
  const eventos = await prisma.bitacoraAuditoria.findMany({
    orderBy: { timestamp: "desc" },
    take: 200,
    include: { usuario_admin: true },
  });

  return (
    <main>
      <h1>Bitácora de auditoría</h1>
      {eventos.length === 0 ? (
        <p>Sin eventos registrados todavía.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Fecha (COT)</th>
              <th>Administrador</th>
              <th>Acción</th>
              <th>Entidad</th>
              <th>Valor anterior</th>
              <th>Valor nuevo</th>
            </tr>
          </thead>
          <tbody>
            {eventos.map((evento) => (
              <tr key={evento.id}>
                <td>{formatearEnCot(evento.timestamp)}</td>
                <td>{evento.usuario_admin.nombre_completo}</td>
                <td>{evento.accion}</td>
                <td>
                  {evento.entidad_afectada} #{evento.entidad_id}
                </td>
                <td>
                  <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                    {evento.valor_anterior === null
                      ? "—"
                      : JSON.stringify(evento.valor_anterior, null, 1)}
                  </pre>
                </td>
                <td>
                  <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                    {evento.valor_nuevo === null
                      ? "—"
                      : JSON.stringify(evento.valor_nuevo, null, 1)}
                  </pre>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
