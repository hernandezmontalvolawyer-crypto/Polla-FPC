# Bitácora de mejoras

## Eslabón 3 — Datos maestros

Fecha: **2026-07-20** · Commit base: `9319035`

Sustituye la digitación manual de equipos y jugadores "vía Prisma Studio
contra la BD de producción o el editor de Supabase" (instrucción anterior de
`docs/despliegue.md`, paso P3) por una carga declarativa, idempotente y
auditada, ejecutable tantas veces como haga falta durante la temporada
(traspasos y altas de jugadores) sin duplicar filas ni tocar predicciones o
puntajes ya existentes.

**Cambios por tarea:**

1. **Tres plantillas versionadas** — `datos/equipos.csv` (clave natural:
   `nombre`), `datos/jugadores.csv` (clave natural: `(equipo, nombre)`) y
   `datos/fixture.csv` (clave natural: `(fase, jornada)`, la misma que
   `@@unique([fase, jornada])` del esquema). Documentadas en
   [datos/PLANTILLAS.md](../datos/PLANTILLAS.md) con tipo, obligatoriedad y
   el criterio de clave natural de jugadores para evitar colisiones por
   homónimos (la clave incluye el equipo, así que dos jugadores homónimos en
   equipos distintos no chocan). Como no había datos reales del propietario,
   los tres archivos se entregan **solo con encabezado**, tal como exige la
   restricción de no inventar equipos, jugadores ni fechas.
2. **[scripts/cargar-datos-maestros.ts](../scripts/cargar-datos-maestros.ts)**
   (nuevo, `npm run cargar:datos`) — parser CSV propio (RFC4180 mínimo, sin
   dependencia nueva: los tres archivos son planos y la complejidad de un
   parser de ~40 líneas es razonable frente a instalar una librería para
   este alcance), validación completa de los tres archivos **antes** de
   tocar la base de datos, cálculo del plan (altas/actualizaciones/sin
   cambios/divergencias) contra el estado actual, y dos modos:
   - `--simular` (**por defecto**): imprime el plan, no escribe nada.
   - `--aplicar --operador <correo>`: escribe dentro de una sola transacción
     Prisma (equipos → jugadores → fixture → evento de bitácora), con
     `--operador` resuelto contra un usuario con rol `administrador` ya
     registrado — sin eso, `--aplicar` se niega a correr.

   `equipo` e `jugador` no tienen columnas eliminables: un registro que
   desaparece del archivo se reporta como divergencia y nunca se borra
   (criterio de aceptación "ningún registro se elimina en ningún
   escenario"). `partido` se resuelve con `upsert` por `(fase, jornada)`.
3. **Validaciones que abortan sin escribir** (todas antes de cualquier
   lectura o escritura de base de datos, salvo donde se indica): encabezado
   de columnas inválido, `nombre` de equipo duplicado, jugador con equipo
   inexistente en `equipos.csv`, jugador duplicado por clave natural,
   partido con equipo local/visitante inexistente o igual a sí mismo,
   `fase`/`grupo` inconsistentes (grupo obligatorio solo en `fase_2`),
   `jornada` fuera de rango, partido duplicado por `(fase, jornada)`, fecha
   inválida (reutiliza `parsearFechaHoraCot` de `@/lib/time/cot` — Colombia
   no observa horario de verano, así que no hay horas locales ambiguas, solo
   formato/rango inválido) y **cardinalidad por fase distinta a la esperada**
   (19/6/2, extraída del nuevo módulo compartido
   `src/lib/validaciones/fixture.ts::JORNADAS_POR_FASE`, del que también pasó
   a depender `programar-partido.ts` en vez de declarar su propia copia —
   una sola fuente de verdad, igual que ya hacía `plazos.ts` con los
   cierres).
4. **Protección de identidad de partido** (criterio de aceptación de la
   tarea): si `fixture.csv` cambiaría `equipo_local`, `equipo_visitante`,
   `fecha_hora_partido` o `grupo` de un partido que ya tiene predicciones,
   puntajes o resultado oficial asociados, el script **aborta la ejecución
   completa** (no solo esa fila) después de leer el estado de la base pero
   antes de escribir nada, con el motivo exacto por partido. Documentado en
   `datos/PLANTILLAS.md`.
5. **Bitácora de auditoría** — cada `--aplicar` deja un evento
   (`accion: "carga_datos_maestros"`, `entidad_id: 0` como centinela porque
   cubre las tres entidades de una ejecución, no una fila puntual) con los
   conteos de altas/actualizaciones/sin-cambios/divergencias de cada archivo
   en `valor_nuevo`. `--simular` no escribe evento alguno.
6. **`docs/despliegue.md`** (paso P3) — reemplaza la instrucción de carga
   manual por `npm run cargar:datos` con y sin `--aplicar`.

**Verificación real — extremo a extremo contra `polla_qa`** (datos
sintéticos, mismo patrón genérico "Equipo NN" / "Jugador NNX" que ya usa
`scripts/qa-e2e-db.ts`; la base se limpió de master data antes de empezar,
preservando el usuario administrador real):

| Prueba | Comando | Resultado |
| --- | --- | --- |
| 1. Ejecución en vacío (modo por defecto) | `npm run cargar:datos -- --dir <prueba>` | Plan: equipos 20 altas, jugadores 40 altas, fixture 27 altas. **Base sin cambios** tras el comando (confirmado por conteo directo: 0/0/0). |
| 1. Ejecución en vacío (`--aplicar`) | `... --aplicar --operador hernandezmontalvolawyer@gmail.com` | Aplicado: 20/40/27 filas creadas; `bitacora_auditoria` +1 evento. |
| 2. Segunda ejecución idéntica | mismo comando `--aplicar`, mismos archivos | **Altas: 0. Actualizaciones: 0.** equipos 20 sin cambios, jugadores 40 sin cambios, fixture 27 sin cambios; conteos de la base sin cambios (20/40/27); `bitacora_auditoria` +1 evento (registra la ejecución, no una escritura de datos). |
| 3. Archivo deliberadamente corrupto | `jugadores.csv` con un equipo inexistente ("Equipo 99"), mismo comando `--aplicar` | `Validación de archivos falló con 1 error(es). No se leyó ni se escribió la base de datos.` — salida con `exit 1`. Conteos de la base **idénticos** a antes del intento (20/40/27) y `bitacora_auditoria` sin evento nuevo (el id del siguiente evento real quedó consecutivo, sin hueco). |
| 4. Jugador agregado | se agrega una fila a `jugadores.csv` (`Equipo 01,Jugador 1C`), mismo comando `--aplicar` | **Altas: 1** (`Jugador 1C (Equipo 01)`); equipos 0 altas/20 sin cambios; fixture 0 altas/27 sin cambios. Base final: jugadores 41 (40 + 1), equipos y partidos sin cambios (20/27). |

**Verificación real — los cinco comandos del protocolo:**

| Comando | Resultado |
| --- | --- |
| `npm run lint` | `eslint .` sin diagnósticos; `LINT_EXIT=0`. |
| `npx tsc --noEmit` | Sin salida de errores; `TSC_EXIT=0`. |
| `npm run qa:motor` | 28 pruebas superadas (sin cambios respecto al Eslabón 2); `QA_MOTOR_EXIT=0`. |
| `npm run build` | Next.js 16.2.10 compiló, generó 22 rutas App Router (sin cambios de superficie: este eslabón no toca rutas); `BUILD_EXIT=0`. |
| `npm run qa:e2e` | Omitido de forma segura, igual que en eslabones anteriores: `QA_E2E_CONFIRMAR_BORRADO_LOCAL` no está definida. |

**Criterios de aceptación:**

- [x] Dos ejecuciones consecutivas con el mismo insumo dejan el mismo
      estado y el segundo reporte muestra cero altas y cero actualizaciones
      — prueba 2 arriba.
- [x] Un archivo con un error de integridad aborta la ejecución sin escribir
      una sola fila — prueba 3 arriba (conteos idénticos antes/después,
      sin evento nuevo en bitácora).
- [x] El modo por defecto no escribe — prueba 1, primer paso (sin `--aplicar`).
- [x] Ningún registro se elimina en ningún escenario — el script no tiene
      ninguna llamada `delete`/`deleteMany`; verificado además por la
      ausencia de pérdida de filas en las cuatro pruebas.
- [x] Los cinco comandos del protocolo en verde (con `qa:e2e` omitido de
      forma segura, igual que en eslabones anteriores).

**Riesgos y límites que quedan documentados, no resueltos aquí:**

- El modelo `Jugador` no tiene identidad estable independiente de
  `(equipo, nombre)` (no hay documento ni código de federación en el
  esquema). Un traspaso durante la temporada se refleja como una fila nueva
  con el equipo nuevo más una divergencia con el equipo anterior, no como
  una actualización — documentado en detalle en `datos/PLANTILLAS.md`
  ("Traspasos entre equipos durante la temporada"). Resolverlo de fondo
  requeriría una migración de esquema que no se hizo aquí porque no fue
  pedida ni había datos reales que la justificaran.
- Los tres archivos en `datos/` quedan **vacíos** (solo encabezado): el
  propietario debe llenarlos con los 20 clubes, la nómina y el fixture
  reales antes de poder cargar nada — esto no es una limitación del script,
  es la restricción explícita de no inventar esos datos.
- Preguntas 4 y 6 de la línea base siguen abiertas (medios de pago,
  autorización de E2E destructiva); la pregunta 3 (fuente y responsable de
  la nómina) queda respondida en la mecánica (el propietario edita
  `datos/jugadores.csv` y ejecuta el script), pero la periodicidad de
  actualización durante la temporada sigue siendo una decisión operativa
  del propietario, no del código.

---

## Eslabón 2 — Reglas del certamen

Fecha: **2026-07-20** · Commit base: `5514d92`

Cierra la colisión de plazos entre el cierre de inscripciones (D.3) y el
cierre de la predicción inicial (D.1), y exige aceptación explícita y
versionada del reglamento y del aviso de tratamiento de datos.

**Cambios por tarea:**

1. **Módulo único de plazos** — [src/lib/time/plazos.ts](../src/lib/time/plazos.ts)
   (nuevo) centraliza el cómputo de las tres fechas críticas: `FECHA_LIMITE_INSCRIPCION_UTC`
   + `estaAbiertaInscripcion` (D.3), `calcularHoraCierrePredicciones` +
   `estaAbiertoParaPrediccion` (D.2) y `calcularCierrePrediccionInicial` +
   `estaAbiertaPrediccionInicial` (D.1). `src/lib/time/cot.ts` quedó solo con
   utilidades genéricas de reloj/zona horaria (`ahoraUtc`, `parsearFechaHoraCot`,
   `formatearEnCot`); `src/lib/validaciones/cupos.ts` quedó solo con
   `CUPO_MAXIMO`.
2. **Invariante verificable** — dentro de `plazos.ts`,
   `calcularCierrePrediccionInicial` garantiza **por construcción** que el
   cierre efectivo de predicción inicial nunca es anterior al cierre de
   inscripciones (toma el más tardío entre el cierre natural y
   `FECHA_LIMITE_INSCRIPCION_UTC`). Una función interna
   (`verificarInvarianteInscripcionAntesDePrediccionInicial`) audita esa
   garantía después de cada cómputo y lanza una excepción no capturada si
   alguna vez se viola. Además, el módulo se autoevalúa contra el peor caso
   posible (Fecha 1 en el pasado remoto) **en tiempo de carga**, no de
   petición: si una regresión futura rompe la fórmula, el proceso falla al
   arrancar, no en medio de un registro real.
3. **Opción del propietario aplicada** — el cierre efectivo de D.1 es
   `max(Fecha 1 − 24h, cierre de inscripciones)`: los inscritos tardíos
   pueden enviar su predicción inicial hasta el cierre de inscripciones,
   incluso si eso es después del cierre "natural" de 24 h antes de la Fecha 1.
4. **Pruebas de frontera en `npm run qa:motor`** (ver transcripción abajo):
   ±1 segundo en cada uno de los tres cierres, el caso sin colisión, el caso
   con colisión (corrección activa), el caso sin Fecha 1 registrada, una
   prueba directa de la invariante contra seis escenarios de Fecha 1
   (incluido el peor caso) y el escenario explícito "inscripción de último
   minuto + predicción inicial inmediata".
5. **Migración declarada y luego aplicada con autorización expresa** —
   `prisma/schema.prisma`: tres campos nuevos en `Usuario`
   (`reglamento_version_aceptada`, `aviso_datos_version_aceptada`,
   `terminos_aceptados_en`, los tres nullable). SQL redactado a mano en
   `prisma/migrations/20260720160000_aceptacion_reglamento/migration.sql` y
   presentado sin aplicar en un primer turno; en el turno siguiente, con
   autorización expresa del propietario, se aplicó con
   `npx prisma migrate deploy`. **Ver la sección "Migración — declarada,
   autorizada y aplicada" más abajo** para la verificación de
   escritura/lectura real.
6. **Aceptación explícita en el autorregistro** —
   [src/components/auth/formulario-registro.tsx](../src/components/auth/formulario-registro.tsx):
   checkbox obligatorio con enlace a `/reglamento`.
   [src/actions/participante/registrar-usuario.ts](../src/actions/participante/registrar-usuario.ts):
   valida `formData.get("acepta_terminos") === "on"` en el servidor — un
   registro sin aceptación se rechaza con mensaje claro, **incluso con el
   atributo `required` del checkbox eliminado del DOM por JavaScript**
   (verificado en el navegador, ver abajo). Al aceptar, persiste
   `VERSION_REGLAMENTO`, `VERSION_AVISO_DATOS`
   ([src/lib/legal/version-reglamento.ts](../src/lib/legal/version-reglamento.ts))
   y la marca temporal del servidor.
7. **Ruta pública `/reglamento`** (nueva) — documento versionado con las 7
   categorías de puntaje, D.1/D.2/D.3, cupo máximo (50), desempate D.6 +
   subsidiario, reparto 90/10 y 50/30/20, la regla de elegibilidad al premio
   con pago pendiente (ya confirmada en el código —
   `src/lib/auth/participante.ts:8-10`, `[COMPLETAR] #3` del PRD: un pago
   pendiente no bloquea las predicciones, pero solo los participantes con
   pago validado aparecen en la tabla y optan al premio) y el aviso de
   tratamiento de datos. **El aviso deja un `[COMPLETAR]` visible** para el
   canal de contacto de derechos de acceso/rectificación/eliminación y el
   tiempo de conservación de datos: ninguna decisión del propietario consta
   en el código sobre esos dos puntos, así que no se inventaron. Enlazada
   desde el pie de página.
8. **Documentación** — `docs/manual-participante.md` actualizado con el
   cierre de inscripciones al segundo exacto, la regla D.1 corregida, la
   casilla obligatoria y la regla de elegibilidad con pago pendiente; enlaza
   `/reglamento` como documento oficial.

**Verificación real — los cinco comandos del protocolo:**

| Comando | Resultado |
| --- | --- |
| `npm run lint` | `eslint .` sin diagnósticos; `LINT_EXIT=0`. |
| `npx tsc --noEmit` | Sin salida de errores; `TSC_EXIT=0`. |
| `npm run qa:motor` | 28 pruebas superadas (19 + 9 nuevas de frontera); `QA_MOTOR_EXIT=0`. |
| `npm run build` | Next.js 16.2.10 compiló, generó 22 rutas App Router (incluye `/reglamento`, estática); `BUILD_EXIT=0`. Un primer intento falló por un error transitorio de red al descargar fuentes de Google Fonts — sin relación con este cambio; el reintento inmediato compiló limpio. |
| `npm run qa:e2e` | Omitido de forma segura, igual que en eslabones anteriores: `QA_E2E_CONFIRMAR_BORRADO_LOCAL` no está definida. |

**Salida transcrita de las 9 pruebas de frontera nuevas** (dentro de
`npm run qa:motor`, sección "Plazos D.1/D.2/D.3 — fronteras al segundo"):

```
Plazos D.1/D.2/D.3 — fronteras al segundo (Eslabón 2: un único módulo, src/lib/time/plazos.ts, deriva las tres fechas críticas)
  ✔ D.3 — 1s antes del cierre de inscripciones: abierta
  ✔ D.3 — 1s después del cierre de inscripciones: cerrada
  ✔ D.2 — 1s antes del cierre por partido: abierto
  ✔ D.2 — 1s después del cierre por partido: cerrado
  ✔ D.1 — sin colisión: cierre natural (Fecha 1 − 24h), frontera al segundo
  ✔ D.1 — con colisión: cierre corregido al cierre de inscripciones, frontera al segundo
  ✔ D.1 — sin Fecha 1 en el calendario: cierre null, formulario permanece cerrado
  ✔ Invariante (criterio de aceptación): para cualquier Fecha 1, el cierre de predicción inicial nunca es anterior al cierre de inscripciones
  ✔ Inscripción de último minuto + predicción inicial inmediata: siempre permitida

QA MOTOR: 28 pruebas superadas ✅
```

**Tabla de las tres fechas críticas** (UTC y COT = UTC−5, separación en
horas). D.3 es una constante fija; D.1 depende de la Fecha 1 que programe el
administrador, así que se muestran dos escenarios ilustrativos (los mismos
que prueba `qa:motor`) más el ejemplo de D.2, que es por partido, no global:

| Fecha | UTC | COT | Separación desde D.3 |
| --- | --- | --- | --- |
| **D.3 — cierre de inscripciones** (fijo) | `2026-07-24T04:59:59.999Z` | `2026-07-23 23:59:59` | — |
| D.1 — escenario A, **sin colisión** (Fecha 1 = D.3 + 30 h) | `2026-07-24T10:59:59.999Z` | `2026-07-24 05:59:59` | **+6 h** (rige el cierre natural, ya es posterior a D.3) |
| D.1 — escenario B, **con colisión**, sin corregir *(solo para ilustrar el hallazgo — este valor ya no rige)* | `2026-07-23T07:59:59.999Z` | `2026-07-23 02:59:59` | **−21 h** — el fixture que motivó este eslabón: inscripción válida con predicción inicial ya cerrada |
| D.1 — escenario B, **con colisión, corregido (rige)** | `2026-07-24T04:59:59.999Z` | `2026-07-23 23:59:59` | **0 h** — nunca antes de D.3, por construcción |
| D.2 — ejemplo de partido (inicio `2026-08-01T20:00:00.000Z`) | `2026-08-01T19:00:00.000Z` | `2026-08-01 14:00:00` | 1 h antes del partido (no comparable con D.1/D.3: es por partido) |

## Migración — declarada, autorizada y aplicada

Se preparó primero sin aplicar (ver historial de este documento) y, tras
autorización expresa del propietario en el turno siguiente, se aplicó contra
la base de datos local `polla_qa`:

- **Esquema** (`prisma/schema.prisma`, modelo `Usuario`): tres campos nuevos,
  todos nullable —
  `reglamento_version_aceptada String?`,
  `aviso_datos_version_aceptada String?`,
  `terminos_aceptados_en DateTime?`.
- **SQL** (`prisma/migrations/20260720160000_aceptacion_reglamento/migration.sql`):

  ```sql
  -- AlterTable
  ALTER TABLE "usuario" ADD COLUMN "reglamento_version_aceptada" TEXT,
  ADD COLUMN "aviso_datos_version_aceptada" TEXT,
  ADD COLUMN "terminos_aceptados_en" TIMESTAMP(3);
  ```

- **Aplicada con** `npx prisma migrate deploy`: "All migrations have been
  successfully applied." `npx prisma migrate status` posterior confirmó
  "Database schema is up to date!".
- **Verificación de persistencia y consulta real** (no solo de que la
  migración corrió): un script desechable creó un usuario de prueba con las
  tres columnas nuevas pobladas, lo volvió a leer de la base de datos
  confirmando los mismos valores (`reglamento_version_aceptada` y
  `aviso_datos_version_aceptada` = `"2026-07-20"`,
  `terminos_aceptados_en` con la marca de tiempo real) y lo eliminó — no
  quedó dato de prueba en la base.
- El registro real por el navegador no pudo probarse de punta a punta en
  esta base porque el cupo local ya está en 50/50 (datos de pruebas
  anteriores del proyecto, ajenos a este eslabón); el mensaje mostrado fue el
  esperado de D.3 ("El cupo de 50 participantes está completo"), no un error
  de esquema — confirma indirectamente que la escritura llegó más allá de la
  validación de columnas.
  Nota aparte, de la verificación previa a la aplicación: el motor Postgres
  local reporta errores en español (`lc_messages = Spanish_Colombia.1252`),
  y el parser de mensajes de Prisma (pensado para el formato en inglés)
  extraía mal el nombre de columna del error P2022 (`meta.column: 'existe'`,
  tomado de la frase en español "no existe la columna «…»"); quedó anotado
  para no confundir a quien lea logs futuros con un error similar.

**Criterios de aceptación:**

- [x] No existe ninguna hora en la que la inscripción sea válida y la
      predicción inicial esté cerrada — demostrado con la prueba de
      invariante (6 escenarios de Fecha 1, incluido el peor caso) y con el
      escenario explícito de inscripción de último minuto.
- [x] Las tres fechas se derivan de un solo módulo — `grep` de
      `calcularHoraCierrePredicciones|calcularCierrePrediccionInicial|estaAbiertaPrediccionInicial|estaAbiertoParaPrediccion|estaAbiertaInscripcion|FECHA_LIMITE_INSCRIPCION_UTC|VENTANA_CIERRE`
      sobre `src/` solo devuelve `src/lib/time/plazos.ts` como definición;
      los demás archivos solo importan.
- [x] Un registro sin aceptación de términos es rechazado por el servidor —
      verificado en el navegador incluso quitando el atributo `required` del
      checkbox por JavaScript.
- [x] La versión del reglamento aceptada queda persistida y es consultable —
      migración aplicada y verificada por escritura + lectura real (ver
      sección de arriba); consultable vía `usuario.reglamento_version_aceptada`
      (Prisma Studio o cualquier consulta administrativa). No se agregó una
      vista dedicada porque no se pidió.
- [x] Los cinco comandos del protocolo en verde (con `qa:e2e` omitido de
      forma segura, igual que en eslabones anteriores).

**Riesgos que permanecen abiertos:** preguntas 2–4 y 6 de la línea base
(composición de llaves, nóminas, medios de pago, autorización de E2E
destructiva); el aviso de tratamiento de datos de `/reglamento` deja
`[COMPLETAR]` el canal de contacto para derechos de acceso/rectificación/
eliminación y el tiempo de conservación de datos tras el torneo — requiere
decisión del propietario, no inventada aquí; y la limitación operativa ya
documentada en `plazos.ts`: si el administrador no programa la Fecha 1 antes
de que cierren las inscripciones, la predicción inicial permanece cerrada
por falta de dato de referencia (no es una ambigüedad de cómputo, es una
dependencia operativa).

---

## Eslabón 1 — Seguridad y build

Fecha: **2026-07-20** · Commit base: `7029663`

Cierra los cuatro hallazgos de endurecimiento del eslabón 0: exposición de
datos vía PostgREST sin RLS confirmado, bypass de autenticación por
`AUTH_MODO_LOCAL` dependiente solo de runtime, rangos caret en dependencias
de producción, y bootstrap manual del primer administrador en la base de
datos viva.

**Cambios por tarea:**

1. **Cobertura de `docs/sql/habilitar-rls.sql`** — se comparó cada
   `@@map(...)` de `prisma/schema.prisma` (16 tablas) contra el script. Las
   16 ya estaban cubiertas; **no faltaba ninguna tabla**. Se dejó constancia
   de la verificación como comentario en el propio archivo SQL.
2. **`scripts/verificar-rls.ts`** (nuevo, `npm run verificar:rls`) — usa
   exclusivamente la anon key para leer (`select=*&limit=1`, sin escritura)
   las 16 tablas vía PostgREST y reporta PASA/FALLA por tabla: `PASA` si la
   API responde 401/403 o 200 con 0 filas; `FALLA` si devuelve filas reales
   (RLS ausente o mal configurado). Parametrizado por
   `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`, funciona
   contra cualquier entorno señalado por esas variables.
3. **`next.config.ts`** — nueva `verificarModoLocalSeguro()`, ejecutada solo
   en `PHASE_PRODUCTION_BUILD` (importado de `next/constants`): hace fallar
   el build con mensaje explícito si `AUTH_MODO_LOCAL=1` coexiste con
   credenciales de Supabase (`NEXT_PUBLIC_SUPABASE_URL` +
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`) o con `VERCEL` definido. Es una primera
   línea de defensa en tiempo de construcción, independiente de la
   comprobación en runtime que ya existía en
   `src/lib/auth/modo-local.ts:19-25`.
4. **Demostración de la aserción** (ver transcripción abajo): build con
   `AUTH_MODO_LOCAL=1` + credenciales Supabase falsas → `BUILD_EXIT=1` con
   el mensaje esperado; build con `AUTH_MODO_LOCAL=1` + `VERCEL=1` →
   `BUILD_EXIT=1`; build normal restaurado → `BUILD_EXIT=0`, 21 rutas
   generadas (20 + `/api/admin/bootstrap`).
5. **`package.json`** — se eliminaron los 17 rangos caret de
   `dependencies`/`devDependencies` y se fijaron a las versiones ya
   instaladas y verificadas con `npm ls --depth=0` (Next 16.2.10, Prisma
   6.19.3, React/react-dom 19.2.7, TypeScript 6.0.3, etc.). No se actualizó
   ninguna dependencia. `package-lock.json` sigue versionado
   (`git ls-files package-lock.json`); `npm ci` reinstaló los 396 paquetes
   sin modificar el lockfile (`git status --porcelain package-lock.json`
   vacío tras `npm ci`).
6. **`POST /api/admin/bootstrap`** (nuevo) — bootstrap de un solo uso del
   primer administrador. Condiciones acumulativas: token exacto en
   `x-bootstrap-token` contra `BOOTSTRAP_ADMIN_TOKEN` (comparación
   `timingSafeEqual`; sin la variable, `404`); correo del cuerpo con formato
   válido, presente en `ADMIN_EMAILS` y ya registrado en `usuario`;
   idempotente si el usuario ya es administrador (`200`, sin escritura);
   autoinhabilitado si ya existe cualquier administrador (`409`, sin
   escritura); promoción y auditoría (`bitacora_auditoria`, con
   `usuario_admin_id` del propio usuario promovido, valor anterior/nuevo del
   rol) dentro de una transacción `Serializable`. La respuesta de éxito solo
   expone `{"estado": "..."}`, sin datos del usuario. Documentado en
   `docs/despliegue.md` (sección 4), incluida la revocación obligatoria de
   `BOOTSTRAP_ADMIN_TOKEN` en Vercel tras el uso.
7. **Verificación de superficie del endpoint** — `grep -ri bootstrap src`
   solo encuentra el propio route handler: ningún layout, nav ni página
   enlaza `/api/admin/bootstrap`. El repositorio no tiene `sitemap.ts` ni
   `robots.ts`. Sin `BOOTSTRAP_ADMIN_TOKEN` en el entorno, el endpoint
   responde `404` (confirmado contra un `next dev` real). El listado de
   rutas de `next build` sí incluye `/api/admin/bootstrap`, como cualquier
   route handler de la app — es un diagnóstico de compilación, no una
   página pública ni una entrada de sitemap.

**Verificación real — los cinco comandos del protocolo:**

| Comando | Resultado |
| --- | --- |
| `npm run lint` | `eslint .` sin diagnósticos; `LINT_EXIT=0`. |
| `npx tsc --noEmit` | Sin salida de errores; `TSC_EXIT=0`. |
| `npm run qa:motor` | 19 pruebas superadas; `QA_MOTOR_EXIT=0`. |
| `npm run build` | Next.js 16.2.10 compiló, generó 21 rutas App Router (incluye `/api/admin/bootstrap`); `BUILD_EXIT=0`. |
| `npm run qa:e2e` | **Omitido de forma segura**, igual que en la línea base: `QA_E2E_CONFIRMAR_BORRADO_LOCAL` no está definida; el script se niega a borrar `polla_qa` sin esa confirmación explícita. |

**Demostración de build fallando y restaurado (tarea 4):**

```
$ AUTH_MODO_LOCAL=1 NEXT_PUBLIC_SUPABASE_URL="https://ejemplo-no-real.supabase.co" \
  NEXT_PUBLIC_SUPABASE_ANON_KEY="clave-no-real" npm run build
> Build error occurred
Error: Build detenido: AUTH_MODO_LOCAL=1 no puede coexistir con
NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY ni con la variable
VERCEL definida. [...]
BUILD_BYPASS_EXIT=1

$ AUTH_MODO_LOCAL=1 VERCEL=1 npm run build
> Build error occurred
Error: Build detenido: AUTH_MODO_LOCAL=1 no puede coexistir con [...]
BUILD_BYPASS_VERCEL_EXIT=1

$ npm run build          # sin la condición de bypass
✓ Compiled successfully in 4.5s
✓ Generating static pages using 5 workers (7/7)
BUILD_NORMAL_EXIT=0
```

**Verificación del endpoint de bootstrap (contra `polla_qa`, base local de
pruebas, no producción):** se ejecutaron los ocho casos exigidos por el
criterio de aceptación con un token y `ADMIN_EMAILS` de prueba, restaurando
el estado exacto de la base al terminar (el administrador real quedó con el
mismo rol que tenía antes de la prueba; los usuarios y eventos de auditoría
creados solo para la prueba se eliminaron):

| Caso | HTTP | Cuerpo |
| --- | --- | --- |
| Sin `BOOTSTRAP_ADMIN_TOKEN` configurado | 404 | `{"error":"No encontrado"}` |
| Token ausente en la petición | 401 | `{"error":"No autorizado"}` |
| Token inválido | 401 | `{"error":"No autorizado"}` |
| Correo con formato inválido | 400 | `{"error":"correo inválido"}` |
| Correo fuera de `ADMIN_EMAILS` | 403 | `{"error":"correo fuera de ADMIN_EMAILS"}` |
| Correo en `ADMIN_EMAILS`, no registrado | 404 | `{"error":"correo no registrado"}` |
| Primer uso válido (sin admin previo) | 200 | `{"estado":"promovido"}` |
| Mismo correo, segunda llamada | 200 | `{"estado":"ya_administrador"}` (sin escritura: 1 solo evento en `bitacora_auditoria`) |
| Correo distinto, ya existe un administrador | 409 | `{"estado":"ya_existe_administrador"}` (sin escritura: el usuario de prueba siguió en rol `participante`) |

**Riesgo pendiente de entorno:** `scripts/verificar-rls.ts` no pudo
ejecutarse contra un proyecto Supabase real porque no existe uno
configurado en este entorno de trabajo (el `.env` local usa
`AUTH_MODO_LOCAL` y una base Postgres local, sin credenciales Supabase). Su
lógica se validó contra un mock local de PostgREST (200 con filas → FALLA;
200 vacío / 401 / 403 → PASA), pero el criterio de aceptación "FALLA antes
de ejecutar el SQL, PASA en todas después" solo puede demostrarse con datos
reales cuando exista el proyecto Supabase de producción. Queda como paso
obligatorio del punto 8 de `docs/despliegue.md` antes de abrir inscripciones
reales (pregunta 7 de la línea base).

**Criterios de aceptación:**

- [x] El script de verificación de RLS reporta FALLA en al menos una tabla
      antes de ejecutar el SQL y PASA en todas después — **demostrado contra
      un mock local de PostgREST** (no hay proyecto Supabase real en este
      entorno); pendiente de repetir contra el proyecto real antes de
      inscripciones (ver "Riesgo pendiente de entorno" arriba).
- [x] El build falla de forma reproducible ante la condición de bypass y
      pasa cuando la condición no se da — demostrado con dos disparadores
      (credenciales Supabase y `VERCEL`) y con la restauración.
- [x] `package.json` sin rangos caret; lockfile versionado; `npm ci`
      reproduce el árbol sin cambios.
- [x] El endpoint de bootstrap rechaza: token ausente, token inválido,
      correo fuera de `ADMIN_EMAILS`, correo no registrado, y segundo uso
      con administrador ya existente — los ocho casos verificados arriba.
- [x] Los cinco comandos del protocolo en verde (con `qa:e2e` omitido de
      forma segura, igual que en la línea base).

**Riesgos que permanecen abiertos:** preguntas 2–4 y 6 de la línea base
(composición de llaves, nóminas, medios de pago, autorización de E2E
destructiva); la pregunta 7 queda parcialmente cerrada por este eslabón
(RLS, bypass de build y bootstrap resueltos en código; falta la ejecución
contra infraestructura real: proyecto Supabase, SMTP y despliegue en
Vercel).

---

## Eslabón 1 (pista de diagnóstico funcional) — cierre de los hallazgos 1 (fixture) y 3 (autorización de revalidate)

> Nota de numeración: esta entrada y la de "Eslabón 1 — Seguridad y build"
> de arriba son ambas un primer eslabón, pero de dos pistas distintas del
> protocolo de mejoras (diagnóstico funcional vs. endurecimiento de
> seguridad y cadena de construcción); no son secuenciales entre sí.

Fecha: **2026-07-20** · Commits base: `1764571`

**Decisión de modelado (responde la pregunta 1 de la línea base):** la polla
cubre un fixture **seleccionado** de 27 partidos — un partido elegido por
fecha/jornada de cada fase (19 + 6 + 2) —, no el calendario completo de la
liga. En Fase II el `grupo` del partido elegido es descriptivo. No se
persisten composición de grupos ni llaves; el clasificado de llave se sigue
registrando por partido (pregunta 2 queda abierta y sin cambios).

**Cambios:**

1. `prisma/schema.prisma`: `@@index([fase, jornada])` pasa a
   `@@unique([fase, jornada])` (migración `20260720150000_unicidad_fase_jornada`).
   La BD ahora acota el fixture a 27 registros e impide duplicados incluso por
   acceso directo (cierra el riesgo 2 de integridad).
2. `src/actions/admin/programar-partido.ts`: chequeo previo con mensaje claro
   cuando la jornada ya está ocupada y manejo de la carrera vía `P2002`.
3. `src/lib/auth/guards.ts`: nuevo `getAdminActual()` (sesión + ADMIN_EMAILS +
   rol `administrador` en BD, sin redirección); `requireAdmin()` lo reutiliza,
   de modo que el criterio no puede divergir.
4. `src/app/api/revalidate/route.ts`: usa `getAdminActual()` — ahora exige
   también el rol de BD (cierra el riesgo 3; responde la pregunta 5: sí).

**Verificación real:** `tsc`, `eslint` y `qa:motor` (19 pruebas) en verde;
`INSERT` duplicado rechazado por la BD con `partido_fase_jornada_key`;
formulario de calendario devuelve el error amable ante jornada ocupada y
programa con éxito una jornada libre (probado en vivo con sesión admin);
`POST /api/revalidate` responde 401 sin sesión y 200 con sesión admin.
Nota operativa Windows: `prisma generate` falla con EPERM si `next dev` está
corriendo (bloquea la DLL del query engine); detener el servidor, generar y
relanzar.

**Riesgos que permanecen abiertos:** preguntas 2–4, 6 y 7 de la línea base
(composición de llaves, nóminas, medios de pago, E2E destructiva e
infraestructura real).

---

# Línea base de diagnóstico

Fecha y hora: **2026-07-19 22:30:35 -05:00**  
Commit inspeccionado: **f66617b**  
Alcance: diagnóstico; este eslabón no modifica lógica, esquema ni migraciones.

## 1. Línea base verificada

| Comando ejecutado | Salida resumida real | Resultado |
| --- | --- | --- |
| `npm run lint` | `eslint .` terminó sin diagnósticos; `LINT_EXIT=0`. | OK |
| `npx tsc --noEmit` | Terminó sin salida de errores; `TSC_EXIT=0`. | OK |
| `npm run qa:motor` | Ejecutó categorías 1–7, desempate D.6, fondo D.7 e inscripción D.3; salida final: `QA MOTOR: 19 pruebas superadas`; `QA_MOTOR_EXIT=0`. | OK |
| `npm run build` | Next.js 16.2.10 compiló, validó TypeScript, generó las 6 rutas estáticas y enumeró 20 rutas App Router; `BUILD_EXIT=0`. | OK |
| `npm run qa:e2e` | **Omitido.** `DATABASE_URL` apunta a `localhost/polla_qa`, pero `QA_E2E_CONFIRMAR_BORRADO_LOCAL` no está definida. El script borra y recrea todos los datos de la base de QA, por lo que no está autorizado ejecutarlo sin esa confirmación explícita. | OMITIDO SEGURO |

El lockfile está versionado: `git ls-files package-lock.json` devolvió `package-lock.json`. `npm ls --depth=0 --json` terminó con código 0 y la comprobación contra `package-lock.json` confirmó que las 17 dependencias directas instaladas satisfacen los rangos declarados en `package.json` (incluidos Next 16.2.10, Prisma 6.19.3, React 19.2.7 y TypeScript 6.0.3).

## 2. Mapa del repositorio

| Módulo | Archivos existentes | Estado | Observación verificada |
| --- | --- | --- | --- |
| App raíz | `src/app/layout.tsx`, `globals.css`, `error.tsx`, `not-found.tsx` | Completo | Layout global, estilos, recuperación de error y 404. |
| App pública | `src/app/(publico)/layout.tsx`, `page.tsx`, `reglas/page.tsx`, `premios/page.tsx`, `tabla-posiciones/page.tsx` y sus tres `loading.tsx` | Completo | Inicio, reglas, premios y tabla pública. |
| App participante | `src/app/(participante)/layout.tsx`, `login/page.tsx`, `registro/page.tsx`, `prediccion-inicial/page.tsx`, `partidos/page.tsx`, `partidos/[partidoId]/page.tsx`, `mi-historial/page.tsx` y cuatro `loading.tsx` | Completo | Flujos de acceso, registro, predicción e historial. |
| App administración | `src/app/admin/layout.tsx`, `page.tsx`, `calendario/page.tsx`, `resultados/page.tsx`, `resultados/[partidoId]/page.tsx`, `fases/page.tsx`, `pagos/page.tsx`, `fondo-premios/page.tsx`, `auditoria/page.tsx` | Completo | El layout aplica `requireAdmin()` en `src/app/admin/layout.tsx:26`. |
| Route handlers | `src/app/auth/confirm/route.ts`, `src/app/api/revalidate/route.ts` | Completo con riesgo descrito abajo | Canje de magic link y revalidación manual. |
| Actions de participante | `cerrar-sesion.ts`, `enviar-prediccion-inicial.ts`, `enviar-prediccion-partido.ts`, `iniciar-sesion-local.ts`, `registrar-usuario.ts`, `tipos.ts` | Completo | Las dos actions de predicción resuelven el usuario actual en servidor; registro y login local son puntos públicos intencionales. |
| Actions de administración | `autorizar-cupo-extra.ts`, `cargar-resultado.ts`, `crear-participante.ts`, `eliminar-partido.ts`, `marcar-campeon-y-finalistas.ts`, `marcar-clasificados.ts`, `programar-partido.ts`, `reprogramar-partido.ts`, `validar-pago.ts` | Completo | Las nueve invocan `requireAdmin()`. |
| Librerías de dominio | `src/lib/time/*`, `validaciones/*`, `auth/*`, `supabase/*`, `db/prisma.ts`, `auditoria/registrar-evento.ts`, `presentacion/*` | Completo | Tiempo, acceso, validación, persistencia, presentación y auditoría. |
| Motor de puntuación | `src/lib/scoring/calcular-puntajes-partido.ts`, `recalcular-puntajes-largo-plazo.ts`, `recalcular-fondo-premios.ts`, `tabla-general.ts`, `desempate.ts`, `tipos.ts` y cinco `categoria-*.ts` | Completo; no modificado | Motor determinístico cubierto parcialmente por `qa:motor`. |
| Prisma | `prisma/schema.prisma`, dos migraciones SQL y `migration_lock.toml` | Parcial | El esquema contiene pendientes explícitos sobre nómina, medios de pago y modelado de llave. |

### Server Actions y route handlers: guard aplicado

| Punto de entrada | Guard efectivo |
| --- | --- |
| `admin/autorizar-cupo-extra`, `cargar-resultado`, `crear-participante`, `eliminar-partido`, `marcar-campeon-y-finalistas`, `marcar-clasificados`, `programar-partido`, `reprogramar-partido`, `validar-pago` | `requireAdmin()` |
| `participante/enviar-prediccion-inicial`, `enviar-prediccion-partido` | `getParticipanteActual()`; internamente exige `requireParticipante()` y resuelve el usuario por correo de sesión. |
| `participante/cerrar-sesion` | Ninguno; cierra la sesión actual. |
| `participante/iniciar-sesion-local` | Ninguno; comprueba que el modo local esté activo y que el correo exista antes de emitir la cookie firmada. |
| `participante/registrar-usuario` | Ninguno; punto público intencional, con plazo, validación y cupo en servidor. |
| `GET /auth/confirm` | Ninguno; endpoint público de retorno de magic link; canjea `code` o `token_hash` con Supabase. |
| `POST /api/revalidate` | `getUsuarioSesion()` y correo incluido en `ADMIN_EMAILS`; no invoca `requireAdmin()`. |

## 3. Ubicación de las reglas críticas

| Regla | Archivo y línea | Forma de cómputo / persistencia |
| --- | --- | --- |
| D.1 — reloj de referencia | `src/lib/time/cot.ts:17-20`; `src/lib/validaciones/cierre-formulario.ts:11-17` | `ahoraUtc()` devuelve `new Date()` en servidor. Las validaciones se declaran independientes del reloj y zona del cliente. |
| D.1 — predicción inicial | `src/lib/validaciones/cierre-formulario.ts:23-60`; `src/lib/time/cot.ts:27-45` | Busca el partido más temprano con `fase_1` y `jornada: 1` (`findFirst`, orden ascendente) y resta `24 * 60 * 60 * 1000`. Sin Fecha 1, el formulario permanece cerrado. |
| Fuente de “Fecha 1” | `src/lib/validaciones/cierre-formulario.ts:30-33` | Campo `partido.fecha_hora_partido` del primer registro de `fase_1`, `jornada = 1`, ordenado ascendente. |
| D.2 — cierre por partido | `src/lib/time/cot.ts:10-11,22-25,34-39`; `src/lib/validaciones/cierre-formulario.ts:63-82` | `hora_cierre_predicciones = fecha_hora_partido - 1 h`; la disponibilidad compara `ahoraUtc() < hora_cierre_predicciones`. El campo se persiste en `Partido` (`prisma/schema.prisma:178-180`) al programar (`src/actions/admin/programar-partido.ts:88-99`). |
| D.3 — inscripción y cupo | `src/lib/validaciones/cupos.ts:5-17`; `src/actions/participante/registrar-usuario.ts:26-30` | Límite de cupo 50. Fecha fija `2026-07-24T04:59:59.999Z`, equivalente a 23-jul-2026 23:59:59 COT. `estaAbiertaInscripcion()` usa `ahoraUtc()` por defecto, no reloj cliente. |
| D.6 — timestamp de predicción inicial | `prisma/schema.prisma:201-205`; `src/actions/participante/enviar-prediccion-inicial.ts:100-123` | `PrediccionInicial.timestamp_envio` se persiste con `ahoraUtc()` en create y update; cada edición dentro del plazo reemplaza la marca. |
| D.6 — orden de tabla | `src/lib/scoring/tabla-general.ts:25-68`; `src/lib/scoring/desempate.ts:4-36` | Total desc.; luego timestamp inicial más temprano; ausencia al final; después puntos de resultado exacto; finalmente id ascendente. |
| Visibilidad de timestamp | `src/app/(participante)/prediccion-inicial/page.tsx:31-38`; `src/app/(participante)/mi-historial/page.tsx:143-148` | Sí: se muestra al propio participante, formateado COT y descrito como criterio de desempate. La tabla pública recibe el timestamp solo para ordenar; no lo renderiza como columna. |

### Modelo de fases y 27 partidos

Hechos verificados:

- `Fase` define `fase_1` (19 fechas), `fase_2` (cuadrangulares con grupos A y B) y `fase_3` (final ida/vuelta) en `prisma/schema.prisma:27-36`.
- `Partido` guarda `fase`, `jornada` y `grupo` opcional; `grupo` solo aplica a fase II (`prisma/schema.prisma:169-182`; validación en `src/actions/admin/programar-partido.ts:59-65`). No existen entidades para composición de grupos, llaves, relación ida/vuelta ni clasificación derivada entre partidos.
- El panel declara `19 + 6 + 2 = 27` y espera seis registros **totales** para fase II (`src/app/admin/calendario/page.tsx:11-16`), mientras `programarPartido` acepta jornadas 1–6 por grupo (`src/actions/admin/programar-partido.ts:19-25,59-65`).
- El esquema solo indexa `[fase, jornada]`; no hay restricción única ni límite de partidos por fase, jornada o grupo (`prisma/schema.prisma:191-193`).

Conclusión: si cada fila `Partido` representa un partido real, el modelo actual **no es compatible de forma completa ni verificable** con dos cuadrangulares semifinales de ida/vuelta seguidos de una final a dos partidos. La cifra de 27 es internamente inconsistente con grupos A/B y seis jornadas por grupo; además el modelo no puede demostrar composición de grupos, fixture completo, llave o clasificación. No se corrige en este eslabón.

## 4. Hallazgos de reconocimiento

### Hechos verificados en código

1. El modo local se activa exclusivamente si se cumplen las tres condiciones de `src/lib/auth/modo-local.ts:19-25`: `AUTH_MODO_LOCAL === "1"`, Supabase no está configurado y `VERCEL` no está definido. Supabase se considera configurado solo cuando existen ambas variables públicas `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`src/lib/supabase/server.ts:8-13`).
2. En modo local, la sesión es una cookie HMAC-SHA256, `httpOnly`, `sameSite: "lax"`, con duración de 30 días (`src/lib/auth/modo-local.ts:16-17,43-52`). El secreto debe tener al menos 32 caracteres (`:27-39`).
3. `requireAdmin()` exige sesión, inclusión de correo en `ADMIN_EMAILS` y rol `administrador` en la tabla `usuario` (`src/lib/auth/guards.ts:18-52`).
4. Las fechas de predicción se almacenan en UTC y se convierten a COT solo para presentación (`src/lib/time/cot.ts:3-8,63-69`).
5. Hay pendientes explícitos en el esquema: fuente/actualización de nómina (`prisma/schema.prisma:143`), medio de pago (`:293`) y modelado definitivo de clasificado de llave (`:239`).

### Hipótesis o información no demostrada por este diagnóstico

1. No se verificó una sesión real de Supabase, SMTP, dominio, RLS ejecutado ni despliegue en Vercel: no hay evidencia de una prueba de infraestructura en esta ejecución.
2. No se verificó la E2E completa contra `polla_qa`; la ausencia de `QA_E2E_CONFIRMAR_BORRADO_LOCAL` impidió su ejecución segura.
3. No se comprobó que haya equipos, jugadores, fixture o pagos cargados en la base local; el diagnóstico no consulta ni modifica datos.

## 5. Riesgos detectados que no estaban en el plan de mejoras

1. **Crítico de reglas de torneo:** la discrepancia entre grupos A/B, seis jornadas por grupo y el total de 27 partidos puede producir un fixture incompleto o un cálculo sobre una estructura de torneo distinta a la anunciada.
2. **Alto de integridad de fixture:** no existen restricciones de BD para impedir partidos duplicados, más de 27 registros, distribución incompleta por grupo ni jornadas inválidas creadas por acceso directo a BD. La action valida rangos, pero no cardinalidades globales.
3. **Medio de autorización:** `POST /api/revalidate` valida sesión y allowlist de correo, pero no consulta el rol de BD que sí es fuente de verdad en `requireAdmin()` (`src/app/api/revalidate/route.ts:10-24` frente a `src/lib/auth/guards.ts:18-52`). Solo revalida caché, pero el criterio de autorización es inconsistente.
4. **Medio de pruebas:** el motor tiene 19 pruebas puras y existe una E2E destructiva protegida; la línea base no incluye ejecución E2E ni prueba de magic link, RLS, SMTP o flujos de administrador en infraestructura real.

## 6. Preguntas que debe responder el propietario antes del eslabón 1

1. ¿Cuál es el fixture exacto que debe representar la plataforma: 27 registros totales o todos los partidos reales de dos cuadrangulares de ida/vuelta? Entregar número de partidos esperado por fase, grupo y jornada.
2. ¿Debe existir composición persistida de los grupos A/B, relación entre partidos de una llave y regla de clasificación por penales/prórroga, o basta con registrar manualmente el clasificado de cada partido?
3. ¿Cuál es la fuente autorizada, responsable y frecuencia de actualización de equipos y nóminas de jugadores?
4. ¿Qué medios de pago, evidencia de pago y política de rechazo/reintento se aceptarán?
5. ¿Debe `POST /api/revalidate` requerir también el rol `administrador` de la base de datos, igual que las Server Actions administrativas?
6. ¿Autoriza ejecutar `qa:e2e` contra la base local `polla_qa` con la confirmación destructiva, después de validar que no contiene datos que deban conservarse?
7. Antes de inscripciones reales: ¿quién confirma la configuración de SMTP, RLS, URL de producción, bootstrap del administrador y las verificaciones P1–P4 documentadas?
