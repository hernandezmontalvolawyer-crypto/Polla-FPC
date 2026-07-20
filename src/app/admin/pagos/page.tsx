import { autorizarCupoExtra } from "@/actions/admin/autorizar-cupo-extra";
import { crearParticipante } from "@/actions/admin/crear-participante";
import { validarPago } from "@/actions/admin/validar-pago";
import { prisma } from "@/lib/db/prisma";
import { formatearEnCot } from "@/lib/time/cot";

// HU-A02 - Gestion de inscripciones, pagos y cupos.
export default async function PaginaAdminPagos({
  searchParams,
}: {
  searchParams: Promise<{ mensaje?: string; error?: string }>;
}) {
  const { mensaje, error } = await searchParams;

  const [participantes, activos] = await Promise.all([
    prisma.usuario.findMany({
      where: { rol: { nombre: "participante" } },
      orderBy: { fecha_registro: "asc" },
      include: { pagos: { orderBy: { id: "desc" }, take: 1 } },
    }),
    prisma.usuario.count({ where: { activo: true } }),
  ]);

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Gestión de cupos</p>
        <h1>Inscripciones y pagos</h1>
        <p>
          Cupo activo: <strong>{activos} / 50</strong>. Las excepciones quedan
          auditadas.
        </p>
      </header>

      {mensaje && <p role="status">{mensaje}</p>}
      {error && <p role="alert">{error}</p>}

      <section className="panel">
        <h2>Registrar participante</h2>
        <form action={crearParticipante}>
          <div className="form-row">
            <label>
              Nombre completo
              <input type="text" name="nombre" required minLength={3} />
            </label>
            <label>
              Correo
              <input type="email" name="correo" required />
            </label>
            <label>
              Teléfono
              <input type="tel" name="telefono" />
            </label>
            <button type="submit">Registrar</button>
          </div>
        </form>
      </section>

      <section className="panel">
        <h2>Participantes</h2>
        {participantes.length === 0 ? (
          <p>No hay participantes registrados.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Registro</th>
                  <th>Pago</th>
                  <th>Activo</th>
                  <th>Cupo extra</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {participantes.map((usuario) => (
                  <tr key={usuario.id}>
                    <td>
                      <strong>{usuario.nombre_completo}</strong>
                    </td>
                    <td>{usuario.correo}</td>
                    <td>{formatearEnCot(usuario.fecha_registro)}</td>
                    <td>
                      <span
                        className={`badge ${
                          (usuario.pagos[0]?.estado ?? usuario.estado_pago) ===
                          "validado"
                            ? ""
                            : "warning"
                        }`}
                      >
                        {usuario.pagos[0]?.estado ?? usuario.estado_pago}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${usuario.activo ? "" : "muted"}`}>
                        {usuario.activo ? "Sí" : "No"}
                      </span>
                    </td>
                    <td>{usuario.cupo_autorizado_extra ? "Sí" : "No"}</td>
                    <td>
                      <div className="compact-actions">
                        <form action={validarPago}>
                          <input
                            type="hidden"
                            name="usuario_id"
                            value={usuario.id}
                          />
                          <input type="hidden" name="decision" value="validado" />
                          <button type="submit">Validar</button>
                        </form>
                        <form action={validarPago}>
                          <input
                            type="hidden"
                            name="usuario_id"
                            value={usuario.id}
                          />
                          <input
                            type="hidden"
                            name="decision"
                            value="rechazado"
                          />
                          <button type="submit" className="secondary">
                            Rechazar
                          </button>
                        </form>
                      </div>
                      {!usuario.cupo_autorizado_extra && (
                        <form action={autorizarCupoExtra}>
                          <input
                            type="hidden"
                            name="usuario_id"
                            value={usuario.id}
                          />
                          <label>
                            Justificación
                            <input
                              type="text"
                              name="justificacion"
                              placeholder="Obligatoria"
                              required
                              minLength={5}
                            />
                          </label>
                          <button type="submit" className="secondary">
                            Autorizar cupo extra
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
