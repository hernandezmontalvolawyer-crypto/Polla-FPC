// QA del motor de puntuación — pruebas de las funciones puras (D.5, D.6,
// D.7) sin base de datos. Ejecutar: npm run qa:motor
import assert from "node:assert/strict";
import { verificarEntornoCritico } from "@/lib/arranque/verificar-entorno";
import { calcularPuntosCampeon } from "@/lib/scoring/categoria-campeon";
import { calcularPuntosClasificados } from "@/lib/scoring/categoria-clasificados";
import { calcularPuntosFinalistas } from "@/lib/scoring/categoria-finalistas";
import { calcularPuntosGanador } from "@/lib/scoring/categoria-ganador";
import { calcularPuntosGoleador } from "@/lib/scoring/categoria-goleador";
import { calcularPuntosResultadoExacto } from "@/lib/scoring/categoria-resultado-exacto";
import { compararFilasTabla, type FilaOrdenable } from "@/lib/scoring/desempate";
import { calcularFondoPremios } from "@/lib/scoring/recalcular-fondo-premios";
import {
  calcularCierrePrediccionInicial,
  calcularHoraCierrePredicciones,
  estaAbiertaInscripcion,
  estaAbiertaPrediccionInicial,
  estaAbiertoParaPrediccion,
  FECHA_LIMITE_INSCRIPCION_UTC,
} from "@/lib/time/plazos";

let pruebas = 0;
function prueba(nombre: string, fn: () => void) {
  fn();
  pruebas += 1;
  console.log(`  ✔ ${nombre}`);
}

console.log("Categoría 5 — Resultado exacto (5 pts)");
prueba("acierto exacto → 5", () =>
  assert.equal(
    calcularPuntosResultadoExacto(
      { golesLocal: 2, golesVisitante: 1 },
      { golesLocal: 2, golesVisitante: 1 }
    ),
    5
  )
);
prueba("marcador distinto → 0", () =>
  assert.equal(
    calcularPuntosResultadoExacto(
      { golesLocal: 2, golesVisitante: 1 },
      { golesLocal: 1, golesVisitante: 1 }
    ),
    0
  )
);

console.log("Categoría 6 — Ganador/empate (3 pts)");
const base = { equipoLocalId: 10, equipoVisitanteId: 20 };
prueba("signo acertado (local) sin marcador exacto → 3", () =>
  assert.equal(
    calcularPuntosGanador({
      ...base,
      prediccion: { golesLocal: 1, golesVisitante: 0 },
      real: { golesLocal: 3, golesVisitante: 1 },
      equipoGanadorOficialId: 10,
    }),
    3
  )
);
prueba("empate predicho y empate real (sin clasificado) → 3", () =>
  assert.equal(
    calcularPuntosGanador({
      ...base,
      prediccion: { golesLocal: 1, golesVisitante: 1 },
      real: { golesLocal: 0, golesVisitante: 0 },
      equipoGanadorOficialId: null,
    }),
    3
  )
);
prueba("llave: empate real pero clasificado visitante; predijo local → 0", () =>
  assert.equal(
    calcularPuntosGanador({
      ...base,
      prediccion: { golesLocal: 2, golesVisitante: 0 },
      real: { golesLocal: 1, golesVisitante: 1 },
      equipoGanadorOficialId: 20,
    }),
    0
  )
);
prueba("llave: empate real, clasificado visitante; predijo visitante → 3", () =>
  assert.equal(
    calcularPuntosGanador({
      ...base,
      prediccion: { golesLocal: 0, golesVisitante: 1 },
      real: { golesLocal: 1, golesVisitante: 1 },
      equipoGanadorOficialId: 20,
    }),
    3
  )
);
prueba("acumulable con exacto: 2-1 exacto → 5 + 3 = 8", () => {
  const prediccion = { golesLocal: 2, golesVisitante: 1 };
  const real = { golesLocal: 2, golesVisitante: 1 };
  const total =
    calcularPuntosResultadoExacto(prediccion, real) +
    calcularPuntosGanador({
      ...base,
      prediccion,
      real,
      equipoGanadorOficialId: 10,
    });
  assert.equal(total, 8);
});

console.log("Categoría 7 — Goleador (2 pts, excluye autogoles)");
const goles = [
  { jugador_id: 7, es_autogol: false },
  { jugador_id: 8, es_autogol: true },
  { jugador_id: 7, es_autogol: false },
];
prueba("goleador acertado → 2 (una sola vez aunque anotó doblete)", () =>
  assert.equal(calcularPuntosGoleador(7, goles), 2)
);
prueba("jugador que solo hizo autogol → 0", () =>
  assert.equal(calcularPuntosGoleador(8, goles), 0)
);
prueba("sin predicción de goleador → 0", () =>
  assert.equal(calcularPuntosGoleador(null, goles), 0)
);

console.log("Categoría 1 — Campeón (25 pts)");
prueba("acierto → 25 / fallo → 0 / sin envío → 0", () => {
  assert.equal(calcularPuntosCampeon(4, 4), 25);
  assert.equal(calcularPuntosCampeon(3, 4), 0);
  assert.equal(calcularPuntosCampeon(null, 4), 0);
});

console.log("Categoría 2 — Finalistas (20 pts, par exacto sin orden)");
prueba("par exacto en orden inverso → 20", () =>
  assert.equal(
    calcularPuntosFinalistas(
      { finalista1Id: 2, finalista2Id: 1 },
      { finalista1Id: 1, finalista2Id: 2 }
    ),
    20
  )
);
prueba("solo un finalista acertado → 0 (sin puntaje parcial)", () =>
  assert.equal(
    calcularPuntosFinalistas(
      { finalista1Id: 1, finalista2Id: 9 },
      { finalista1Id: 1, finalista2Id: 2 }
    ),
    0
  )
);

console.log("Categoría 3 — Clasificados (10 pts por acierto)");
prueba("5 de 8 aciertos → 50; 8 de 8 → 80; 0 → 0", () => {
  const oficiales = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.equal(
    calcularPuntosClasificados([1, 2, 3, 4, 5, 11, 12, 13], oficiales),
    50
  );
  assert.equal(calcularPuntosClasificados(oficiales, oficiales), 80);
  assert.equal(
    calcularPuntosClasificados([11, 12, 13, 14, 15, 16, 17, 18], oficiales),
    0
  );
});

console.log("Desempate D.6 — timestamp, aciertos exactos, id");
prueba("empate en total: gana el timestamp más temprano; sin envío al final", () => {
  const filas: FilaOrdenable[] = [
    { usuarioId: 1, total: 10, timestampPrediccionInicial: new Date("2026-07-20T10:00:00Z"), puntosResultadoExacto: 0 },
    { usuarioId: 2, total: 10, timestampPrediccionInicial: new Date("2026-07-20T09:00:00Z"), puntosResultadoExacto: 0 },
    { usuarioId: 3, total: 10, timestampPrediccionInicial: null, puntosResultadoExacto: 0 },
    { usuarioId: 4, total: 12, timestampPrediccionInicial: null, puntosResultadoExacto: 0 },
  ];
  const orden = [...filas].sort(compararFilasTabla).map((f) => f.usuarioId);
  assert.deepEqual(orden, [4, 2, 1, 3]);
});
prueba("subsidiario (#9): a igual total y timestamp, más aciertos exactos primero", () => {
  const mismoInstante = new Date("2026-07-20T09:00:00Z");
  const filas: FilaOrdenable[] = [
    { usuarioId: 1, total: 20, timestampPrediccionInicial: mismoInstante, puntosResultadoExacto: 5 },
    { usuarioId: 2, total: 20, timestampPrediccionInicial: mismoInstante, puntosResultadoExacto: 15 },
    { usuarioId: 3, total: 20, timestampPrediccionInicial: null, puntosResultadoExacto: 25 },
  ];
  const orden = [...filas].sort(compararFilasTabla).map((f) => f.usuarioId);
  // El timestamp sigue mandando sobre los aciertos (3 no envió y va último).
  assert.deepEqual(orden, [2, 1, 3]);
});
prueba("dos sin predicción inicial y sin aciertos: orden determinístico por id", () => {
  const filas: FilaOrdenable[] = [
    { usuarioId: 9, total: 0, timestampPrediccionInicial: null, puntosResultadoExacto: 0 },
    { usuarioId: 5, total: 0, timestampPrediccionInicial: null, puntosResultadoExacto: 0 },
  ];
  const orden = [...filas].sort(compararFilasTabla).map((f) => f.usuarioId);
  assert.deepEqual(orden, [5, 9]);
});

console.log("Fondo de premios D.7 — 90/10 y 50/30/20");
prueba("50 pagos validados → 2.500.000 / 2.250.000 / 250.000 / 1.125.000 / 675.000 / 450.000", () => {
  const fondo = calcularFondoPremios(50);
  assert.equal(fondo.totalRecaudado, 2_500_000);
  assert.equal(fondo.montoFondoPremios, 2_250_000);
  assert.equal(fondo.montoAdministracion, 250_000);
  assert.equal(fondo.montoPrimerPuesto, 1_125_000);
  assert.equal(fondo.montoSegundoPuesto, 675_000);
  assert.equal(fondo.montoTercerPuesto, 450_000);
});

console.log("Inscripción D.3 — fecha límite (23 jul 2026 23:59 COT)");
prueba("abierta antes del límite; cerrada después", () => {
  assert.equal(estaAbiertaInscripcion(new Date("2026-07-23T12:00:00-05:00")), true);
  assert.equal(estaAbiertaInscripcion(new Date("2026-07-23T23:59:00-05:00")), true);
  assert.equal(estaAbiertaInscripcion(new Date("2026-07-24T00:00:00-05:00")), false);
});

console.log(
  "Plazos D.1/D.2/D.3 — fronteras al segundo (Eslabón 2: un único módulo, " +
    "src/lib/time/plazos.ts, deriva las tres fechas críticas)"
);

prueba("D.3 — 1s antes del cierre de inscripciones: abierta", () =>
  assert.equal(
    estaAbiertaInscripcion(
      new Date(FECHA_LIMITE_INSCRIPCION_UTC.getTime() - 1000)
    ),
    true
  )
);
prueba("D.3 — 1s después del cierre de inscripciones: cerrada", () =>
  assert.equal(
    estaAbiertaInscripcion(
      new Date(FECHA_LIMITE_INSCRIPCION_UTC.getTime() + 1000)
    ),
    false
  )
);

const fechaPartidoFrontera = new Date("2026-08-01T20:00:00.000Z");
const cierrePartidoFrontera = calcularHoraCierrePredicciones(fechaPartidoFrontera);
prueba("D.2 — 1s antes del cierre por partido: abierto", () =>
  assert.equal(
    estaAbiertoParaPrediccion(
      cierrePartidoFrontera,
      new Date(cierrePartidoFrontera.getTime() - 1000)
    ),
    true
  )
);
prueba("D.2 — 1s después del cierre por partido: cerrado", () =>
  assert.equal(
    estaAbiertoParaPrediccion(
      cierrePartidoFrontera,
      new Date(cierrePartidoFrontera.getTime() + 1000)
    ),
    false
  )
);

prueba("D.1 — sin colisión: cierre natural (Fecha 1 − 24h), frontera al segundo", () => {
  // Fecha 1 muy posterior al cierre de inscripciones: el cierre natural
  // (Fecha 1 − 24h) cae después del cierre de inscripciones, así que rige
  // sin corrección.
  const inicioFecha1 = new Date(
    FECHA_LIMITE_INSCRIPCION_UTC.getTime() + 30 * 60 * 60 * 1000 // +30h
  );
  const cierre = calcularCierrePrediccionInicial(inicioFecha1);
  assert.notEqual(cierre, null);
  assert.equal(cierre!.getTime(), inicioFecha1.getTime() - 24 * 60 * 60 * 1000);
  assert.ok(cierre!.getTime() > FECHA_LIMITE_INSCRIPCION_UTC.getTime());

  assert.equal(
    estaAbiertaPrediccionInicial(cierre!, new Date(cierre!.getTime() - 1000)),
    true
  );
  assert.equal(
    estaAbiertaPrediccionInicial(cierre!, new Date(cierre!.getTime() + 1000)),
    false
  );
});

prueba(
  "D.1 — con colisión: cierre corregido al cierre de inscripciones, frontera al segundo",
  () => {
    // Fecha 1 apenas unas horas después del cierre de inscripciones: el
    // cierre natural (Fecha 1 − 24h) caería ANTES del cierre de
    // inscripciones. La corrección del Eslabón 2 lo eleva al cierre de
    // inscripciones.
    const inicioFecha1 = new Date(
      FECHA_LIMITE_INSCRIPCION_UTC.getTime() + 3 * 60 * 60 * 1000 // +3h
    );
    const cierre = calcularCierrePrediccionInicial(inicioFecha1);
    assert.notEqual(cierre, null);
    assert.equal(cierre!.getTime(), FECHA_LIMITE_INSCRIPCION_UTC.getTime());

    assert.equal(
      estaAbiertaPrediccionInicial(cierre!, new Date(cierre!.getTime() - 1000)),
      true
    );
    assert.equal(
      estaAbiertaPrediccionInicial(cierre!, new Date(cierre!.getTime() + 1000)),
      false
    );
  }
);

prueba(
  "D.1 — sin Fecha 1 en el calendario: cierre null, formulario permanece cerrado",
  () => assert.equal(calcularCierrePrediccionInicial(null), null)
);

prueba(
  "Invariante (criterio de aceptación): para cualquier Fecha 1, el cierre de " +
    "predicción inicial nunca es anterior al cierre de inscripciones",
  () => {
    const casosFecha1 = [
      new Date(0), // pasado remoto — peor caso posible
      new Date("2020-01-01T00:00:00.000Z"),
      FECHA_LIMITE_INSCRIPCION_UTC, // Fecha 1 coincide exactamente con el cierre
      new Date(FECHA_LIMITE_INSCRIPCION_UTC.getTime() + 1000), // 1s después
      new Date(FECHA_LIMITE_INSCRIPCION_UTC.getTime() + 24 * 60 * 60 * 1000),
      new Date("2030-01-01T00:00:00.000Z"), // futuro lejano
    ];
    for (const inicioFecha1 of casosFecha1) {
      const cierre = calcularCierrePrediccionInicial(inicioFecha1);
      assert.notEqual(cierre, null);
      assert.ok(
        cierre!.getTime() >= FECHA_LIMITE_INSCRIPCION_UTC.getTime(),
        `Fecha 1 = ${inicioFecha1.toISOString()} produjo un cierre ` +
          `(${cierre!.toISOString()}) anterior al cierre de inscripciones.`
      );
    }
  }
);

prueba(
  "Inscripción de último minuto + predicción inicial inmediata: siempre permitida",
  () => {
    // Un participante se inscribe 1 segundo antes de que cierren las
    // inscripciones...
    const instanteInscripcionTardia = new Date(
      FECHA_LIMITE_INSCRIPCION_UTC.getTime() - 1000
    );
    assert.equal(estaAbiertaInscripcion(instanteInscripcionTardia), true);

    // ...con el peor caso posible: una Fecha 1 hipotética que ya pasó, cuyo
    // cierre natural (Fecha 1 − 24h) ya habría cerrado hace mucho.
    const fecha1YaPasada = new Date("2026-06-01T00:00:00.000Z");
    const cierrePrediccionInicial = calcularCierrePrediccionInicial(fecha1YaPasada);
    assert.notEqual(cierrePrediccionInicial, null);

    // La predicción inicial, enviada en el mismo instante que la
    // inscripción, debe seguir abierta: la corrección del Eslabón 2 la
    // mantiene abierta hasta el cierre de inscripciones.
    assert.equal(
      estaAbiertaPrediccionInicial(
        cierrePrediccionInicial!,
        instanteInscripcionTardia
      ),
      true
    );
  }
);

console.log(
  "Arranque — variables de entorno críticas (Eslabón 4, tarea 2: función pura, sin tocar process.env real)"
);
const ENTORNO_VALIDO: Record<string, string | undefined> = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/polla_qa",
  NEXT_PUBLIC_SUPABASE_URL: "https://ejemplo.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "clave-anon",
  ADMIN_EMAILS: "admin1@correo.com,admin2@correo.com",
  TIMEZONE: "America/Bogota",
  NEXT_PUBLIC_APP_URL: "https://polla.vercel.app",
};

prueba("entorno completo y coherente → ok", () =>
  assert.equal(verificarEntornoCritico(ENTORNO_VALIDO).ok, true)
);
prueba("DATABASE_URL ausente → falla solo ese chequeo", () => {
  const r = verificarEntornoCritico({ ...ENTORNO_VALIDO, DATABASE_URL: undefined });
  assert.equal(r.ok, false);
  assert.equal(r.chequeos.find((c) => c.clave === "database_url")?.ok, false);
});
prueba("DATABASE_URL con formato no-Postgres → falla", () =>
  assert.equal(
    verificarEntornoCritico({ ...ENTORNO_VALIDO, DATABASE_URL: "mysql://x" }).ok,
    false
  )
);
prueba("Supabase parcial (solo URL, sin anon key) → falla", () =>
  assert.equal(
    verificarEntornoCritico({
      ...ENTORNO_VALIDO,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
    }).ok,
    false
  )
);
prueba("ni Supabase ni modo local configurados → falla (nadie podría autenticarse)", () =>
  assert.equal(
    verificarEntornoCritico({
      ...ENTORNO_VALIDO,
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
    }).ok,
    false
  )
);
prueba("modo local con AUTH_MODO_LOCAL_SECRETO corto → falla", () =>
  assert.equal(
    verificarEntornoCritico({
      DATABASE_URL: ENTORNO_VALIDO.DATABASE_URL,
      ADMIN_EMAILS: ENTORNO_VALIDO.ADMIN_EMAILS,
      TIMEZONE: ENTORNO_VALIDO.TIMEZONE,
      NEXT_PUBLIC_APP_URL: ENTORNO_VALIDO.NEXT_PUBLIC_APP_URL,
      AUTH_MODO_LOCAL: "1",
      AUTH_MODO_LOCAL_SECRETO: "corto",
    }).ok,
    false
  )
);
prueba("modo local con secreto de 32+ caracteres → ok sin Supabase", () =>
  assert.equal(
    verificarEntornoCritico({
      DATABASE_URL: ENTORNO_VALIDO.DATABASE_URL,
      ADMIN_EMAILS: ENTORNO_VALIDO.ADMIN_EMAILS,
      TIMEZONE: ENTORNO_VALIDO.TIMEZONE,
      NEXT_PUBLIC_APP_URL: ENTORNO_VALIDO.NEXT_PUBLIC_APP_URL,
      AUTH_MODO_LOCAL: "1",
      AUTH_MODO_LOCAL_SECRETO: "a".repeat(32),
    }).ok,
    true
  )
);
prueba("ADMIN_EMAILS vacío → falla (nadie podría entrar a /admin)", () =>
  assert.equal(
    verificarEntornoCritico({ ...ENTORNO_VALIDO, ADMIN_EMAILS: "" }).ok,
    false
  )
);
prueba("ADMIN_EMAILS con un valor sin formato de correo → falla", () =>
  assert.equal(
    verificarEntornoCritico({
      ...ENTORNO_VALIDO,
      ADMIN_EMAILS: "admin1@correo.com,no-es-un-correo",
    }).ok,
    false
  )
);
prueba("TIMEZONE con identificador IANA inválido → falla", () =>
  assert.equal(
    verificarEntornoCritico({ ...ENTORNO_VALIDO, TIMEZONE: "No/Existe" }).ok,
    false
  )
);
prueba("TIMEZONE ausente → ok (usa el valor por defecto de @/lib/time/cot)", () =>
  assert.equal(
    verificarEntornoCritico({ ...ENTORNO_VALIDO, TIMEZONE: undefined }).ok,
    true
  )
);
prueba("NEXT_PUBLIC_APP_URL ausente → falla", () =>
  assert.equal(
    verificarEntornoCritico({ ...ENTORNO_VALIDO, NEXT_PUBLIC_APP_URL: undefined }).ok,
    false
  )
);
prueba("NEXT_PUBLIC_APP_URL con formato no-URL → falla", () =>
  assert.equal(
    verificarEntornoCritico({ ...ENTORNO_VALIDO, NEXT_PUBLIC_APP_URL: "no-es-una-url" }).ok,
    false
  )
);
prueba("ningún mensaje de chequeo incluye el valor real de una variable", () => {
  const r = verificarEntornoCritico({
    ...ENTORNO_VALIDO,
    DATABASE_URL: "mysql://usuario-secreto:clave-secreta@host/db",
  });
  const detalles = r.chequeos.map((c) => c.detalle).join(" ");
  assert.equal(detalles.includes("usuario-secreto"), false);
  assert.equal(detalles.includes("clave-secreta"), false);
});

console.log(`\nQA MOTOR: ${pruebas} pruebas superadas ✅`);
