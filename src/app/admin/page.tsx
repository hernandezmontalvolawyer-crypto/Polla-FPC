import Link from "next/link";

const modulos = [
  {
    href: "/admin/pagos",
    titulo: "Inscripciones y pagos",
    descripcion: "Validacion de pagos, cupos activos y excepciones auditadas.",
  },
  {
    href: "/admin/calendario",
    titulo: "Calendario",
    descripcion: "Gestion operativa de partidos y jornadas del torneo.",
  },
  {
    href: "/admin/resultados",
    titulo: "Resultados oficiales",
    descripcion: "Ingreso de marcadores, goleadores y recalculo de puntajes.",
  },
  {
    href: "/admin/fases",
    titulo: "Fases del torneo",
    descripcion: "Clasificados, finalistas y campeon oficial.",
  },
  {
    href: "/admin/fondo-premios",
    titulo: "Fondo de premios",
    descripcion: "Recaudo, administracion y distribucion 50/30/20.",
  },
  {
    href: "/admin/auditoria",
    titulo: "Auditoria",
    descripcion: "Trazabilidad de acciones administrativas relevantes.",
  },
];

// Indice del panel administrativo.
export default function PaginaAdmin() {
  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Centro de control</p>
        <h1>Panel de administracion</h1>
        <p>
          Opera la polla desde un solo lugar: pagos, resultados, fases, premios
          y auditoria con controles protegidos en servidor.
        </p>
      </header>

      <section className="metric-grid" aria-label="Resumen admin">
        <article className="metric">
          <strong>50</strong>
          <span>Cupo base</span>
        </article>
        <article className="metric">
          <strong>90%</strong>
          <span>Fondo de premios</span>
        </article>
        <article className="metric">
          <strong>7</strong>
          <span>Categorias de puntaje</span>
        </article>
      </section>

      <section className="grid-cards" aria-label="Modulos administrativos">
        {modulos.map((modulo) => (
          <Link className="module-link" href={modulo.href} key={modulo.href}>
            <strong>{modulo.titulo}</strong>
            <span>{modulo.descripcion}</span>
          </Link>
        ))}
      </section>
    </main>
  );
}
