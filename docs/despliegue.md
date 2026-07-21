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
6. **Auth → SMTP Settings**: configura un SMTP externo — **obligatorio, no
   opcional**: el SMTP por defecto de Supabase envía ~3 correos/hora,
   insuficiente tanto para la ventana de registro previa al 23 de julio
   (hasta 50 altas) como para los inicios de sesión recurrentes durante los
   ~4 meses del torneo (cada magic link consume un correo). Ver la sección
   6 más abajo, "SMTP externo — procedimiento completo", **antes** de abrir
   inscripciones.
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
   `ADMIN_EMAILS` (tu correo), `NEXT_PUBLIC_APP_URL` (el dominio final),
   `TIMEZONE=America/Bogota` y `CRON_SECRET` (ver sección 7, "Keep-alive
   contra la pausa de Supabase" — necesario para que la tarea programada
   funcione desde el primer despliegue).
4. Despliega. Cada push a `main` redespliega automáticamente.

   Si falta o es incoherente cualquiera de las variables críticas
   (`DATABASE_URL`, Supabase o modo local, `ADMIN_EMAILS`, `TIMEZONE`,
   `NEXT_PUBLIC_APP_URL`), el servidor **se niega a arrancar** desde el
   primer arranque en frío (Eslabón 4, `src/instrumentation.ts`) — cada
   petición devuelve `500` y el log de Vercel señala exactamente cuál
   variable falta, en vez de fallar en silencio la primera vez que un
   participante intenta iniciar sesión.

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

## 6. SMTP externo — procedimiento completo

Obligatorio antes de abrir inscripciones (paso 6 de la sección 1). El SMTP
por defecto de Supabase (~3 correos/hora) no alcanza ni para la ventana de
registro ni para los inicios de sesión recurrentes de los ~4 meses del
torneo.

1. **Elige un proveedor con capa gratuita suficiente** — p. ej. Resend (100
   correos/día, 3.000/mes en el plan gratuito a la fecha de esta guía;
   verifica los límites vigentes antes de decidir). Cualquier proveedor SMTP
   estándar sirve; el resto de esta guía asume que ya tienes una cuenta.
2. **Verifica tu dominio de envío** en el panel del proveedor (p. ej. Resend
   → Domains → Add Domain). No envíes desde un dominio sin verificar: la
   mayoría de proveedores de correo destino lo descartan o lo marcan como
   spam sin excepción.
3. **Agrega los registros DNS que pida el proveedor** en tu proveedor de
   dominio:
   - **SPF** (`TXT`, normalmente en la raíz o en un subdominio de envío):
     autoriza al proveedor a enviar en nombre de tu dominio. Si ya tienes un
     registro SPF por otro servicio, agrega el mecanismo `include:` del
     proveedor al mismo registro — un dominio solo puede tener un registro
     SPF válido.
   - **DKIM** (`TXT`, normalmente `<selector>._domainkey.tudominio.com`):
     firma criptográfica de los correos salientes. El proveedor te da el
     nombre exacto del registro y el valor.
   - Opcional pero recomendado: **DMARC** (`TXT` en `_dmarc.tudominio.com`)
     con una política inicial permisiva (`p=none`) para monitorear sin
     bloquear mientras confirmas que todo entrega bien.
4. **Espera la propagación y confirma "Verificado"** en el panel del
   proveedor antes de continuar (puede tardar minutos a horas según tu DNS).
5. **Supabase → Authentication → SMTP Settings**: activa "Enable Custom
   SMTP" y completa host, puerto, usuario, contraseña y el remitente
   (`EMAIL_FROM`) con una dirección del dominio verificado en el paso 2.
6. **Prueba de entregabilidad obligatoria contra tres proveedores de correo
   distintos** antes de abrir inscripciones (p. ej. Gmail, Outlook/Hotmail y
   un tercero — Yahoo o un correo corporativo): registra o inicia sesión con
   una cuenta de cada proveedor y confirma, en cada uno, que el correo:
   - llega en menos de un par de minutos,
   - **no cae en spam/promociones**,
   - y el enlace del magic link funciona.

   Si falla en alguno, revisa SPF/DKIM/DMARC antes de reintentar — no abras
   inscripciones con un proveedor sin probar, porque un participante que no
   recibe su enlace de acceso queda bloqueado sin aviso.

Esta sección es intencionalmente **solo de configuración de plataforma**:
no hay código de integración de correo en este repositorio (arquitectura,
sección (a)) — la aplicación nunca envía correo directamente, delega por
completo en Supabase Auth.

## 7. Keep-alive contra la pausa de Supabase

Supabase en capa gratuita pausa el proyecto tras 7 días sin actividad — una
pausa implica indisponibilidad total, y el torneo tiene recesos entre fases
donde una semana sin tráfico real es plausible.

**Alternativas evaluadas y descartadas:**

- **Disciplina humana** (entrar al panel una vez por semana): es el
  procedimiento que esta guía recomendaba antes del Eslabón 4. Queda
  descartado como control primario porque es un punto único de falla que
  depende de que una persona recuerde hacerlo justo en las semanas de receso
  del torneo — cuando menos motivo hay para entrar al panel —, no deja
  registro verificable de que ocurrió, y no escala si el propietario está de
  viaje o delega la operación. Sigue siendo una defensa de respaldo
  razonable (revisar el panel si algo se ve raro), pero no un control.
- **Servicio externo de monitoreo** (UptimeRobot, cron-job.org, etc.):
  descartado porque viola la restricción explícita de este eslabón de no
  agregar servicios de terceros más allá del proveedor de correo, y porque
  introduce una dependencia nueva con su propio riesgo de capa gratuita
  (pausa, límite de solicitudes, cambio de términos) — resolvería un punto
  único de falla creando otro. También obligaría a exponer el endpoint (o
  su token) a una cuenta de un tercero, ampliando la superficie de secretos
  a administrar sin necesidad.
- **Elegido: tarea programada de Vercel (`vercel.json`)**: no es un servicio
  nuevo — es una función del mismo proveedor donde ya está desplegada la
  aplicación, sin cuenta ni configuración adicional más allá de una variable
  de entorno. Vercel protege la invocación automáticamente (cabecera
  `Authorization: Bearer $CRON_SECRET`), así que no hay que exponer el
  token a nada externo. Costo: cero en el plan Hobby. Riesgo: el mismo
  proveedor que ya aloja la app (no se añade un tercer eslabón a la cadena
  de disponibilidad).

**Configuración:**

1. `vercel.json` (versionado en el repositorio) ya declara la tarea:
   `GET /api/keep-alive` una vez al día (`0 13 * * *`, 13:00 UTC = 8:00 a.m.
   COT). El plan Hobby de Vercel limita las tareas programadas a una
   ejecución diaria como máximo por tarea — es la frecuencia máxima
   disponible en este plan, y sobra: siete ejecuciones diarias contra un
   umbral de pausa de 7 días dejan un margen amplio incluso si alguna
   ejecución individual fallara.
2. En **Vercel → Settings → Environment Variables**, agrega `CRON_SECRET`
   con un valor aleatorio (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
   Vercel adjunta automáticamente `Authorization: Bearer $CRON_SECRET` a las
   invocaciones que él mismo dispara — no hay nada más que configurar; el
   endpoint ya verifica esa cabecera y responde `401` a cualquier otra
   petición.
3. Redespliega para que la variable tome efecto.
4. Verifica en **Vercel → Settings → Cron Jobs** que la tarea aparece y
   revisa su historial de ejecuciones periódicamente (ver también el
   indicador 5 de `/admin/salud`, "Último keep-alive registrado" — si tiene
   más de 2 días de antigüedad, algo dejó de correr).

## Recordatorios operativos

- La pausa de Supabase por inactividad (7 días) queda cubierta por el
  keep-alive automatizado de la sección 7 — ya no depende de que alguien
  entre al panel manualmente. Aun así, revisa `/admin/salud` de vez en
  cuando: es la vista única de continuidad y observabilidad del sistema.
- El proyecto usa Vercel Hobby (uso personal, sin fines de lucro) — coherente
  con la polla, pero revisa los términos vigentes.
