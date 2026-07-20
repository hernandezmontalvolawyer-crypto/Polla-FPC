import { prisma } from "@/lib/db/prisma";
import { formatearCOP } from "@/lib/presentacion/etiquetas";
import {
  calcularFondoPremios,
  VALOR_INSCRIPCION,
} from "@/lib/scoring/recalcular-fondo-premios";
import { obtenerTablaPosiciones } from "@/lib/scoring/tabla-general";
import { formatearEnCot } from "@/lib/time/cot";

// HU-A06 - Panel del fondo de premios.
export default async function PaginaAdminFondoPremios() {
  const [pagosValidados, ultimaInstantanea, tabla] = await Promise.all([
    prisma.pago.count({ where: { estado: "validado" } }),
    prisma.fondoPremios.findFirst({ orderBy: { fecha_calculo: "desc" } }),
    obtenerTablaPosiciones(),
  ]);

  const fondo = calcularFondoPremios(pagosValidados);
  const podio = tabla.slice(0, 3);

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Premiación</p>
        <h1>Fondo de premios</h1>
        <p>
          Cálculo reproducible en vivo con distribución 90/10 y podio 50/30/20.
        </p>
      </header>

      <section className="metric-grid">
        <article className="metric">
          <strong>{fondo.pagosValidados}</strong>
          <span>Pagos validados</span>
        </article>
        <article className="metric">
          <strong>{formatearCOP(fondo.totalRecaudado)}</strong>
          <span>Recaudo total</span>
        </article>
        <article className="metric">
          <strong>{formatearCOP(fondo.montoFondoPremios)}</strong>
          <span>Fondo de premios</span>
        </article>
      </section>

      <section className="panel">
        <h2>Detalle actual</h2>
        <div className="table-wrap">
          <table>
            <tbody>
              <tr>
                <td>Pagos validados</td>
                <td>
                  {fondo.pagosValidados} x {formatearCOP(VALOR_INSCRIPCION)}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Recaudo total</strong>
                </td>
                <td>
                  <strong>{formatearCOP(fondo.totalRecaudado)}</strong>
                </td>
              </tr>
              <tr>
                <td>Administración y logística (10%)</td>
                <td>{formatearCOP(fondo.montoAdministracion)}</td>
              </tr>
              <tr>
                <td>1.er puesto (50% del fondo)</td>
                <td>
                  {formatearCOP(fondo.montoPrimerPuesto)}
                  {podio[0] ? ` - ${podio[0].nombre}` : ""}
                </td>
              </tr>
              <tr>
                <td>2.o puesto (30% del fondo)</td>
                <td>
                  {formatearCOP(fondo.montoSegundoPuesto)}
                  {podio[1] ? ` - ${podio[1].nombre}` : ""}
                </td>
              </tr>
              <tr>
                <td>3.er puesto (20% del fondo)</td>
                <td>
                  {formatearCOP(fondo.montoTercerPuesto)}
                  {podio[2] ? ` - ${podio[2].nombre}` : ""}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Última instantánea persistida</h2>
        {ultimaInstantanea ? (
          <p>
            {formatearEnCot(ultimaInstantanea.fecha_calculo)} COT - recaudo{" "}
            {formatearCOP(Number(ultimaInstantanea.total_recaudado))}.
          </p>
        ) : (
          <p>Aún no hay instantáneas porque ningún pago ha sido procesado.</p>
        )}
      </section>
    </main>
  );
}
