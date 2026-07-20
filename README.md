# Polla FPC — Liga BetPlay Dimayor II 2026

Plataforma de predicciones deportivas sobre las tres fases de la Liga BetPlay
Dimayor II 2026 (27 partidos), para máximo 50 participantes. Carga de
resultados manual por el administrador, motor de puntuación automático de
7 categorías y tabla de posiciones pública.

## Stack

| Componente | Tecnología |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| ORM | Prisma 6 |
| Base de datos | Supabase (PostgreSQL gestionado) |
| Autenticación | Supabase Auth — magic link (participantes) + rol administrador con defensa en profundidad |
| Despliegue | Vercel (plan Hobby) |

## Requisitos

- Node.js 20 o superior
- npm
- Un proyecto en [Supabase](https://supabase.com) (plan gratuito es suficiente)

## Instalación local

1. **Clonar e instalar dependencias** (el `postinstall` genera el cliente Prisma):

   ```bash
   git clone <url-del-repositorio> polla-fpc
   cd polla-fpc
   npm install
   ```

2. **Configurar variables de entorno:**

   ```bash
   cp .env.example .env
   ```

   Completa los valores reales según los comentarios del archivo. Los
   obtienes del panel de Supabase (*Project Settings → API* y
   *Project Settings → Database*). Next.js y la CLI de Prisma leen `.env`
   automáticamente; el archivo está en `.gitignore` y nunca se versiona.

   > El proyecto arranca en modo desarrollo sin credenciales de Supabase
   > (las rutas públicas funcionan y las protegidas redirigen a `/login`),
   > pero cualquier operación de datos o autenticación las requiere.

3. **Aplicar las migraciones** (requiere `DATABASE_URL` y `DIRECT_URL` reales):

   ```bash
   npm run db:migrate:deploy   # aplica prisma/migrations contra Supabase
   ```

   Para crear nuevas migraciones durante el desarrollo: `npm run db:migrate:dev`.

4. **Levantar el servidor de desarrollo:**

   ```bash
   npm run dev
   ```

   La aplicación queda en <http://localhost:3000>.

## Scripts disponibles

| Script | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción |
| `npm run start` | Servir la compilación de producción |
| `npm run lint` | ESLint |
| `npm run db:generate` | Regenerar el cliente Prisma |
| `npm run db:migrate:dev` | Crear/aplicar migraciones en desarrollo |
| `npm run db:migrate:deploy` | Aplicar migraciones (producción/CI) |
| `npm run db:studio` | Prisma Studio (explorador de datos) |
| `npm run admin:promover` | Asigna el rol `administrador` en BD a los correos de `ADMIN_EMAILS` |

## Modo de autenticación local (desarrollo sin Supabase)

Para trabajar en local sin un proyecto Supabase, el login por magic link se
sustituye por un acceso directo con correo registrado y cookie de sesión
firmada (HMAC-SHA256). Se activa definiendo en `.env`:

```bash
AUTH_MODO_LOCAL="1"
AUTH_MODO_LOCAL_SECRETO="<64 caracteres hex — ver .env.example>"
ADMIN_EMAILS="tu@correo.com"
```

y ejecutando `npm run admin:promover` (crea/actualiza los usuarios de
`ADMIN_EMAILS` con rol `administrador`). Defensa en profundidad: el modo solo
opera si no hay credenciales de Supabase y nunca en Vercel; los guards de
administrador (lista + rol en BD) aplican igual en ambos modos. **Nunca
definir estas variables en producción.** Nota: `npm run qa:e2e` limpia la BD
de QA — vuelve a ejecutar `admin:promover` después.

## Configuración de Supabase Auth (manual, una sola vez)

En el panel de Supabase:

1. **Authentication → Providers:** habilitar *Email* con *Magic Link*.
2. **Authentication → URL Configuration:** definir *Site URL* (dominio de
   producción) y agregar `http://localhost:3000` a *Redirect URLs*.
3. **Project Settings → Auth → SMTP Settings:** configurar un proveedor SMTP
   externo (ej. Resend) — el SMTP por defecto de Supabase tiene un límite bajo
   de correos/hora, insuficiente para la ventana de registro previa al
   23 de julio de 2026.
4. **Primer administrador:** registrar su correo en `ADMIN_EMAILS` y, tras la
   primera migración, ejecutar `npm run admin:promover` (o actualizar su
   `rol_id` al rol `administrador` en el editor de tablas de Supabase). Por
   diseño no existe autoasignación de rol administrador dentro de la
   aplicación.

## Despliegue en Vercel

1. Crear el repositorio en GitHub (**privado** — el proyecto maneja datos
   personales y de pago) y hacer push.
2. En [Vercel](https://vercel.com), importar el repositorio (plan Hobby).
3. En *Project Settings → Environment Variables*, replicar todas las variables
   de `.env.example` con valores reales para *Production* y *Preview*.
4. Cada push a `main` despliega automáticamente. El build ejecuta
   `prisma generate` vía `postinstall`.
5. Actualizar en Supabase la *Site URL* y las *Redirect URLs* con el dominio
   asignado por Vercel.

**Limitaciones de capa gratuita a tener presentes:** Supabase pausa el
proyecto tras 7 días sin actividad (reactivación manual o consulta programada
mensual); Vercel Hobby limita las funciones serverless a 10 s (suficiente para
este sistema).

## Estructura del proyecto

```
prisma/                  # Esquema y migraciones (14 tablas, 8 enums)
src/
├── app/
│   ├── (publico)/       # Landing y tabla de posiciones (sin sesión)
│   ├── (participante)/  # Login, registro, predicciones, historial
│   ├── admin/           # Panel administrativo (guard requireAdmin)
│   └── api/revalidate/  # Revalidación manual (respaldo)
├── lib/
│   ├── db/              # Cliente Prisma singleton
│   ├── supabase/        # Clientes Supabase servidor/navegador
│   ├── auth/            # Sesión y guards (participante/administrador)
│   ├── time/            # Utilidades de hora COT — fuente de verdad temporal
│   ├── scoring/         # Motor de puntuación (7 categorías) — pendiente
│   ├── validaciones/    # Cierres de formulario y cupos — pendiente
│   └── auditoria/       # Escritura en bitacora_auditoria
├── actions/             # Server Actions (participante/ y admin/) — pendientes
└── components/          # Componentes de UI — pendientes
```

## Estado actual

Implementado: andamiaje (estructura, esquema, autenticación base) y el
**módulo de captura de predicciones** — predicción inicial (HU-P03),
predicción por partido (HU-P04) y vista "mis predicciones" (HU-P06), con
bloqueo temporal server-side (D.1/D.2: cierre 24 h antes de la Fecha 1 y 1 h
antes de cada partido, siempre con el reloj del servidor) y validaciones de
integridad (D.4, nómina del goleador).

También implementado: el **panel administrativo y el motor de puntuación** —
ingreso manual de resultados oficiales con goleadores/autogoles y clasificado
de llave (HU-A04), hitos del torneo que disparan las categorías 1–3 (HU-A05),
tabla de posiciones pública con desglose por categoría y desempate D.6
(HU-P05), bitácora de auditoría con valor anterior/nuevo (HU-A07), y gestión
de inscripciones, pagos y fondo de premios 90/10 + 50/30/20 (HU-A02, HU-A06).
El recálculo de puntajes es determinístico e idempotente.

Ciclo de QA (ver [docs/checklist-qa.md](docs/checklist-qa.md)): se
implementaron el **autorregistro (HU-P01)** y el **login por magic link
(HU-P02)** con la ruta `/auth/confirm`, se protegió `/api/revalidate`, y el
motor quedó cubierto por pruebas reproducibles: `npm run qa:motor` (funciones
puras) y `npm run qa:e2e` (end-to-end contra una BD PostgreSQL local).

Documentación operativa en `docs/`: [manual del administrador](docs/manual-administrador.md),
[manual del participante](docs/manual-participante.md),
[guía de despliegue](docs/despliegue.md) y [script RLS](docs/sql/habilitar-rls.sql).

También implementado: la **gestión del calendario desde el panel (HU-A03)** —
programación de los 27 partidos del fixture (fase, jornada, grupo, equipos y
hora Colombia), reprogramación de aplazamientos con recálculo server-side del
cierre de predicciones (inicio − 1 h) y eliminación segura (solo partidos sin
predicciones, puntajes ni resultado), todo con bitácora de auditoría.

Los puntos `[COMPLETAR]` del PRD quedaron decididos el 2026-07-11 (señalados
en comentarios del código): unicidad por correo (#1), sin bloqueo con pago
pendiente (#3), coherencia interna obligatoria de la predicción inicial (#4),
cierre de inscripciones 23-jul 23:59:59 COT (#6), clasificado de llave a
nivel de partido (#8) y desempate subsidiario por más aciertos de marcador
exacto (#9).

Pendiente: la verificación post-despliegue P1–P4 del checklist.

## Pruebas de QA

`npm run qa:motor` no modifica datos. En cambio, `npm run qa:e2e` borra y
recrea por completo una base PostgreSQL **local** de QA. Como medida de
seguridad, requiere que `DATABASE_URL` apunte a `localhost`, `127.0.0.1` o
`::1`, que el nombre de la base contenga `qa` o `test`, y esta confirmación
explícita en PowerShell:

```powershell
$env:QA_E2E_CONFIRMAR_BORRADO_LOCAL = "CONFIRMO_BORRADO_QA_LOCAL"
npm.cmd run qa:e2e
```
