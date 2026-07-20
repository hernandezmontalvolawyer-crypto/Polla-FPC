import { prisma } from "@/lib/db/prisma";
import { formatearEnCot } from "@/lib/time/cot";

// HU-A07 - Bitácora de auditoría visible solo para el administrador.
export default async function PaginaAdminAuditoria() {
  const eventos = await prisma.bitacoraAuditoria.findMany({
    orderBy: { timestamp: "desc" },
    take: 200,
    include: { usuario_admin: true },
  });

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Trazabilidad</p>
        <h1>Bitácora de auditoría</h1>
        <p>
          Últimos 200 eventos administrativos con entidad afectada y valores
          antes/después.
        </p>
      </header>
      {eventos.length === 0 ? (
        <section className="panel">
          <p>Sin eventos registrados todavía.</p>
        </section>
      ) : (
        <section className="panel">
          <div className="table-wrap">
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
                    <td>
                      <span className="badge">{evento.accion}</span>
                    </td>
                    <td>
                      {evento.entidad_afectada} #{evento.entidad_id}
                    </td>
                    <td>
                      <pre>
                        {evento.valor_anterior === null
                          ? "-"
                          : JSON.stringify(evento.valor_anterior, null, 1)}
                      </pre>
                    </td>
                    <td>
                      <pre>
                        {evento.valor_nuevo === null
                          ? "-"
                          : JSON.stringify(evento.valor_nuevo, null, 1)}
                      </pre>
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
