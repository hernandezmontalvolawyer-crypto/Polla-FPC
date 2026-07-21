import Link from "next/link";
import { BotonCerrarSesion } from "@/components/auth/boton-cerrar-sesion";
import { NavLateral, type EnlaceNav } from "@/components/ui/navegacion";
import { requireAdmin } from "@/lib/auth/guards";

// El guard consulta sesión y base de datos en cada petición.
export const dynamic = "force-dynamic";

const ENLACES: EnlaceNav[] = [
  { href: "/admin", texto: "Inicio", icono: "inicio" },
  { href: "/admin/pagos", texto: "Pagos y cupos", icono: "pagos" },
  { href: "/admin/calendario", texto: "Calendario", icono: "partidos" },
  { href: "/admin/resultados", texto: "Resultados", icono: "tabla" },
  { href: "/admin/fases", texto: "Fases del torneo", icono: "fases" },
  { href: "/admin/fondo-premios", texto: "Fondo de premios", icono: "fondo" },
  { href: "/admin/auditoria", texto: "Auditoría", icono: "auditoria" },
  { href: "/admin/salud", texto: "Salud del sistema", icono: "salud" },
];

// HU-A01 - Panel exclusivo de administración. La autorización se valida en el
// servidor (rol en BD + ADMIN_EMAILS), nunca solo en el frontend.
export default async function LayoutAdmin({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdmin();
  return (
    <div className="app-chrome">
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" href="/admin">
            <span className="brand-mark">ADM</span>
            <span>
              <span className="brand-name">POLLA FPC</span>
              <span className="brand-subtitle">Panel administrativo</span>
            </span>
          </Link>
          <Link className="button secondary" href="/">
            Ver sitio público
          </Link>
        </div>
      </header>
      <div className="admin-shell">
        <aside className="sidebar">
          <NavLateral enlaces={ENLACES} etiqueta="Navegación admin" />
          <BotonCerrarSesion />
        </aside>
        {children}
      </div>
      <footer className="app-footer-legal">
        <div>
          <span>
            Panel protegido con validación server-side y bitácora de auditoría.
          </span>
        </div>
      </footer>
    </div>
  );
}
