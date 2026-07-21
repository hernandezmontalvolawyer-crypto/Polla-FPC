# Reporte de QA — Polla FPC (7 de julio de 2026)

Entorno de pruebas: Windows local, Node 24, PostgreSQL 17 local (BD `polla_qa`
creada desde cero con las migraciones reales del repositorio). Las pruebas
automatizadas son reproducibles: `npm run qa:motor` (19 pruebas puras) y
`npm run qa:e2e` (E2E contra la BD de QA).

> Seguridad: `npm run qa:e2e` elimina todas las filas de su base de datos.
> Solo se ejecuta contra una URL local cuyo nombre contenga `qa` o `test` y
> con `QA_E2E_CONFIRMAR_BORRADO_LOCAL=CONFIRMO_BORRADO_QA_LOCAL` definido.

## (a) Checklist ejecutado

| # | Prueba | Método | Resultado |
|---|---|---|---|
| 1 | Migraciones aplican en BD vacía | `prisma migrate deploy` sobre `polla_qa` | ✅ 2 migraciones OK |
| 2 | Registro de participante (reglas HU-P01/D.3) | Server Action real invocada en QA E2E | ✅ crea usuario + pago pendiente |
| 3 | Registro 51+ rechazado (cupo máximo) | Server Action con 50 registrados | ✅ rechazado con mensaje D.3 |
| 4 | Registro con correo duplicado rechazado | Server Action | ✅ |
| 5 | Fecha límite de inscripción (23 jul 23:59 COT) | `qa:motor` (función pura, fechas antes/después) | ✅ |
| 6 | Motor cat. 5/6/7 verificable a mano (2-1: 10/3/3/2 pts) | `qa:e2e` contra BD | ✅ sin discrepancias |
| 7 | Recálculo idempotente (guardar dos veces) | `qa:e2e` | ✅ mismas filas y totales |
| 8 | Edición de resultado recalcula sin residuos | `qa:e2e` (2-1 → 1-1) | ✅ |
| 9 | Categorías 1-3 al marcar hitos + idempotencia | `qa:e2e` (5 clasificados = 50 pts, campeón 25, finalistas 20) | ✅ |
| 10 | **Desempate por timestamp (caso simulado)** | `qa:e2e`: Beto y Dora empatados, ts 14:00 vs 14:02 | ✅ Beto arriba; sin predicción inicial va al final |
| 11 | Tabla pública con datos reales vía HTTP | dev server + BD QA, `GET /tabla-posiciones` | ✅ 200, 50 participantes |
| 12 | Carga básica en el cupo máximo (50 activos) | `qa:e2e` | ✅ consulta de tabla en 10 ms |
| 13 | Fondo de premios 90/10 y 50/30/20 con 50 pagos | `qa:motor` + `qa:e2e` (instantánea persistida) | ✅ 2 250 000 / 1 125 000 / 675 000 / 450 000 |
| 14 | Rutas `/admin/*` inaccesibles sin sesión | HTTP sin cookies | ✅ 307 → `/login` |
| 15 | Rutas de participante inaccesibles sin sesión | HTTP | ✅ 307 → `/login` |
| 16 | Endpoints sin datos sensibles sin autenticación | Auditoría de route handlers + HTTP | ✅ `/api/revalidate` ahora 401 (corregido) |
| 17 | Actions admin protegidas por rol en servidor | Auditoría estática (grep `requireAdmin`) | ✅ 6/6 |
| 18 | `SERVICE_ROLE_KEY` fuera del código cliente | grep en `src/` | ✅ no se usa en el bundle |
| 19 | Bloqueo temporal server-side (pred. inicial y por partido) | Pruebas de los Prompts 4-5 + revisión | ✅ validado en Server Actions |
| 20 | Compilación y lint | `next build` + `eslint` | ✅ sin errores |

## Pendientes que solo pueden ejecutarse en el entorno desplegado

Estos ítems dependen de Supabase Auth real (correo de magic link) y del
despliegue en Vercel; quedan documentados para ejecutarse tras el paso manual
de despliegue (ver `docs/despliegue.md`):

| # | Prueba | Bloqueada por |
|---|---|---|
| P1 | Login por magic link de extremo a extremo (correo real) | Credenciales Supabase + SMTP |
| P2 | Envío de predicción antes/después del cierre con sesión real en producción | P1 |
| P3 | Ingreso de resultado desde el navegador por el admin real | P1 + admin bootstrap |
| P4 | Flujo completo en la URL de producción | Despliegue en Vercel |

## (b) Hallazgos y correcciones aplicadas en este ciclo

1. **Bloqueante — HU-P01/HU-P02 eran placeholders** (el "Prompt 6" nunca se
   ejecutó en este proyecto): se implementaron el autorregistro con reglas
   D.3 (fecha límite server-side, unicidad por correo, rechazo del 51+), el
   login por magic link y la ruta `/auth/confirm` (PKCE y `token_hash`).
2. **Seguridad — `/api/revalidate` era invocable sin autenticación**: ahora
   responde 401 salvo sesión de administrador (`ADMIN_EMAILS`).
3. **Testeabilidad — el desempate D.6 estaba embebido en la consulta**: se
   extrajo a `src/lib/scoring/desempate.ts` (función pura probada).
4. **Riesgo documentado — RLS**: la API REST de Supabase expone las tablas
   `public` a la `anon key` si RLS está deshabilitado. Se entrega
   `docs/sql/habilitar-rls.sql` (obligatorio ejecutarlo antes de publicar) —
   la app no usa PostgREST, así que activar RLS no rompe nada.
5. Se corrigió una aserción errónea del propio script de QA (goleador de
   Carla) detectada al verificar el cálculo a mano — el motor estaba bien.

## Veredicto

**Apto para desplegar** en cuanto se completen los pasos manuales de
`docs/despliegue.md`. **No se declara "en producción"**: los ítems P1–P4
deben ejecutarse sobre la URL real antes de abrir las inscripciones.

---

# Lista de verificación post-despliegue (Eslabón 0)

Ejecutable **solo contra la URL real desplegada** (no contra `next dev` ni
`polla_qa`) — es lo que cierra el protocolo de mejoras antes de anunciar
`/registro`. Cada ítem tiene un criterio binario: se aprueba tal cual está
escrito, o no se aprueba; no hay "parcialmente". Márcalos en orden — varios
dependen de que el ítem anterior ya haya pasado.

## A. Los ítems P1–P4 originales (docs/checklist-qa.md, líneas 37–48)

- [ ] **P1 — Login por magic link de extremo a extremo.** Con un correo
      real (no de prueba interna), pides el enlace en `/login`, te llega en
      menos de un par de minutos, no cae en spam, y al abrirlo te deja con
      sesión iniciada en `/mi-historial`. **Aprobado si:** las cuatro
      condiciones se cumplen con al menos un correo real.
- [ ] **P2 — Predicción antes/después del cierre con sesión real.** Con un
      segundo correo real, te registras, tu pago queda validado por el
      administrador, envías una predicción antes del cierre de un partido
      (se guarda) y confirmas que el formulario ya no deja enviar después
      del cierre (bloqueo server-side, no solo visual). **Aprobado si:**
      ambos casos (antes y después del cierre) se comportan como se
      describe.
- [ ] **P3 — Datos maestros reales y carga de un resultado real.** Corriste
      `npm run cargar:datos --aplicar` con las variables de producción y
      los tres archivos con los 20 clubes, la nómina y el fixture
      **reales** (no "Equipo 01" ni nombres de ejemplo), y después cargaste
      el resultado de un partido real desde `/admin/resultados`.
      **Aprobado si:** la tabla `/tabla-posiciones` muestra nombres de
      clubes reales y al menos un resultado real cargado se refleja en
      los puntajes.
- [ ] **P4 — Flujo completo en la URL de producción.** Repites, sin
      atajos, el recorrido completo de un participante (registro → pago →
      predicción inicial → predicción por partido → tabla pública) sobre el
      dominio real de producción, no sobre `localhost`. **Aprobado si:**
      completaste el recorrido sin ningún error no controlado (mensajes de
      validación esperados no cuentan como error).

## B. Eslabón 1 — Seguridad y build

- [ ] `npm run verificar:rls` (con la anon key real de producción) reporta
      **PASA en las 16 tablas**. Un solo `FALLA` significa volver a
      `docs/sql/habilitar-rls.sql` antes de continuar con cualquier otro
      ítem de esta lista.
- [ ] `AUTH_MODO_LOCAL` **no** está definida en las variables de entorno de
      Vercel (Production) — el modo local es solo para desarrollo; su
      presencia en producción ya haría fallar el build por diseño
      (`next.config.ts`), así que este ítem debería ser imposible de
      reprobar, pero verifícalo explícitamente una vez.
- [ ] El endpoint de bootstrap del primer administrador ya se usó
      (`{"estado":"promovido"}` u otro administrador ya activo) y
      `BOOTSTRAP_ADMIN_TOKEN` **ya no existe** en las variables de entorno
      de Vercel (revocación obligatoria, `docs/despliegue.md` sección 4).
- [ ] `package-lock.json` sigue versionado y `npm ci` (no `npm install`) es
      el comando que usó el último despliegue exitoso (Vercel lo hace por
      defecto si detecta el lockfile).

## C. Eslabón 1 (pista funcional) — Integridad de fixture y autorización

- [ ] Un intento de programar dos partidos con la misma fase y jornada
      (por ejemplo, dos veces "Fase I, Jornada 1") es rechazado con un
      mensaje claro desde `/admin/calendario` — confirma que la restricción
      de unicidad sigue activa en la base real.
- [ ] `POST /api/revalidate` responde `401` para una sesión sin rol de
      administrador en la base de datos, aunque el correo esté en
      `ADMIN_EMAILS` pero sin el rol asignado (si tienes forma de probar
      ese caso) — o, como mínimo, responde `401` sin ninguna sesión.

## D. Eslabón 2 — Reglas del certamen

- [ ] La Fecha 1 del fixture real ya está programada en `/admin/calendario`
      **antes** del cierre de inscripciones (23-jul-2026 23:59:59 COT) —
      si no lo está, la predicción inicial de todo el mundo permanece
      cerrada por falta de referencia (limitación conocida, documentada en
      `docs/bitacora-mejoras.md`, Eslabón 2).
- [ ] Un registro real sin marcar la casilla de aceptación del reglamento
      es rechazado por el servidor (inspecciona con las herramientas del
      navegador que el `required` del checkbox no sea lo único que lo
      impide).
- [ ] `/reglamento` carga en producción y su aviso de tratamiento de datos
      ya **no** tiene el `[COMPLETAR]` de canal de contacto y tiempo de
      conservación — o, si el propietario decidió no resolverlo antes de
      abrir inscripciones, queda marcado aquí como **pendiente de
      decisión del propietario**, no como aprobado.

## E. Eslabón 3 — Datos maestros

- [ ] `npm run cargar:datos` (modo simulación, sin `--aplicar`) contra
      producción, ejecutado una segunda vez después de la carga real de
      P3, reporta **cero altas y cero actualizaciones** — confirma que la
      carga real quedó completa y que el script es idempotente también
      contra la base real, no solo contra `polla_qa`.
- [ ] Ningún nombre de equipo o jugador de ejemplo ("Equipo NN", "Jugador
      NNX") aparece en `/tabla-posiciones` ni en `/admin/calendario`.

## F. Eslabón 4 — Continuidad y observabilidad

- [ ] `GET /api/keep-alive` sin cabecera de autorización responde `401`;
      con `Authorization: Bearer <CRON_SECRET real>` responde `200` con
      `{"estado":"ok",...}`.
- [ ] **Vercel → Settings → Cron Jobs** muestra la tarea `/api/keep-alive`
      activa, con al menos una ejecución exitosa registrada.
- [ ] Todas las variables críticas (`DATABASE_URL`/`DIRECT_URL`, Supabase o
      modo local coherente, `ADMIN_EMAILS`, `TIMEZONE`,
      `NEXT_PUBLIC_APP_URL`) están definidas en Vercel — el propio hecho de
      que el sitio sirva páginas ya lo confirma indirectamente (arranque
      falla si falta alguna), pero revísalas una vez en el panel de todas
      formas.
- [ ] `/admin/salud` abre solo con sesión de administrador (verifica que
      redirige sin sesión) y muestra los seis indicadores con datos reales,
      no vacíos.
- [ ] Después de cargar un resultado real (ítem P3), el indicador "Última
      revalidación exitosa" en `/admin/salud` y el sello "Última
      actualización" en `/tabla-posiciones` muestran la **misma** marca de
      tiempo.
- [ ] "Imprimir comprobante" en "Mi perfil" (participante real de P2)
      genera una vista imprimible legible (fondo blanco, sin navegación).

## G. Eslabón 5 — Accesibilidad y móvil

- [ ] Con los nombres de clubes reales ya cargados (más largos que
      "Equipo NN"), no hay desborde horizontal a 360px de ancho en
      `/partidos/[id]` ni en la predicción inicial — este es el ítem que
      la bitácora del Eslabón 5 dejó explícitamente pendiente de repetir
      con datos reales.
- [ ] Navegando solo con `Tab` (sin mouse) en el formulario de predicción
      inicial, el foco es visible en cada control y el diálogo de
      confirmación atrapa el foco correctamente.
- [ ] El aviso de conexión sin internet aparece si desactivas la red del
      dispositivo real (no solo simulado) mientras envías una predicción.

## H. Eslabón 0 — Continuidad operativa (este cierre)

- [ ] `npm run respaldo` se ejecutó al menos una vez contra la base de
      **producción** (con `DIRECT_URL` real) y las tres verificaciones del
      script (código de salida, tamaño, `pg_restore --list`) dieron
      resultado positivo. **No se ejecutó durante esta sesión de trabajo**
      (restricción explícita) — queda pendiente de entorno, a cargo de
      quien tenga las credenciales reales de producción.
- [ ] El archivo de respaldo se guardó en un lugar distinto al servidor
      donde corre la aplicación (ver `docs/despliegue.md`, "Recordatorios
      operativos").
- [ ] La protección de la rama `main` está configurada en GitHub
      (`docs/despliegue.md`, sección 8.1) con el chequeo `protocolo` de
      `.github/workflows/ci.yml` como obligatorio antes de fusionar.
- [ ] La limpieza de datos de prueba (`docs/despliegue.md`, sección 10) se
      ejecutó **después** de completar los ítems P1–P4 de esta lista y
      **antes** de anunciar `/registro` a los participantes reales; el
      conteo de participantes activos volvió a 0 (o al número exacto de
      inscripciones reales tempranas) antes de la apertura.
- [ ] Si se habilitó algún administrador suplente durante las pruebas de
      este despliegue, quedó registrado por fuera del sistema como exige
      `docs/despliegue.md`, sección 9 (limitación de auditoría conocida y
      documentada).
