import Link from "next/link";
import { BotonCerrarSesion } from "@/components/auth/boton-cerrar-sesion";
import { PiePagina } from "@/components/ui/pie-pagina";
import {
  NavInferior,
  NavSuperior,
  type EnlaceNav,
} from "@/components/ui/navegacion";

const ENLACES: EnlaceNav[] = [
  { href: "/partidos", texto: "Partidos", icono: "partidos" },
  { href: "/prediccion-inicial", texto: "Predicción inicial", icono: "prediccion" },
  { href: "/tabla-posiciones", texto: "Tabla", icono: "tabla" },
  { href: "/mi-historial", texto: "Mi perfil", icono: "historial" },
];

const ENLACES_MOVIL: EnlaceNav[] = [
  { href: "/partidos", texto: "Partidos", icono: "partidos" },
  { href: "/prediccion-inicial", texto: "Inicial", icono: "prediccion" },
  { href: "/tabla-posiciones", texto: "Tabla", icono: "tabla" },
  { href: "/mi-historial", texto: "Perfil", icono: "historial" },
];

// Grupo de rutas del participante. Login y registro permanecen accesibles sin
// sesión; las páginas privadas aplican sus guards propios.
export default function LayoutParticipante({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="app-chrome con-nav-inferior">
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">FPC</span>
            <span>
              <span className="brand-name">POLLA FPC</span>
              <span className="brand-subtitle">Zona participante</span>
            </span>
          </Link>
          <NavSuperior enlaces={ENLACES} etiqueta="Navegación participante">
            <BotonCerrarSesion />
          </NavSuperior>
        </div>
      </header>
      {children}
      <PiePagina />
      <NavInferior enlaces={ENLACES_MOVIL} etiqueta="Navegación inferior" />
    </div>
  );
}
