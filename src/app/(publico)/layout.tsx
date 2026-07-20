import Link from "next/link";
import { PiePagina } from "@/components/ui/pie-pagina";
import { NavSuperior, type EnlaceNav } from "@/components/ui/navegacion";

const ENLACES: EnlaceNav[] = [
  { href: "/tabla-posiciones", texto: "Tabla", icono: "tabla" },
  { href: "/premios", texto: "Premios", icono: "premios" },
  { href: "/reglas", texto: "Reglas", icono: "reglas" },
  { href: "/registro", texto: "Registro", icono: "registro" },
  { href: "/login", texto: "Ingresar", icono: "ingresar", cta: true },
];

// Rutas públicas: no requieren sesión.
export default function LayoutPublico({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="app-chrome">
      <header className="topbar">
        <div className="topbar-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">FPC</span>
            <span>
              <span className="brand-name">POLLA FPC</span>
              <span className="brand-subtitle">Liga BetPlay Dimayor II 2026</span>
            </span>
          </Link>
          <NavSuperior enlaces={ENLACES} etiqueta="Navegación pública" />
        </div>
      </header>
      {children}
      <PiePagina />
    </div>
  );
}
