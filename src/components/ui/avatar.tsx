// Avatar de participante: iniciales sobre un color estable derivado del
// nombre (sin imágenes, coherente con el tema oscuro).

type Props = {
  nombre: string;
  tamano?: "md" | "lg";
};

function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/);
  const primera = palabras[0]?.[0] ?? "?";
  const segunda = palabras.length > 1 ? palabras[1][0] : "";
  return `${primera}${segunda}`;
}

function tono(nombre: string): number {
  let hash = 0;
  for (const caracter of nombre.toLowerCase()) {
    hash = (hash * 31 + caracter.charCodeAt(0)) % 360;
  }
  return hash;
}

export function Avatar({ nombre, tamano = "md" }: Props) {
  return (
    <span
      className={`avatar${tamano === "lg" ? " lg" : ""}`}
      style={{ background: `hsl(${tono(nombre)} 42% 38%)` }}
      aria-hidden="true"
    >
      {iniciales(nombre)}
    </span>
  );
}
