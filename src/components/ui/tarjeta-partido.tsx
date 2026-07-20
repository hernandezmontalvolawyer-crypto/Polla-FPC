import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatearFechaCorta } from "@/lib/presentacion/fechas";
import { CuentaRegresiva } from "./cuenta-regresiva";
import { EscudoEquipo } from "./escudo-equipo";

// Tarjeta de partido: componente central del rediseño. Muestra el duelo con
// escudos, el marcador (real o pronosticado) y el estado del cierre. Si
// recibe `href` toda la tarjeta es un enlace.

type Equipo = { nombre: string; escudoUrl?: string | null };

type Props = {
  faseEtiqueta: string;
  local: Equipo;
  visitante: Equipo;
  fechaHora: Date;
  cierre: Date;
  abierto: boolean;
  href?: string;
  prediccion?: { golesLocal: number; golesVisitante: number } | null;
  resultado?: { golesLocal: number; golesVisitante: number } | null;
  accion?: string;
};

export function TarjetaPartido({
  faseEtiqueta,
  local,
  visitante,
  fechaHora,
  cierre,
  abierto,
  href,
  prediccion,
  resultado,
  accion,
}: Props) {
  const marcador = resultado ?? prediccion ?? null;
  const etiquetaMarcador = resultado
    ? "Resultado final"
    : prediccion
      ? "Tu pronóstico"
      : null;

  const contenido = (
    <>
      <div className="tp-cabecera">
        <span className="tp-fase">{faseEtiqueta}</span>
        {resultado ? (
          <span className="badge muted">Final</span>
        ) : abierto ? (
          <CuentaRegresiva cierreIso={cierre.toISOString()} />
        ) : (
          <span className="badge muted">Cerrada</span>
        )}
      </div>

      <div className="tp-duelo">
        <div className="tp-equipo">
          <EscudoEquipo
            nombre={local.nombre}
            escudoUrl={local.escudoUrl}
            tamano="md"
          />
          <span className="nombre">{local.nombre}</span>
        </div>
        <div className="tp-centro">
          {marcador ? (
            <>
              <span className="tp-marcador numero">
                {marcador.golesLocal} : {marcador.golesVisitante}
              </span>
              <span className="tp-etiqueta">{etiquetaMarcador}</span>
            </>
          ) : (
            <span className="tp-marcador vs">VS</span>
          )}
        </div>
        <div className="tp-equipo">
          <EscudoEquipo
            nombre={visitante.nombre}
            escudoUrl={visitante.escudoUrl}
            tamano="md"
          />
          <span className="nombre">{visitante.nombre}</span>
        </div>
      </div>

      <div className="tp-pie">
        <span>{formatearFechaCorta(fechaHora)} COT</span>
        {accion && (
          <span className="accion">
            {accion}
            <ChevronRight size={14} aria-hidden="true" />
          </span>
        )}
      </div>
    </>
  );

  if (href) {
    return (
      <Link className="tarjeta-partido" href={href}>
        {contenido}
      </Link>
    );
  }

  return <article className="tarjeta-partido">{contenido}</article>;
}
