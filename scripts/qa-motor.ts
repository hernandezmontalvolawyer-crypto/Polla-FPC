// QA del motor de puntuación — pruebas de las funciones puras (D.5, D.6,
// D.7) sin base de datos. Ejecutar: npm run qa:motor
import assert from "node:assert/strict";
import { calcularPuntosCampeon } from "@/lib/scoring/categoria-campeon";
import { calcularPuntosClasificados } from "@/lib/scoring/categoria-clasificados";
import { calcularPuntosFinalistas } from "@/lib/scoring/categoria-finalistas";
import { calcularPuntosGanador } from "@/lib/scoring/categoria-ganador";
import { calcularPuntosGoleador } from "@/lib/scoring/categoria-goleador";
import { calcularPuntosResultadoExacto } from "@/lib/scoring/categoria-resultado-exacto";
import { compararFilasTabla, type FilaOrdenable } from "@/lib/scoring/desempate";
import { calcularFondoPremios } from "@/lib/scoring/recalcular-fondo-premios";
import { estaAbiertaInscripcion } from "@/lib/validaciones/cupos";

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

console.log(`\nQA MOTOR: ${pruebas} pruebas superadas ✅`);
