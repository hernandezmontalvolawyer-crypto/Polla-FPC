/* eslint-disable @next/next/no-img-element */

// Escudo visual de un equipo. Si el equipo tiene escudo_url se muestra la
// imagen; si no, un monograma circular con los colores tradicionales del club
// (mapa de la Liga BetPlay) o un color estable derivado del nombre.

type Tamano = "sm" | "md" | "lg" | "xl";

type Props = {
  nombre: string;
  escudoUrl?: string | null;
  tamano?: Tamano;
  campeon?: boolean;
};

type ColorClub = { fondo: string; texto: string };

// Colores tradicionales por club (coincidencia por subcadena del nombre
// normalizado). Los equipos no mapeados reciben un color estable por hash.
const COLORES_CLUBES: Array<[string, ColorClub]> = [
  ["nacional", { fondo: "#12A150", texto: "#ffffff" }],
  ["medellin", { fondo: "#DA291C", texto: "#ffffff" }],
  ["millonarios", { fondo: "#2447B2", texto: "#ffffff" }],
  ["santa fe", { fondo: "#CE1126", texto: "#ffffff" }],
  ["america", { fondo: "#E30613", texto: "#ffffff" }],
  ["deportivo cali", { fondo: "#007A33", texto: "#ffffff" }],
  ["junior", { fondo: "#C8102E", texto: "#ffffff" }],
  ["tolima", { fondo: "#7A2E3F", texto: "#FFD65C" }],
  ["once caldas", { fondo: "#5C6770", texto: "#ffffff" }],
  ["bucaramanga", { fondo: "#F2B705", texto: "#1d4220" }],
  ["pereira", { fondo: "#E8B711", texto: "#7a1010" }],
  ["envigado", { fondo: "#F58220", texto: "#3a1d00" }],
  ["aguilas", { fondo: "#C99A2C", texto: "#2b2004" }],
  ["alianza", { fondo: "#16793F", texto: "#ffffff" }],
  ["fortaleza", { fondo: "#D8A31A", texto: "#2b2004" }],
  ["chico", { fondo: "#3A6EC1", texto: "#ffffff" }],
  ["equidad", { fondo: "#0C6B3D", texto: "#ffffff" }],
  ["pasto", { fondo: "#1F4E9C", texto: "#ffffff" }],
  ["union magdalena", { fondo: "#1D4F91", texto: "#ffffff" }],
  ["llaneros", { fondo: "#2E8B57", texto: "#ffffff" }],
  ["cortulua", { fondo: "#B02A2A", texto: "#ffffff" }],
  ["huila", { fondo: "#F2C51D", texto: "#0f4f2a" }],
  ["quindio", { fondo: "#1C7A3A", texto: "#ffffff" }],
  ["cucuta", { fondo: "#D0342C", texto: "#ffffff" }],
  ["cartagena", { fondo: "#F2B705", texto: "#7a1010" }],
];

const PALABRAS_VACIAS = new Set([
  "de",
  "del",
  "la",
  "el",
  "los",
  "las",
  "fc",
  "cd",
  "club",
  "deportes",
  "atletico",
  "independiente",
  "real",
]);

function normalizar(nombre: string): string {
  return nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function colorDelClub(nombre: string): ColorClub {
  const clave = normalizar(nombre);
  for (const [patron, color] of COLORES_CLUBES) {
    if (clave.includes(patron)) {
      return color;
    }
  }
  // Color estable por hash para equipos fuera del mapa (p. ej. datos de QA).
  let hash = 0;
  for (const caracter of clave) {
    hash = (hash * 31 + caracter.charCodeAt(0)) % 360;
  }
  return { fondo: `hsl(${hash} 45% 34%)`, texto: "#ffffff" };
}

function abreviatura(nombre: string): string {
  const palabras = normalizar(nombre)
    .split(/\s+/)
    .filter((palabra) => palabra && !PALABRAS_VACIAS.has(palabra));
  const base = palabras.length > 0 ? palabras : [normalizar(nombre)];
  if (base.length === 1) {
    return base[0].slice(0, 3);
  }
  return base
    .slice(0, 3)
    .map((palabra) => palabra[0])
    .join("");
}

export function EscudoEquipo({
  nombre,
  escudoUrl,
  tamano = "md",
  campeon = false,
}: Props) {
  const clases = `escudo ${tamano}${campeon ? " campeon" : ""}`;

  if (escudoUrl) {
    return (
      <span className={clases}>
        <img src={escudoUrl} alt={`Escudo de ${nombre}`} />
      </span>
    );
  }

  const color = colorDelClub(nombre);
  return (
    <span
      className={clases}
      style={{ background: color.fondo, color: color.texto }}
      aria-hidden="true"
      title={nombre}
    >
      {abreviatura(nombre)}
    </span>
  );
}
