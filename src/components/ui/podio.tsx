import { Medal, Trophy } from "lucide-react";
import { Avatar } from "./avatar";

// Podio del leaderboard: los tres primeros puestos con el líder al centro.

type Puesto = { nombre: string; total: number };

type Props = {
  primero?: Puesto;
  segundo?: Puesto;
  tercero?: Puesto;
};

export function Podio({ primero, segundo, tercero }: Props) {
  if (!primero) {
    return null;
  }

  return (
    <div className="podio" aria-label="Podio de la polla">
      {segundo && (
        <div className="podio-puesto plata">
          <Avatar nombre={segundo.nombre} />
          <span className="nombre">{segundo.nombre}</span>
          <span className="puntos numero">{segundo.total} pts</span>
          <span className="lugar">
            <Medal size={12} aria-hidden="true" /> 2.º puesto
          </span>
        </div>
      )}
      <div className="podio-puesto oro">
        <Avatar nombre={primero.nombre} tamano="lg" />
        <span className="nombre">{primero.nombre}</span>
        <span className="puntos numero">{primero.total} pts</span>
        <span className="lugar">
          <Trophy size={12} aria-hidden="true" /> Líder
        </span>
      </div>
      {tercero && (
        <div className="podio-puesto bronce">
          <Avatar nombre={tercero.nombre} />
          <span className="nombre">{tercero.nombre}</span>
          <span className="puntos numero">{tercero.total} pts</span>
          <span className="lugar">
            <Medal size={12} aria-hidden="true" /> 3.er puesto
          </span>
        </div>
      )}
    </div>
  );
}
