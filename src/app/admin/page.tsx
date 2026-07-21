import Link from "next/link";
import {
  Activity,
  CalendarDays,
  Coins,
  ListOrdered,
  ScrollText,
  Shield,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const modulos: Array<{
  href: string;
  titulo: string;
  descripcion: string;
  icono: LucideIcon;
}> = [
  {
    href: "/admin/pagos",
    titulo: "Inscripciones y pagos",
    descripcion: "Validación de pagos, cupos activos y excepciones auditadas.",
    icono: Wallet,
  },
  {
    href: "/admin/calendario",
    titulo: "Calendario",
    descripcion: "Gestión operativa de partidos y jornadas del torneo.",
    icono: CalendarDays,
  },
  {
    href: "/admin/resultados",
    titulo: "Resultados oficiales",
    descripcion: "Ingreso de marcadores, goleadores y recálculo de puntajes.",
    icono: ListOrdered,
  },
  {
    href: "/admin/fases",
    titulo: "Fases del torneo",
    descripcion: "Clasificados, finalistas y campeón oficial.",
    icono: Shield,
  },
  {
    href: "/admin/fondo-premios",
    titulo: "Fondo de premios",
    descripcion: "Recaudo, administración y distribución 50/30/20.",
    icono: Coins,
  },
  {
    href: "/admin/auditoria",
    titulo: "Auditoría",
    descripcion: "Trazabilidad de acciones administrativas relevantes.",
    icono: ScrollText,
  },
  {
    href: "/admin/salud",
    titulo: "Salud del sistema",
    descripcion: "Pausa de infraestructura, correo y ceguera ante fallos en un solo lugar.",
    icono: Activity,
  },
];

// Índice del panel administrativo.
export default function PaginaAdmin() {
  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Centro de control</p>
        <h1>Panel de administración</h1>
        <p>
          Opera la polla desde un solo lugar: pagos, resultados, fases, premios
          y auditoría con controles protegidos en servidor.
        </p>
      </header>

      <section className="metric-grid" aria-label="Resumen admin">
        <article className="metric">
          <strong className="numero">50</strong>
          <span>Cupo base</span>
        </article>
        <article className="metric metric-oro">
          <strong className="numero">90%</strong>
          <span>Fondo de premios</span>
        </article>
        <article className="metric">
          <strong className="numero">7</strong>
          <span>Categorías de puntaje</span>
        </article>
      </section>

      <section className="grid-cards" aria-label="Módulos administrativos">
        {modulos.map((modulo) => (
          <Link className="module-link" href={modulo.href} key={modulo.href}>
            <strong>
              <modulo.icono size={18} aria-hidden="true" /> {modulo.titulo}
            </strong>
            <span>{modulo.descripcion}</span>
          </Link>
        ))}
      </section>
    </main>
  );
}
