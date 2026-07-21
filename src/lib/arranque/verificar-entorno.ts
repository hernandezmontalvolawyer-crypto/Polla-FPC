// Validación de arranque (Eslabón 4, tarea 2): las variables de entorno
// críticas se comprueban UNA VEZ, al iniciar el proceso (ver
// src/instrumentation.ts), en vez de fallar de forma diferida y confusa la
// primera vez que una petición real las necesita (p. ej. AUTH_MODO_LOCAL_SECRETO
// hoy solo se valida dentro de src/lib/auth/modo-local.ts::secreto(), la
// primera vez que alguien inicia sesión — demasiado tarde para un sistema sin
// equipo de guardia).
//
// Función pura (recibe el entorno como parámetro) para poder probarla sin
// mutar process.env real — ver scripts/qa-motor.ts.
//
// Los `detalle` de cada chequeo NUNCA incluyen el valor de la variable
// (solo su nombre y, cuando aplica, un ejemplo genérico): la misma
// estructura se reutiliza tal cual en /admin/salud, que no debe exponer
// valores de configuración ni siquiera parcialmente.

export interface ChequeoEntorno {
  clave: string;
  etiqueta: string;
  ok: boolean;
  detalle: string;
}

export interface ResultadoVerificacionEntorno {
  ok: boolean;
  chequeos: ChequeoEntorno[];
}

// Subconjunto de NodeJS.ProcessEnv (sin NODE_ENV ni el resto de propiedades
// obligatorias del ambiente real): permite probar la función con objetos
// literales pequeños en scripts/qa-motor.ts sin construir un ProcessEnv completo.
type EntornoParcial = Record<string, string | undefined>;

function chequearBaseDeDatos(env: EntornoParcial): ChequeoEntorno {
  const valor = env.DATABASE_URL;
  const ok = Boolean(valor) && /^postgres(ql)?:\/\//.test(valor ?? "");
  return {
    clave: "database_url",
    etiqueta: "Base de datos (DATABASE_URL)",
    ok,
    detalle: ok
      ? ""
      : "DATABASE_URL debe estar definida como una cadena de conexión PostgreSQL (postgresql://... o postgres://...).",
  };
}

function chequearAutenticacion(env: EntornoParcial): ChequeoEntorno {
  const supabaseUrl = Boolean(env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseAnon = Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const supabaseParcial = supabaseUrl !== supabaseAnon;
  let supabaseUrlValida = true;
  if (supabaseUrl && env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      new URL(env.NEXT_PUBLIC_SUPABASE_URL);
    } catch {
      supabaseUrlValida = false;
    }
  }
  const supabaseListo = supabaseUrl && supabaseAnon && supabaseUrlValida;

  const modoLocalPedido = env.AUTH_MODO_LOCAL === "1";
  const secretoLocalOk = Boolean(env.AUTH_MODO_LOCAL_SECRETO) && (env.AUTH_MODO_LOCAL_SECRETO?.length ?? 0) >= 32;
  const modoLocalListo = modoLocalPedido && secretoLocalOk;

  const ok = supabaseParcial ? false : supabaseListo || modoLocalListo;

  let detalle = "";
  if (!ok) {
    if (supabaseParcial) {
      detalle =
        "NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY deben definirse juntas, o ninguna de las dos.";
    } else if (supabaseUrl && !supabaseUrlValida) {
      detalle = "NEXT_PUBLIC_SUPABASE_URL no es una URL válida.";
    } else if (modoLocalPedido && !secretoLocalOk) {
      detalle = "AUTH_MODO_LOCAL=1 requiere AUTH_MODO_LOCAL_SECRETO con al menos 32 caracteres.";
    } else {
      detalle =
        "Ningún mecanismo de autenticación está configurado: define NEXT_PUBLIC_SUPABASE_URL + " +
        "NEXT_PUBLIC_SUPABASE_ANON_KEY (producción), o AUTH_MODO_LOCAL=1 con AUTH_MODO_LOCAL_SECRETO (solo desarrollo).";
    }
  }

  return { clave: "autenticacion", etiqueta: "Autenticación (Supabase o modo local)", ok, detalle };
}

function chequearAdminEmails(env: EntornoParcial): ChequeoEntorno {
  const correos = (env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  const formatoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const invalidos = correos.filter((c) => !formatoValido.test(c));
  const ok = correos.length > 0 && invalidos.length === 0;
  return {
    clave: "admin_emails",
    etiqueta: "Administradores (ADMIN_EMAILS)",
    ok,
    detalle: ok
      ? ""
      : correos.length === 0
        ? "ADMIN_EMAILS está vacío: nadie podría acceder a /admin."
        : `ADMIN_EMAILS tiene ${invalidos.length} valor(es) con formato de correo inválido.`,
  };
}

function chequearZonaHoraria(env: EntornoParcial): ChequeoEntorno {
  // TIMEZONE tiene un valor por defecto seguro (src/lib/time/cot.ts), así que
  // no es obligatorio definirlo — pero si el valor EFECTIVO (env o default)
  // no es un identificador IANA real, debe fallar aquí, no en la primera
  // comparación de fechas de un participante.
  const zonaEfectiva = env.TIMEZONE ?? "America/Bogota";
  let ok = true;
  try {
    new Intl.DateTimeFormat("es-CO", { timeZone: zonaEfectiva });
  } catch {
    ok = false;
  }
  return {
    clave: "timezone",
    etiqueta: "Zona horaria (TIMEZONE)",
    ok,
    detalle: ok
      ? ""
      : "El valor de TIMEZONE (o el valor por defecto) no es un identificador de zona IANA válido, por ejemplo America/Bogota.",
  };
}

function chequearUrlApp(env: EntornoParcial): ChequeoEntorno {
  const valor = env.NEXT_PUBLIC_APP_URL;
  let ok = Boolean(valor);
  if (ok && valor) {
    try {
      new URL(valor);
    } catch {
      ok = false;
    }
  }
  return {
    clave: "url_app",
    etiqueta: "URL pública (NEXT_PUBLIC_APP_URL)",
    ok,
    detalle: ok
      ? ""
      : "NEXT_PUBLIC_APP_URL debe ser una URL completa, por ejemplo https://tu-dominio.vercel.app.",
  };
}

export function verificarEntornoCritico(
  env: EntornoParcial = process.env
): ResultadoVerificacionEntorno {
  const chequeos = [
    chequearBaseDeDatos(env),
    chequearAutenticacion(env),
    chequearAdminEmails(env),
    chequearZonaHoraria(env),
    chequearUrlApp(env),
  ];
  return { ok: chequeos.every((c) => c.ok), chequeos };
}
