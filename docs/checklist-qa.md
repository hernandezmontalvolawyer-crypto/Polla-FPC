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
