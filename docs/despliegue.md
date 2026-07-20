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
8. Verifica que RLS quedó activo con `npm run verificar:rls` (usa solo la
   anon key, no escribe datos): con `NEXT_PUBLIC_SUPABASE_URL` y
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` de este proyecto en tu `.env`, debe
   reportar `PASA` en las 16 tablas. Un `FALLA` significa que esa tabla
   sigue siendo legible por la API pública; vuelve al paso 7.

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

Eslabón 1 sustituyó la edición manual de la tabla `usuario` en producción por
un endpoint de un solo uso, autenticado por token y auditado:
`POST /api/admin/bootstrap`. El endpoint se autoinhabilita en cuanto existe
cualquier administrador, así que no queda una puerta abierta permanente.

1. Con la app desplegada, entra a `/registro` y regístrate con el correo que
   pusiste en `ADMIN_EMAILS`.
2. En **Vercel → Settings → Environment Variables**, agrega
   `BOOTSTRAP_ADMIN_TOKEN` con un valor aleatorio de al menos 32 caracteres
   (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   y redespliega para que tome efecto.
3. Llama al endpoint una vez, indicando el token en el encabezado
   `x-bootstrap-token` y el correo a promover (debe estar ya en
   `ADMIN_EMAILS` y ya registrado) en el cuerpo:

   ```bash
   curl -X POST "https://<tu-dominio>/api/admin/bootstrap" \
     -H "x-bootstrap-token: <el valor que pusiste en Vercel>" \
     -H "content-type: application/json" \
     -d '{"correo":"admin1@correo.com"}'
   ```

   Respuestas posibles: `{"estado":"promovido"}` (éxito, primer uso),
   `{"estado":"ya_administrador"}` (ya tenía el rol, no se escribió nada) o
   `{"estado":"ya_existe_administrador"}` con `409` (ya existe otro
   administrador; el endpoint ya no promueve a nadie más — usa
   `npm run admin:promover` con acceso a la base de datos si necesitas
   agregar administradores adicionales después del bootstrap). `401` indica
   token ausente o incorrecto; `403`, correo fuera de `ADMIN_EMAILS`; `404`,
   correo no registrado (o el endpoint apagado si `BOOTSTRAP_ADMIN_TOKEN` no
   está configurado).
4. Entra por `/login` y verifica que `/admin` abre. Por diseño no existe
   autoasignación de administrador desde la aplicación fuera de este
   endpoint.
5. **Revocación obligatoria e inmediata**: elimina `BOOTSTRAP_ADMIN_TOKEN` de
   **Vercel → Settings → Environment Variables** y redespliega. Sin la
   variable, el endpoint vuelve a responder `404` de forma permanente. No la
   dejes configurada entre despliegues: es la única credencial que puede
   crear el primer administrador.

## 5. Verificación post-despliegue (ítems P1–P4 del checklist)

1. **P1**: login por magic link con un correo real (llega el correo, el
   enlace abre sesión y redirige a `/mi-historial`).
2. **P3**: carga equipos, jugadores y el fixture con
   `npm run cargar:datos` (Eslabón 3 sustituyó la digitación manual vía
   Prisma Studio o el editor de Supabase por esta carga declarativa e
   idempotente — ver `datos/PLANTILLAS.md` para el formato de los tres
   archivos). Con las variables de producción en tu entorno local:

   ```bash
   npm run cargar:datos                                    # simula, no escribe
   npm run cargar:datos -- --aplicar --operador <tu-correo-admin>
   ```

   El modo por defecto (`--simular`) solo imprime el plan; agrega
   `--aplicar` para escribir de verdad. Puedes ejecutarlo tantas veces como
   haga falta durante la temporada (traspasos, altas de jugadores) sin
   duplicar filas: compara por clave natural y nunca borra un registro que
   desaparezca del archivo (lo reporta como divergencia). Luego prueba
   ingresar un resultado desde `/admin/resultados`.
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
