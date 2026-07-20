// Verificación de Row Level Security (Eslabón 1, hallazgo RLS de la
// bitácora): confirma, usando EXCLUSIVAMENTE la anon key pública, que la API
// REST de Supabase (PostgREST) no expone filas del esquema public. La
// aplicación accede a los datos solo vía Prisma (rol postgres, que omite
// RLS); esta API pública es una superficie que Prisma no usa pero que la
// anon key sí habilita en cuanto viaja al navegador.
//
// Solo hace lecturas (`select=*&limit=1`); nunca escribe ni borra datos.
// Funciona contra cualquier entorno: toma la URL y la anon key de las
// mismas variables que usa la aplicación (NEXT_PUBLIC_SUPABASE_URL,
// NEXT_PUBLIC_SUPABASE_ANON_KEY), así que apuntan a QA o a producción según
// el .env que se cargue.
//
// Ejecutar: npm run verificar:rls
//   (equivalente: tsx --env-file=.env --tsconfig tsconfig.json scripts/verificar-rls.ts)
//
// Criterio de PASA/FALLA por tabla, según el comportamiento real de
// PostgREST con RLS habilitado y sin políticas (deniega todas las filas
// pero la consulta igual responde 200 con arreglo vacío):
//   - 401/403                        → PASA (acceso denegado explícitamente)
//   - 200 y arreglo vacío            → PASA (ninguna fila expuesta)
//   - 200 y arreglo con filas        → FALLA (RLS ausente o mal configurado:
//                                       la anon key leyó datos reales)
//   - cualquier otra respuesta       → ERROR (no se pudo determinar; revisar
//                                       manualmente — no cuenta como PASA)

const TABLAS = [
  "rol",
  "usuario",
  "equipo",
  "jugador",
  "partido",
  "prediccion_inicial",
  "prediccion_clasificado",
  "prediccion_partido",
  "resultado_oficial",
  "resultado_goleador",
  "puntaje",
  "pago",
  "fondo_premios",
  "bitacora_auditoria",
  "resultado_torneo",
  "clasificado_oficial",
] as const;

type Resultado = "PASA" | "FALLA" | "ERROR";

function leerConfiguracion(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    console.error(
      "verificar:rls bloqueado: define NEXT_PUBLIC_SUPABASE_URL y " +
        "NEXT_PUBLIC_SUPABASE_ANON_KEY (las mismas variables que usa la " +
        "aplicación) apuntando al entorno que quieras verificar."
    );
    console.error(
      "PENDIENTE DE ENTORNO: no hay proyecto Supabase real configurado en " +
        "esta ejecución; este paso no puede verificarse sin uno."
    );
    process.exit(1);
  }

  return { url: url.replace(/\/+$/, ""), anonKey };
}

async function verificarTabla(
  url: string,
  anonKey: string,
  tabla: string
): Promise<{ resultado: Resultado; detalle: string }> {
  const endpoint = `${url}/rest/v1/${tabla}?select=*&limit=1`;

  let respuesta: Response;
  try {
    respuesta = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    });
  } catch (error) {
    return {
      resultado: "ERROR",
      detalle: `no se pudo conectar (${(error as Error).message})`,
    };
  }

  if (respuesta.status === 401 || respuesta.status === 403) {
    return { resultado: "PASA", detalle: `HTTP ${respuesta.status}, acceso denegado` };
  }

  if (respuesta.status === 200) {
    let cuerpo: unknown;
    try {
      cuerpo = await respuesta.json();
    } catch {
      return { resultado: "ERROR", detalle: "HTTP 200 con cuerpo no JSON" };
    }

    if (Array.isArray(cuerpo) && cuerpo.length === 0) {
      return { resultado: "PASA", detalle: "HTTP 200, 0 filas devueltas" };
    }

    const filas = Array.isArray(cuerpo) ? cuerpo.length : 1;
    return {
      resultado: "FALLA",
      detalle: `HTTP 200, ${filas} fila(s) expuesta(s) vía anon key`,
    };
  }

  return {
    resultado: "ERROR",
    detalle: `HTTP ${respuesta.status} inesperado; revisar manualmente`,
  };
}

async function main() {
  const { url, anonKey } = leerConfiguracion();

  console.log(`Verificando RLS contra ${url} (solo lecturas, sin escritura)\n`);

  const filas: Array<{ tabla: string; resultado: Resultado; detalle: string }> = [];
  for (const tabla of TABLAS) {
    const { resultado, detalle } = await verificarTabla(url, anonKey, tabla);
    filas.push({ tabla, resultado, detalle });
    const marca = resultado === "PASA" ? "✔" : resultado === "FALLA" ? "✘" : "⚠";
    console.log(`  ${marca} ${resultado.padEnd(5)} ${tabla.padEnd(24)} ${detalle}`);
  }

  const fallas = filas.filter((f) => f.resultado === "FALLA");
  const errores = filas.filter((f) => f.resultado === "ERROR");

  console.log(
    `\n${filas.length} tablas verificadas: ${filas.length - fallas.length - errores.length} PASA, ` +
      `${fallas.length} FALLA, ${errores.length} ERROR.`
  );

  if (fallas.length > 0 || errores.length > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
