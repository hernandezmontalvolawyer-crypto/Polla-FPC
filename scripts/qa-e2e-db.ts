// QA end-to-end del motor contra una base de datos PostgreSQL real (local).
// Prueba: migraciones aplicadas, recálculo de un partido (categorías 5-7),
// idempotencia, edición de resultado, hitos de largo plazo (categorías 1-3),
// tabla de posiciones con caso de desempate, fondo de premios, cupo máximo y
// carga básica con 50 participantes activos.
//
// Ejecutar: $env:QA_E2E_CONFIRMAR_BORRADO_LOCAL="CONFIRMO_BORRADO_QA_LOCAL"; npm run qa:e2e
// Requiere DATABASE_URL/DIRECT_URL apuntando a una BD local cuyo nombre
// contenga "qa" o "test". Este script borra todas sus tablas: nunca acepta
// una URL remota ni se ejecuta sin confirmación explícita.
import assert from "node:assert/strict";
import type { Equipo, Jugador } from "@prisma/client";
import { registrarUsuario } from "@/actions/participante/registrar-usuario";
import { prisma } from "@/lib/db/prisma";
import { recalcularPuntajesPartido } from "@/lib/scoring/calcular-puntajes-partido";
import { recalcularFondoPremios } from "@/lib/scoring/recalcular-fondo-premios";
import { recalcularPuntajesLargoPlazo } from "@/lib/scoring/recalcular-puntajes-largo-plazo";
import { obtenerTablaPosiciones } from "@/lib/scoring/tabla-general";

function log(mensaje: string) {
  console.log(`  ✔ ${mensaje}`);
}

function verificarEntornoDestructivo(): void {
  if (process.env.QA_E2E_CONFIRMAR_BORRADO_LOCAL !== "CONFIRMO_BORRADO_QA_LOCAL") {
    throw new Error(
      'QA E2E bloqueado: define QA_E2E_CONFIRMAR_BORRADO_LOCAL="CONFIRMO_BORRADO_QA_LOCAL". '
        + "La prueba elimina todos los datos de su base de datos."
    );
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("QA E2E bloqueado: DATABASE_URL no está definida.");
  }

  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error("QA E2E bloqueado: DATABASE_URL no es una URL válida.");
  }

  const hostLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  const baseDeQa = /(?:qa|test)/i.test(url.pathname);
  if (!hostLocal || !baseDeQa) {
    throw new Error(
      "QA E2E bloqueado: solo se permite una base local cuyo nombre contenga 'qa' o 'test'."
    );
  }
}

async function limpiar() {
  // Orden inverso a las FK.
  await prisma.puntaje.deleteMany();
  await prisma.resultadoGoleador.deleteMany();
  await prisma.resultadoOficial.deleteMany();
  await prisma.prediccionClasificado.deleteMany();
  await prisma.prediccionInicial.deleteMany();
  await prisma.prediccionPartido.deleteMany();
  await prisma.bitacoraAuditoria.deleteMany();
  await prisma.pago.deleteMany();
  await prisma.fondoPremios.deleteMany();
  await prisma.clasificadoOficial.deleteMany();
  await prisma.resultadoTorneo.deleteMany();
  await prisma.partido.deleteMany();
  await prisma.jugador.deleteMany();
  await prisma.equipo.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.rol.deleteMany();
}

async function main() {
  verificarEntornoDestructivo();
  console.log("Preparando datos semilla…");
  await limpiar();

  const rolParticipante = await prisma.rol.create({
    data: { nombre: "participante" },
  });

  // 20 equipos con 2 jugadores cada uno.
  const equipos: (Equipo & { jugadores: Jugador[] })[] = [];
  for (let i = 1; i <= 20; i++) {
    equipos.push(
      await prisma.equipo.create({
        data: {
          nombre: `Equipo ${String(i).padStart(2, "0")}`,
          jugadores: {
            create: [{ nombre: `Jugador ${i}A` }, { nombre: `Jugador ${i}B` }],
          },
        },
        include: { jugadores: true },
      })
    );
  }
  const [e1, e2] = equipos;
  const j1A = e1.jugadores[0]; // goleador de E1
  const j2A = e2.jugadores[0]; // jugador E2 (autogol)
  const j2B = e2.jugadores[1]; // goleador de E2

  // Partido de Fase I / Jornada 1 ya cerrado (inició hace 2 h).
  const ahora = Date.now();
  const partido = await prisma.partido.create({
    data: {
      fase: "fase_1",
      jornada: 1,
      equipo_local_id: e1.id,
      equipo_visitante_id: e2.id,
      fecha_hora_partido: new Date(ahora - 2 * 3600_000),
      hora_cierre_predicciones: new Date(ahora - 3 * 3600_000),
    },
  });

  // 5 participantes activos con timestamps de predicción inicial escalonados.
  const t0 = new Date("2026-07-20T14:00:00Z").getTime();
  async function crearParticipante(nombre: string, minutosTs: number | null) {
    const usuario = await prisma.usuario.create({
      data: {
        nombre_completo: nombre,
        correo: `${nombre.toLowerCase()}@qa.local`,
        rol_id: rolParticipante.id,
        estado_pago: "validado",
        activo: true,
      },
    });
    if (minutosTs !== null) {
      await prisma.prediccionInicial.create({
        data: {
          usuario_id: usuario.id,
          estado: "enviada",
          timestamp_envio: new Date(t0 + minutosTs * 60_000),
          campeon_equipo_id: nombre === "Ana" ? e1.id : equipos[2].id,
          finalista_1_equipo_id: nombre === "Ana" ? e1.id : equipos[2].id,
          finalista_2_equipo_id: nombre === "Ana" ? e2.id : equipos[3].id,
          clasificados: {
            create: (nombre === "Ana"
              ? equipos.slice(0, 8) // E1..E8
              : equipos.slice(8, 16) // E9..E16
            ).map((e) => ({ equipo_id: e.id })),
          },
        },
      });
    }
    return usuario;
  }

  const beto = await crearParticipante("Beto", 0); // ts más temprano
  const ana = await crearParticipante("Ana", 1);
  const dora = await crearParticipante("Dora", 2);
  await crearParticipante("Elena", 3); // sin predicción de partido
  const carla = await crearParticipante("Carla", null); // sin predicción inicial

  async function predecir(
    usuarioId: number,
    golesL: number,
    golesV: number,
    goleadorId: number | null
  ) {
    await prisma.prediccionPartido.create({
      data: {
        usuario_id: usuarioId,
        partido_id: partido.id,
        goles_local_predicho: golesL,
        goles_visitante_predicho: golesV,
        jugador_goleador_predicho_id: goleadorId,
        timestamp_envio: new Date(ahora - 4 * 3600_000),
        estado: "enviada",
      },
    });
  }
  await predecir(ana.id, 2, 1, j1A.id); // exacto + ganador + goleador
  await predecir(beto.id, 1, 0, null); // solo ganador
  await predecir(dora.id, 1, 0, null); // solo ganador (empata con Beto)
  await predecir(carla.id, 1, 1, j2B.id); // nada con 2-1
  // Elena no envía predicción de partido.

  console.log("\n1. Resultado oficial 2-1 y recálculo (categorías 5-7)");
  const resultado = await prisma.resultadoOficial.create({
    data: {
      partido_id: partido.id,
      goles_local_real: 2,
      goles_visitante_real: 1,
      equipo_ganador_id: e1.id,
      ingresado_por_usuario_id: ana.id, // FK a usuario; el rol se valida en la action
      goleadores: {
        create: [
          { jugador_id: j1A.id, es_autogol: false }, // gol E1
          { jugador_id: j2A.id, es_autogol: true }, // autogol → gol E1
          { jugador_id: j2B.id, es_autogol: false }, // gol E2
        ],
      },
    },
  });
  await recalcularPuntajesPartido(partido.id);

  async function totalDe(usuarioId: number) {
    const agregado = await prisma.puntaje.aggregate({
      where: { usuario_id: usuarioId },
      _sum: { puntos_obtenidos: true },
    });
    return agregado._sum.puntos_obtenidos ?? 0;
  }

  assert.equal(await totalDe(ana.id), 10, "Ana: 5+3+2");
  assert.equal(await totalDe(beto.id), 3, "Beto: solo ganador");
  assert.equal(await totalDe(dora.id), 3, "Dora: solo ganador");
  assert.equal(await totalDe(carla.id), 2, "Carla: solo goleador (j2B anotó)");
  log("puntajes 2-1 verificados a mano: Ana 10, Beto 3, Dora 3, Carla 2");

  console.log("\n2. Idempotencia: recalcular dos veces no altera nada");
  const filasAntes = await prisma.puntaje.count();
  await recalcularPuntajesPartido(partido.id);
  assert.equal(await prisma.puntaje.count(), filasAntes);
  assert.equal(await totalDe(ana.id), 10);
  log(`recalculado por segunda vez: ${filasAntes} filas de puntaje, totales idénticos`);

  console.log("\n3. Edición del resultado (2-1 → 1-1) y recálculo");
  await prisma.resultadoOficial.update({
    where: { id: resultado.id },
    data: { goles_local_real: 1, goles_visitante_real: 1, equipo_ganador_id: null },
  });
  await prisma.resultadoGoleador.deleteMany({
    where: { resultado_oficial_id: resultado.id },
  });
  await prisma.resultadoGoleador.createMany({
    data: [
      { resultado_oficial_id: resultado.id, jugador_id: j1A.id, es_autogol: false },
      { resultado_oficial_id: resultado.id, jugador_id: j2B.id, es_autogol: false },
    ],
  });
  await recalcularPuntajesPartido(partido.id);
  assert.equal(await totalDe(ana.id), 2, "Ana: solo goleador j1A");
  assert.equal(await totalDe(carla.id), 10, "Carla: exacto 5 + empate 3 + goleador j2B 2");
  assert.equal(await totalDe(beto.id), 0);
  log("tras edición: Carla 10, Ana 2, Beto/Dora 0 — sin residuos del cálculo anterior");

  console.log("\n4. Desempate D.6 en tabla (empate Beto/Dora en 0 y ts distintos)");
  let tabla = await obtenerTablaPosiciones();
  assert.deepEqual(
    tabla.map((f) => f.nombre),
    ["Carla", "Ana", "Beto", "Dora", "Elena"],
    "Carla 10; Ana 2; empatados en 0: Beto (ts 14:00) antes que Dora (14:02) y Elena (14:03); Carla arriba por puntos aunque no envió inicial"
  );
  log("orden verificado: Carla, Ana, Beto, Dora, Elena (empates por timestamp)");

  console.log("\n5. Hitos de largo plazo (categorías 1-3)");
  await prisma.clasificadoOficial.createMany({
    // E1..E5 (5 aciertos de Ana) + E9..E11 (3 aciertos del resto).
    data: [...equipos.slice(0, 5), ...equipos.slice(8, 11)].map((e) => ({
      equipo_id: e.id,
    })),
  });
  await prisma.resultadoTorneo.create({
    data: {
      id: 1,
      campeon_equipo_id: e1.id,
      finalista_1_equipo_id: e2.id,
      finalista_2_equipo_id: e1.id,
    },
  });
  await recalcularPuntajesLargoPlazo();
  // Ana: 2 (partido) + clasificados 5×10 + campeón 25 + finalistas 20 = 97.
  assert.equal(await totalDe(ana.id), 97, "Ana suma 95 de largo plazo");
  // Beto: 0 + clasificados 3×10 = 30 (campeón E3 y finalistas E3/E4 fallan).
  assert.equal(await totalDe(beto.id), 30);
  await recalcularPuntajesLargoPlazo(); // idempotencia también aquí
  assert.equal(await totalDe(ana.id), 97);
  log("categorías 1-3 correctas e idempotentes: Ana 97, Beto 30");

  console.log("\n6. Cupo máximo (D.3) y carga básica con 50 activos");
  // Completar hasta 50 participantes activos con pago validado.
  const existentes = await prisma.usuario.count({
    where: { rol_id: rolParticipante.id },
  });
  for (let i = existentes + 1; i <= 50; i++) {
    await prisma.usuario.create({
      data: {
        nombre_completo: `Participante ${String(i).padStart(2, "0")}`,
        correo: `p${i}@qa.local`,
        rol_id: rolParticipante.id,
        estado_pago: "validado",
        activo: true,
      },
    });
  }
  await prisma.pago.createMany({
    data: (
      await prisma.usuario.findMany({ where: { rol_id: rolParticipante.id } })
    ).map((u) => ({ usuario_id: u.id, estado: "validado" as const })),
  });

  // El registro 51 debe rechazarse (HU-P01) — se invoca la Server Action real.
  // acepta_terminos="on" es obligatorio desde el Eslabón 2 (aceptación del
  // reglamento); sin este campo, la Server Action rechaza antes de llegar a
  // comprobar el cupo, y esta prueba estaría verificando el mensaje
  // equivocado.
  const formulario = new FormData();
  formulario.set("nombre", "Persona Cincuenta Y Uno");
  formulario.set("correo", "p51@qa.local");
  formulario.set("acepta_terminos", "on");
  const rechazo = await registrarUsuario({}, formulario);
  assert.match(rechazo.error ?? "", /cupo/i);
  log(`registro 51 rechazado por la Server Action: "${rechazo.error}"`);

  // Correo duplicado también se rechaza.
  const formularioDup = new FormData();
  formularioDup.set("nombre", "Ana Duplicada");
  formularioDup.set("correo", "ana@qa.local");
  formularioDup.set("acepta_terminos", "on");
  const rechazoDup = await registrarUsuario({}, formularioDup);
  assert.match(rechazoDup.error ?? "", /Ya existe/i);
  log("registro con correo duplicado rechazado (un cupo por registro, D.3)");

  const inicio = Date.now();
  tabla = await obtenerTablaPosiciones();
  const duracionMs = Date.now() - inicio;
  assert.equal(tabla.length, 50);
  assert.ok(duracionMs < 5000, `tabla con 50 activos tardó ${duracionMs} ms`);
  log(`tabla de posiciones con 50 participantes activos en ${duracionMs} ms`);

  console.log("\n7. Fondo de premios con 50 pagos validados (D.7)");
  const fondo = await recalcularFondoPremios();
  assert.equal(fondo.totalRecaudado, 2_500_000);
  assert.equal(fondo.montoFondoPremios, 2_250_000);
  assert.equal(fondo.montoAdministracion, 250_000);
  assert.equal(fondo.montoPrimerPuesto, 1_125_000);
  assert.equal(fondo.montoSegundoPuesto, 675_000);
  assert.equal(fondo.montoTercerPuesto, 450_000);
  const instantanea = await prisma.fondoPremios.findFirst({
    orderBy: { fecha_calculo: "desc" },
  });
  assert.equal(Number(instantanea?.total_recaudado), 2_500_000);
  log("fondo 2.500.000 → premios 2.250.000 (1.125.000 / 675.000 / 450.000); instantánea persistida");

  console.log("\nQA E2E (BD local): todas las verificaciones superadas ✅");
}

main()
  .catch((error) => {
    console.error("\n❌ QA E2E FALLÓ:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
