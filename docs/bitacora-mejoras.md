# Bitácora de mejoras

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
