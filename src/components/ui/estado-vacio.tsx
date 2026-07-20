import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CalendarX2 } from "lucide-react";

// Estado vacío amigable: icono grande, mensaje y llamado a la acción opcional.

type Props = {
  titulo: string;
  mensaje: string;
  icono?: LucideIcon;
  cta?: { href: string; texto: string };
};

export function EstadoVacio({
  titulo,
  mensaje,
  icono: Icono = CalendarX2,
  cta,
}: Props) {
  return (
    <div className="estado-vacio">
      <Icono size={44} strokeWidth={1.4} aria-hidden="true" />
      <strong>{titulo}</strong>
      <p>{mensaje}</p>
      {cta && (
        <Link className="button secondary" href={cta.href}>
          {cta.texto}
        </Link>
      )}
    </div>
  );
}
