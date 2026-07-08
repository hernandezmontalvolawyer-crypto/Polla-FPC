import { prisma } from "@/lib/db/prisma";
import { formatearCOP } from "@/lib/presentacion/etiquetas";
import {
  calcularFondoPremios,
  VALOR_INSCRIPCION,
} from "@/lib/scoring/recalcular-fondo-premios";
import { obtenerTablaPosiciones } from "@/lib/scoring/tabla-general";
import { formatearEnCot } from "@/lib/time/cot";

// HU-A06 — Panel del fondo de premios. El cálculo se hace en vivo (D.7:
// reproducible en cualquier momento) y se muestra el detalle completo para
// que el administrador pueda verificarlo a mano y comunicarlo.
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
      <h1>Fondo de premios</h1>

      <section>
        <h2>Cálculo actual (D.7)</h2>
        <table>
          <tbody>
            <tr>
              <td>Pagos validados</td>
              <td>
                {fondo.pagosValidados} × {formatearCOP(VALOR_INSCRIPCION)}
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
              <td>Fondo de premios (90 %)</td>
              <td>{formatearCOP(fondo.montoFondoPremios)}</td>
            </tr>
            <tr>
              <td>Administración y logística (10 %)</td>
              <td>{formatearCOP(fondo.montoAdministracion)}</td>
            </tr>
            <tr>
              <td>1.er puesto (50 % del fondo)</td>
              <td>
                {formatearCOP(fondo.montoPrimerPuesto)}
                {podio[0] ? ` — ${podio[0].nombre}` : ""}
              </td>
            </tr>
            <tr>
              <td>2.º puesto (30 % del fondo)</td>
              <td>
                {formatearCOP(fondo.montoSegundoPuesto)}
                {podio[1] ? ` — ${podio[1].nombre}` : ""}
              </td>
            </tr>
            <tr>
              <td>3.er puesto (20 % del fondo)</td>
              <td>
                {formatearCOP(fondo.montoTercerPuesto)}
                {podio[2] ? ` — ${podio[2].nombre}` : ""}
              </td>
            </tr>
          </tbody>
        </table>
        <p>
          Los nombres del podio reflejan la tabla de posiciones actual (con
          desempate D.6); la asignación definitiva es la del cierre de la
          polla.
        </p>
      </section>

      <section>
        <h2>Última instantánea persistida</h2>
        {ultimaInstantanea ? (
          <p>
            {formatearEnCot(ultimaInstantanea.fecha_calculo)} COT — recaudo{" "}
            {formatearCOP(Number(ultimaInstantanea.total_recaudado))}. Se
            genera una instantánea con cada validación o rechazo de pago.
          </p>
        ) : (
          <p>Aún no hay instantáneas (ningún pago procesado).</p>
        )}
      </section>
    </main>
  );
}
