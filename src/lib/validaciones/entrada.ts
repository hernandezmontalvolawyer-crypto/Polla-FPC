// Saneamiento de entrada de formularios (FormData → tipos seguros).
// Compartido por las Server Actions de participante y administrador.

export function parseId(valor: FormDataEntryValue | null): number | null {
  if (typeof valor !== "string" || !/^\d+$/.test(valor)) {
    return null;
  }
  return Number.parseInt(valor, 10);
}

// Goles: entero 0–99. El límite superior es una cota de sanidad de entrada,
// no una regla de negocio.
export function parseGoles(valor: FormDataEntryValue | null): number | null {
  if (typeof valor !== "string" || !/^\d{1,2}$/.test(valor)) {
    return null;
  }
  return Number.parseInt(valor, 10);
}

export function parseTexto(
  valor: FormDataEntryValue | null,
  { minimo = 1, maximo = 200 }: { minimo?: number; maximo?: number } = {}
): string | null {
  if (typeof valor !== "string") {
    return null;
  }
  const texto = valor.trim();
  if (texto.length < minimo || texto.length > maximo) {
    return null;
  }
  return texto;
}
