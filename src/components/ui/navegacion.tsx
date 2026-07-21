"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  CalendarDays,
  ClipboardList,
  Coins,
  History,
  Home,
  ListOrdered,
  LogIn,
  Menu,
  ScrollText,
  Shield,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";

// Navegación de la aplicación. Los layouts (Server Components) pasan enlaces
// serializables; aquí se resuelven iconos, estado activo por ruta y el menú
// hamburguesa en móvil.

const ICONOS: Record<string, LucideIcon> = {
  inicio: Home,
  partidos: CalendarDays,
  tabla: ListOrdered,
  premios: Trophy,
  reglas: ScrollText,
  historial: History,
  prediccion: ClipboardList,
  ingresar: LogIn,
  registro: UserPlus,
  pagos: Wallet,
  usuarios: Users,
  fases: Shield,
  fondo: Coins,
  auditoria: ScrollText,
  salud: Activity,
};

export type EnlaceNav = {
  href: string;
  texto: string;
  icono?: keyof typeof ICONOS;
  cta?: boolean;
};

function esActivo(pathname: string, href: string): boolean {
  if (href === "/" || href === "/admin") {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavSuperior({
  enlaces,
  etiqueta,
  children,
}: {
  enlaces: EnlaceNav[];
  etiqueta: string;
  children?: React.ReactNode;
}) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <button
        type="button"
        className="nav-toggle"
        aria-expanded={abierto}
        aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
        onClick={() => setAbierto((previo) => !previo)}
      >
        {abierto ? (
          <X size={20} aria-hidden="true" />
        ) : (
          <Menu size={20} aria-hidden="true" />
        )}
      </button>
      <nav
        className={`nav-links${abierto ? " abierto" : ""}`}
        aria-label={etiqueta}
        onClick={() => setAbierto(false)}
      >
        {enlaces.map((enlace) => {
          const Icono = enlace.icono ? ICONOS[enlace.icono] : null;
          const activo = esActivo(pathname, enlace.href);
          return (
            <Link
              key={enlace.href}
              href={enlace.href}
              className={`${activo ? "activo" : ""}${enlace.cta ? " nav-cta" : ""}`.trim()}
              aria-current={activo ? "page" : undefined}
            >
              {Icono && <Icono size={16} aria-hidden="true" />}
              {enlace.texto}
            </Link>
          );
        })}
        {children}
      </nav>
    </>
  );
}

export function NavInferior({
  enlaces,
  etiqueta,
}: {
  enlaces: EnlaceNav[];
  etiqueta: string;
}) {
  const pathname = usePathname();

  return (
    <nav className="nav-inferior" aria-label={etiqueta}>
      {enlaces.map((enlace) => {
        const Icono = enlace.icono ? ICONOS[enlace.icono] : Home;
        const activo = esActivo(pathname, enlace.href);
        return (
          <Link
            key={enlace.href}
            href={enlace.href}
            className={activo ? "activo" : undefined}
            aria-current={activo ? "page" : undefined}
          >
            <Icono size={19} aria-hidden="true" />
            {enlace.texto}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavLateral({
  enlaces,
  etiqueta,
}: {
  enlaces: EnlaceNav[];
  etiqueta: string;
}) {
  const pathname = usePathname();

  return (
    <nav className="sidebar-nav" aria-label={etiqueta}>
      {enlaces.map((enlace) => {
        const Icono = enlace.icono ? ICONOS[enlace.icono] : Home;
        const activo = esActivo(pathname, enlace.href);
        return (
          <Link
            key={enlace.href}
            href={enlace.href}
            className={activo ? "activo" : undefined}
            aria-current={activo ? "page" : undefined}
          >
            <Icono size={17} aria-hidden="true" />
            {enlace.texto}
          </Link>
        );
      })}
    </nav>
  );
}
