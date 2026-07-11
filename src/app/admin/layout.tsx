import Link from "next/link";
import { BotonCerrarSesion } from "@/components/auth/boton-cerrar-sesion";
import { requireAdmin } from "@/lib/auth/guards";

// El guard consulta sesion y base de datos en cada peticion.
export const dynamic = "force-dynamic";

// HU-A01 - Panel exclusivo de administracion. La autorizacion se valida en el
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
          <nav className="nav-links" aria-label="Navegacion admin">
            <Link href="/admin">Inicio</Link>
            <Link href="/admin/pagos">Pagos</Link>
            <Link href="/admin/calendario">Calendario</Link>
            <Link href="/admin/resultados">Resultados</Link>
            <Link href="/admin/fases">Fases</Link>
            <Link href="/admin/fondo-premios">Premios</Link>
            <Link href="/admin/auditoria">Auditoria</Link>
            <BotonCerrarSesion />
          </nav>
        </div>
      </header>
      {children}
      <footer className="app-footer">
        Panel protegido con validacion server-side y bitacora de auditoria.
      </footer>
    </div>
  );
}
