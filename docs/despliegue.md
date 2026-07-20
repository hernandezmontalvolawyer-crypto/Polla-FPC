# Guía de despliegue a producción — Polla FPC

El código está listo para desplegar; estos pasos requieren **tus cuentas**
(Supabase, GitHub, Vercel) y por eso son manuales. En orden:

## 1. Supabase (base de datos + autenticación)

1. Crea el proyecto (plan gratuito) en <https://supabase.com>.
2. **Project Settings → Database**: copia la cadena *pooled* (puerto 6543,
   `?pgbouncer=true`) → `DATABASE_URL`, y la directa (5432) → `DIRECT_URL`.
3. **Project Settings → API**: copia `Project URL` →
   `NEXT_PUBLIC_SUPABASE_URL`, `anon key` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   y `service_role` → `SUPABASE_SERVICE_ROLE_KEY`.
4. **Authentication → Providers**: habilita *Email* con *Magic Link*.
5. **Authentication → URL Configuration**: *Site URL* = tu dominio de
   producción; agrega a *Redirect URLs*:
   - `https://<tu-dominio>/auth/confirm`
   - `http://localhost:3000/auth/confirm` (desarrollo)
6. **Auth → SMTP Settings**: configura un SMTP externo (p. ej. Resend, capa
   gratuita). El SMTP por defecto envía ~3 correos/hora — insuficiente para
   la ventana de registro previa al 23 de julio.
7. **SQL Editor**: ejecuta `docs/sql/habilitar-rls.sql` (obligatorio — ver
   justificación dentro del archivo).

## 2. GitHub

Crea un repositorio **privado** (hay datos personales y de pago) y haz push
de `main`. Verifica antes que `git status` esté limpio y que `.env` NO esté
versionado (está en `.gitignore`).

## 3. Vercel

1. Importa el repositorio en <https://vercel.com> (plan Hobby).
2. **Settings → Build & Development**: *Build Command* = `npm run vercel-build`
   (ejecuta `prisma generate && prisma migrate deploy && next build`, así las
   migraciones se aplican en cada despliegue).
3. **Settings → Environment Variables** (Production y Preview): todas las de
   `.env.example` con los valores reales del paso 1, más
   `ADMIN_EMAILS` (tu correo), `NEXT_PUBLIC_APP_URL` (el dominio final) y
   `TIMEZONE=America/Bogota`.
4. Despliega. Cada push a `main` redespliega automáticamente.

## 4. Primer administrador (bootstrap)

1. Con la app desplegada, entra a `/registro` y regístrate con el correo que
   pusiste en `ADMIN_EMAILS`.
2. En Supabase (**Table Editor → usuario**) cambia tu `rol_id` al id del rol
   `administrador` (**Table Editor → rol**; si no existe la fila, créala con
   `nombre = administrador`).
3. Entra por `/login` y verifica que `/admin` abre. Por diseño no existe
   autoasignación de administrador desde la aplicación.

## 5. Verificación post-despliegue (ítems P1–P4 del checklist)

1. **P1**: login por magic link con un correo real (llega el correo, el
   enlace abre sesión y redirige a `/mi-historial`).
2. **P3**: como admin, carga equipos y jugadores (vía Prisma Studio contra la
   BD de producción o el editor de Supabase), programa el calendario desde
   `/admin/calendario` y prueba ingresar un resultado.
3. **P2**: con un segundo correo, registra un participante de prueba, valida
   su pago, envía predicciones y confirma el bloqueo tras el cierre.
4. **P4**: verifica `/tabla-posiciones` pública y el recálculo tras cargar
   un resultado.
5. **Limpieza obligatoria**: elimina los usuarios y datos de prueba antes de
   abrir las inscripciones (restricción: nada de datos de prueba en
   producción). Borra las filas desde el editor de Supabase; la bitácora de
   auditoría puede conservarse.

## Recordatorios operativos

- Supabase (free) pausa el proyecto tras 7 días de inactividad: entra al
  panel al menos una vez por semana durante el torneo, o programa una
  consulta trivial mensual.
- El proyecto usa Vercel Hobby (uso personal, sin fines de lucro) — coherente
  con la polla, pero revisa los términos vigentes.
