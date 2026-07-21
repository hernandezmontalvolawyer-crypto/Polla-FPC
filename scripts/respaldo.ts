// Respaldo completo de la base de datos (Eslabón 0 — cierre de puesta en
// producción). No hay estrategia de respaldo documentada hasta este punto,
// pese a que el sistema custodia predicciones selladas, pagos y el fondo de
// premios — este script cierra ese vacío.
//
// Usa siempre DIRECT_URL (conexión directa, puerto 5432) — nunca DATABASE_URL
// (conexión pooled vía pgbouncer): pg_dump requiere una sesión de sesión
// completa que el modo "transaction" de pgbouncer no garantiza.
//
// Formato "custom" de pg_dump (-Fc): comprimido, y permite verificar la
// integridad del archivo con `pg_restore --list` SIN restaurarlo primero —
// un volcado truncado o corrupto falla ese comando de inmediato, en vez de
// descubrirse recién el día que hace falta usarlo.
//
// Verificaciones automáticas antes de declarar éxito (ninguna es opcional):
//   1. pg_dump termina con código de salida 0.
//   2. El archivo existe y su tamaño supera un mínimo razonable.
//   3. `pg_restore --list` sobre el archivo no falla (no está truncado) y su
//      tabla de contenidos incluye la definición de las 17 tablas esperadas
//      del esquema (prisma/schema.prisma, todas con @@map(...)) — se dumpea
//      la estructura completa aunque una tabla esté vacía de datos, así que
//      esta comprobación es válida incluso contra una base de QA sin poblar.
//
// Requiere `pg_dump` y `pg_restore` en el PATH (cliente de PostgreSQL; en
// Windows normalmente "C:\Program Files\PostgreSQL\<version>\bin").
//
// Uso:
//   npm run respaldo                       (vuelca DIRECT_URL en ./respaldos)
//   npm run respaldo -- --dir otra/ruta     (otro directorio de salida)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";

// Debe reflejar exactamente las 17 tablas @@map(...) de prisma/schema.prisma.
// Si el esquema gana o pierde un modelo, esta lista debe actualizarse junto
// con la migración correspondiente — es la fuente de verdad de "completo".
const TABLAS_ESPERADAS = [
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
  "resultado_torneo",
  "clasificado_oficial",
  "estado_sistema",
  "bitacora_auditoria",
] as const;

// Un pg_dump -Fc de un esquema vacío igual pesa varios KB por la tabla de
// contenidos y los metadatos; bajar de esto es indicio casi seguro de un
// archivo truncado o de un pg_dump que falló a medias sin devolver !=0.
const TAMANO_MINIMO_BYTES = 2_000;

function log(mensaje: string) {
  console.log(`  ✔ ${mensaje}`);
}

function fallar(mensaje: string): never {
  console.error(`\n✖ ${mensaje}\n`);
  process.exit(1);
}

function timestampArchivo(fecha = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${fecha.getUTCFullYear()}${pad(fecha.getUTCMonth() + 1)}${pad(fecha.getUTCDate())}` +
    `-${pad(fecha.getUTCHours())}${pad(fecha.getUTCMinutes())}${pad(fecha.getUTCSeconds())}Z`
  );
}

function leerArgumento(bandera: string): string | undefined {
  const i = process.argv.indexOf(bandera);
  if (i === -1 || i + 1 >= process.argv.length) return undefined;
  return process.argv[i + 1];
}

function construirEnvPg(directUrl: string): NodeJS.ProcessEnv {
  let url: URL;
  try {
    url = new URL(directUrl);
  } catch {
    fallar("DIRECT_URL no es una cadena de conexión Postgres válida.");
  }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    fallar("DIRECT_URL debe empezar por postgresql:// o postgres://.");
  }

  const hostLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  const sslmode = url.searchParams.get("sslmode") ?? (hostLocal ? undefined : "require");

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.replace(/^\//, "")),
  };
  if (sslmode) env.PGSSLMODE = sslmode;
  return env;
}

function ejecutar(
  comando: string,
  args: string[],
  env: NodeJS.ProcessEnv
): { status: number | null; stdout: string; stderr: string } {
  const resultado = spawnSync(comando, args, { env, encoding: "utf-8" });
  if (resultado.error) {
    if ((resultado.error as NodeJS.ErrnoException).code === "ENOENT") {
      fallar(
        `No se encontró "${comando}" en el PATH. Instala el cliente de PostgreSQL ` +
          `(en Windows: agrega "C:\\Program Files\\PostgreSQL\\<version>\\bin" al PATH) ` +
          `y vuelve a intentar.`
      );
    }
    fallar(`Fallo al ejecutar ${comando}: ${resultado.error.message}`);
  }
  return {
    status: resultado.status,
    stdout: resultado.stdout ?? "",
    stderr: resultado.stderr ?? "",
  };
}

async function main() {
  const directUrl = process.env.DIRECT_URL;
  if (!directUrl) {
    fallar(
      "DIRECT_URL no está definida. El respaldo usa siempre la conexión " +
        "directa (puerto 5432), nunca la conexión pooled de la aplicación."
    );
  }

  const dirSalida = leerArgumento("--dir") ?? "respaldos";
  const rutaAbsolutaDir = path.resolve(process.cwd(), dirSalida);
  if (!existsSync(rutaAbsolutaDir)) {
    mkdirSync(rutaAbsolutaDir, { recursive: true });
  }

  const nombreArchivo = `polla-fpc_${timestampArchivo()}.dump`;
  const rutaArchivo = path.join(rutaAbsolutaDir, nombreArchivo);

  console.log(`Respaldo de la base de datos → ${rutaArchivo}`);
  console.log("Conexión: DIRECT_URL (directa, puerto 5432)\n");

  const env = construirEnvPg(directUrl!);

  // Paso 1 — volcado completo en formato custom (esquema + datos + índices +
  // restricciones; sin propietario/privilegios, portable entre roles).
  const dump = ejecutar(
    "pg_dump",
    ["--format=custom", "--no-owner", "--no-privileges", "--file", rutaArchivo],
    env
  );
  if (dump.status !== 0) {
    fallar(
      `pg_dump terminó con código ${dump.status}. Salida de error:\n${dump.stderr}`
    );
  }
  log(`pg_dump terminó con código de salida 0`);

  // Paso 2 — el archivo existe y no está sospechosamente vacío/pequeño.
  if (!existsSync(rutaArchivo)) {
    fallar("pg_dump reportó éxito pero el archivo de salida no existe.");
  }
  const tamano = statSync(rutaArchivo).size;
  if (tamano < TAMANO_MINIMO_BYTES) {
    fallar(
      `El archivo de respaldo pesa solo ${tamano} bytes (mínimo esperado: ` +
        `${TAMANO_MINIMO_BYTES}) — probablemente truncado o vacío. No se declara éxito.`
    );
  }
  log(`Archivo generado: ${tamano.toLocaleString("es-CO")} bytes`);

  // Paso 3 — integridad del archivo: pg_restore --list no requiere una base
  // de datos destino, solo lee la tabla de contenidos del propio archivo. Si
  // el volcado quedó truncado a medio escribir, este comando falla aquí,
  // antes de que nadie confíe en un respaldo inservible.
  const listado = ejecutar("pg_restore", ["--list", rutaArchivo], env);
  if (listado.status !== 0) {
    fallar(
      `El archivo de respaldo está corrupto o truncado: pg_restore --list ` +
        `falló con código ${listado.status}.\n${listado.stderr}`
    );
  }
  log("pg_restore --list confirma que el archivo no está truncado");

  // Paso 4 — la tabla de contenidos incluye la definición de las 17 tablas
  // esperadas (aunque alguna esté vacía de filas, su DDL siempre se vuelca).
  const faltantes = TABLAS_ESPERADAS.filter((tabla) => {
    const patron = new RegExp(`\\bTABLE\\s+public\\s+${tabla}\\b`);
    return !patron.test(listado.stdout);
  });
  if (faltantes.length > 0) {
    fallar(
      `El volcado no incluye la definición de ${faltantes.length} tabla(s) ` +
        `esperada(s): ${faltantes.join(", ")}. No se declara éxito.`
    );
  }
  log(`Las ${TABLAS_ESPERADAS.length} tablas esperadas están presentes en el volcado`);

  console.log(`\nRespaldo verificado y completo: ${rutaArchivo}`);
  console.log(
    "Restaurar con: pg_restore --clean --if-exists --no-owner --dbname=<DIRECT_URL destino> " +
      `"${rutaArchivo}"`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
