import type { Metadata } from "next";
import Link from "next/link";
import { Coins } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { prisma } from "@/lib/db/prisma";
import { formatearCOP } from "@/lib/presentacion/etiquetas";
import {
  calcularFondoPremios,
  VALOR_INSCRIPCION,
} from "@/lib/scoring/recalcular-fondo-premios";
import { obtenerTablaPosiciones } from "@/lib/scoring/tabla-general";

export const metadata: Metadata = {
  title: "Fondo de premios — Polla FPC",
};

export const dynamic = "force-dynamic";

// Vista pública del fondo de premios: transparencia total del recaudo y del
// reparto 90/10 y 50/30/20 (los mismos cálculos reproducibles de HU-A06).
export default async function PaginaPremios() {
  if (!process.env.DATABASE_URL) {
    return (
      <main>
        <header className="page-header">
          <p className="eyebrow">Transparencia</p>
          <h1>Fondo de premios</h1>
        </header>
        <p role="alert">
          La base de datos aún no está configurada: falta DATABASE_URL.
        </p>
      </main>
    );
  }

  const [pagosValidados, tabla] = await Promise.all([
    prisma.pago.count({ where: { estado: "validado" } }),
    obtenerTablaPosiciones(),
  ]);

  const fondo = calcularFondoPremios(pagosValidados);
  const podio = tabla.slice(0, 3);

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Transparencia</p>
        <h1>Fondo de premios</h1>
        <p>
          Cada inscripción validada suma {formatearCOP(VALOR_INSCRIPCION)} al
          recaudo. El 90% se reparte entre los tres primeros de la tabla
          (50/30/20) y el 10% cubre administración y logística.
        </p>
      </header>

      {fondo.pagosValidados === 0 ? (
        <section className="panel">
          <EstadoVacio
            icono={Coins}
            titulo="El fondo arranca contigo"
            mensaje="Todavía no hay pagos validados. Cuando entren las primeras inscripciones verás aquí el premio creciendo en vivo."
            cta={{ href: "/registro", texto: "Quiero mi cupo" }}
          />
        </section>
      ) : (
        <>
          <section className="metric-grid" aria-label="Resumen del fondo">
            <article className="metric">
              <strong className="numero">{fondo.pagosValidados}</strong>
              <span>Inscripciones validadas</span>
            </article>
            <article className="metric">
              <strong className="numero">
                {formatearCOP(fondo.totalRecaudado)}
              </strong>
              <span>Recaudo total</span>
            </article>
            <article className="metric metric-oro">
              <strong className="numero">
                {formatearCOP(fondo.montoFondoPremios)}
              </strong>
              <span>Fondo de premios (90%)</span>
            </article>
          </section>

          <section className="panel" aria-labelledby="titulo-reparto">
            <h2 id="titulo-reparto">Así se repartiría hoy</h2>
            <div className="grid-cards">
              <article className="card">
                <p className="eyebrow">1.er puesto · 50%</p>
                <h3 className="numero">
                  {formatearCOP(fondo.montoPrimerPuesto)}
                </h3>
                {podio[0] && (
                  <p
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <Avatar nombre={podio[0].nombre} /> {podio[0].nombre}
                  </p>
                )}
              </article>
              <article className="card">
                <p className="eyebrow">2.º puesto · 30%</p>
                <h3 className="numero">
                  {formatearCOP(fondo.montoSegundoPuesto)}
                </h3>
                {podio[1] && (
                  <p
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <Avatar nombre={podio[1].nombre} /> {podio[1].nombre}
                  </p>
                )}
              </article>
              <article className="card">
                <p className="eyebrow">3.er puesto · 20%</p>
                <h3 className="numero">
                  {formatearCOP(fondo.montoTercerPuesto)}
                </h3>
                {podio[2] && (
                  <p
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <Avatar nombre={podio[2].nombre} /> {podio[2].nombre}
                  </p>
                )}
              </article>
            </div>
            <p>
              El reparto final se calcula con la tabla definitiva al cierre
              del torneo. <Link href="/tabla-posiciones">Ver la tabla</Link> ·{" "}
              <Link href="/reglas">Ver las reglas</Link>.
            </p>
          </section>
        </>
      )}
    </main>
  );
}
