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

## 8. Procedimiento de cambios en producción durante el torneo

Rige desde la apertura de inscripciones (~23 de julio de 2026) hasta el
cierre del torneo (~4 meses después). El sistema tiene un único
administrador — un punto de falla humano durante toda esa ventana — y
custodia predicciones selladas, pagos y el fondo de premios: ningún cambio
en `main` debe poder romper el sistema para hasta 50 participantes ni
arriesgar esos datos sin que exista, primero, un respaldo verificado.

### 8.1 Protección de la rama `main`

Configúrala una sola vez, al crear el repositorio en GitHub (paso 2 de esta
guía) — **GitHub → tu repositorio → Settings → Branches → Add branch
protection rule**, patrón `main`:

- **"Require a pull request before merging"** activado. Incluso trabajando
  en solitario, esto obliga a abrir una pull request contra uno mismo en vez
  de empujar directo a `main` — deja un registro y un punto de pausa
  explícito antes de fusionar cualquier cambio.
- **"Require status checks to pass before merging"** activado, con el check
  `protocolo` como obligatorio — es el job de
  [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (nuevo, Eslabón
  0), que ejecuta automáticamente los cinco comandos del protocolo (ver
  8.2) en cada push y cada pull request contra `main`, contra una base de
  datos efímera propia de esa ejecución (nunca `polla_qa` ni producción).
  Con esta opción, GitHub bloquea físicamente la fusión mientras ese flujo
  esté en rojo — deja de ser una promesa de honor.
- **"Do not allow bypassing the above settings"** activado, incluido el
  propio propietario — si en algún momento se habilita un administrador
  suplente (sección 9) con acceso al repositorio, nadie puede saltarse el
  chequeo por accidente ni por prisa.

### 8.2 Los cinco comandos en verde antes de fusionar

Ya no depende de que alguien se acuerde de correrlos a mano:
`.github/workflows/ci.yml` ejecuta, en este orden, sobre una base de datos
Postgres efímera creada solo para esa ejecución: `npm run lint`, `npx tsc
--noEmit`, `npm run qa:motor`, `npm run build` y `npm run qa:e2e` (con
`prisma migrate deploy` aplicado primero contra esa misma base efímera,
para que qa:e2e parta de un esquema real y no de una base a medio migrar).
El nombre de esa base (`test`) satisface la comprobación de seguridad ya
existente en `scripts/qa-e2e-db.ts` (solo corre contra host local y una base
con "qa" o "test" en el nombre), así que puede ejecutarse en cada push sin
riesgo de tocar datos reales — es una base nueva y vacía en cada corrida.

### 8.3 Prohibición de aplicar migraciones sin respaldo previo inmediato

Antes de fusionar cualquier cambio que incluya una migración nueva de
Prisma (una carpeta nueva en `prisma/migrations/`):

1. Ejecuta `npm run respaldo` (Eslabón 0) contra la base de **producción**
   — con las variables reales de Vercel (`DIRECT_URL` de producción) en tu
   entorno local, nunca contra `polla_qa`. El script se niega a declarar
   éxito si el volcado queda incompleto o truncado (ver
   [`scripts/respaldo.ts`](../scripts/respaldo.ts) y su verificación en
   `docs/runbook.md`, "Qué hacer en una emergencia").
2. Solo entonces abre la pull request con la migración. Sigue el mismo
   patrón que ya se usó en el Eslabón 2 del protocolo de mejoras: la
   migración se presenta primero (diff del SQL y del esquema), se autoriza
   expresamente, y solo después se fusiona — la fusión es lo que dispara su
   aplicación automática en el siguiente despliegue (ver 8.4).
3. Prefiere migraciones aditivas y reversibles durante la ventana del
   torneo (agregar una columna nullable, backfill después) sobre
   migraciones destructivas (eliminar una columna o tabla, agregar `NOT
   NULL` sin valor por defecto) siempre que el cambio lo permita — reduce el
   costo de un error incluso con el respaldo del punto 1 ya tomado.

### 8.4 ¿Separar `prisma migrate deploy` del build automático?

El comando de build en Vercel (`npm run vercel-build`) ejecuta `prisma
generate && prisma migrate deploy && next build`: cualquier fusión a `main`
aplica migraciones a producción sin una confirmación manual adicional en
ese momento. Se evaluaron tres alternativas:

| Opción | Veredicto | Motivo |
| --- | --- | --- |
| **(a) Statu quo — mantener `migrate deploy` dentro de `vercel-build`, con 8.1–8.3 como control compensatorio** | **Elegida** | El riesgo real que describe esta tarea no es que la migración se aplique automáticamente — es que se aplique **sin que nadie haya decidido conscientemente fusionar ese cambio**. Mover el control compensatorio al momento de la fusión (PR obligatoria + CI en verde + respaldo inmediato antes de abrir la PR) cierra ese riesgo sin introducir uno nuevo. |
| **(b) Retirar `migrate deploy` de `vercel-build`; aplicarlo a mano (`npx prisma migrate deploy` contra producción) como paso separado y deliberado tras el respaldo** | Descartada | Introduce un modo de fallo peor para un solo administrador durante ~4 meses: si se fusiona código que espera una columna nueva y **se olvida** el paso manual, la aplicación completa queda rota para las 50 personas hasta que alguien lo note y corra el comando — un olvido humano pasa de "molesto" a "incidente con usuarios afectados". Sin entorno de *staging* ni segunda persona que lo verifique, esta alternativa apuesta la disponibilidad del sistema a la memoria de una sola persona, justo el punto único de falla que ya señala el contexto de este eslabón. |
| **(c) Aprobación manual del despliegue en Vercel** (pausar el deploy hasta confirmación humana) | No disponible | Vercel ofrece *deployment protection* / aprobaciones solo en planes de equipo superiores al plan Hobby usado por este proyecto (revisa los términos vigentes si el plan cambia). Sin esa función, no hay forma de insertar una pausa nativa entre "push a main" y "se aplica en producción" sin construir infraestructura propia — desproporcionado para el alcance de este proyecto. |

**Riesgo residual, explícito:** el flujo de CI (8.2) aplica `migrate deploy`
contra una base **vacía y efímera**, así que valida que la migración corre
sin errores de sintaxis o de dependencias, pero **no** puede detectar que
una migración sea destructiva sobre datos reales ya existentes (por
ejemplo, una columna `NOT NULL` nueva sin valor por defecto, que falla o
trunca datos solo en una tabla con filas). Ese riesgo específico lo cubre
el respaldo inmediato del punto 8.3, no el CI — son controles
complementarios, no intercambiables.

## 9. Administrador suplente

Habilitar a una segunda persona con acceso a `/admin` — por ejemplo, si el
propietario viaja o queda incapacitado de responder durante parte de los
~4 meses del torneo — no requiere ningún cambio de código: reutiliza el
mismo mecanismo de defensa en profundidad que ya usa el primer
administrador (`requireAdmin()`, `docs/manual-administrador.md`).

**Procedimiento:**

1. El correo del suplente debe existir ya como usuario registrado (que se
   registre en `/registro` como cualquier participante, si aún no lo está).
2. En **Vercel → Settings → Environment Variables**, agrega ese correo a
   `ADMIN_EMAILS` (separado por coma de los que ya haya) y redespliega.
3. Con esas mismas variables de producción en tu entorno local, ejecuta
   `npm run admin:promover` — asigna el rol `administrador` en la base de
   datos a **todos** los correos listados en `ADMIN_EMAILS` (es idempotente:
   a quienes ya tenían el rol no les cambia nada).
4. Verifica que el suplente puede entrar por `/login` y que `/admin` le abre.

**Revocación (más rápida que la promoción):** retira el correo de
`ADMIN_EMAILS` en Vercel y redespliega. `requireAdmin()` exige **ambas**
condiciones — pertenecer a `ADMIN_EMAILS` **y** tener el rol `administrador`
en la base de datos — así que quitar el correo de esa variable corta el
acceso de inmediato, sin necesidad de tocar la base de datos en ese momento
(dejar el rol de base de datos sin revertir es aceptable como limpieza
diferida; no es lo que protege el acceso).

**Implicaciones de auditoría — límite conocido, documentado, no resuelto
aquí:** `npm run admin:promover` (`scripts/promover-admins.ts`) escribe
directamente en la tabla `usuario` y **no** deja ningún evento en
`bitacora_auditoria` — a diferencia de `POST /api/admin/bootstrap`
(Eslabón 1), que sí audita cada promoción con su usuario y valor
anterior/nuevo. Esto significa que, hoy, la bitácora **no** deja rastro de
cuándo se habilitó o revocó un administrador suplente por esta vía. Mientras
no se corrija en código, la mitigación es de procedimiento: registra fuera
del sistema (por ejemplo, en un correo a ti mismo o en la descripción del
commit/PR que agrega el correo a `ADMIN_EMAILS`) la fecha, el correo
promovido y el motivo — es la única forma de que quede constancia hasta que
exista una versión auditada de este script.

## 10. Limpieza de datos de prueba antes de abrir inscripciones

Obligatoria, **una sola vez**, después de completar P1–P4 (sección 5) y
antes de anunciar `/registro` a los 50 participantes reales — nunca antes,
porque P1–P4 necesita datos de prueba reales para poder verificarse contra
la URL de producción. Ejecuta **`npm run respaldo` inmediatamente antes** (contra producción,
mismo respaldo verificado que exige la sección 8.3 antes de cualquier
migración): esta limpieza borra filas de verdad; si algo sale mal, el
respaldo es la única red.

### Qué se borra

Todo lo que solo existe para que P1–P4 tuvieran algo que verificar:

- Los participantes de prueba que te registraste tú mismo con correos
  distintos al tuyo de administrador (P2: "con un segundo correo, registra
  un participante de prueba…"), y todo lo que cuelga de ellos: sus pagos,
  sus predicciones (inicial y por partido), y sus puntajes si llegaste a
  calcular alguno de prueba.
- Cualquier resultado oficial que hayas cargado solo para probar
  `/admin/resultados` (P3) sobre un partido que no ocurrió de verdad
  todavía — y los puntajes que ese resultado de prueba haya generado para
  cualquier participante, real o de prueba.
- Si en algún momento cargaste `datos/equipos.csv` /
  `datos/jugadores.csv` / `datos/fixture.csv` con datos de ejemplo en vez de
  los 20 clubes y el fixture reales: esos equipos, jugadores y partidos de
  ejemplo — pero solo si **nunca** los sustituiste por los reales con
  `npm run cargar:datos --aplicar` (si ya cargaste los reales encima, esto
  no aplica: el script de la tarea 3 nunca borra por sí solo, así que
  confirma con una consulta antes de tocar nada a mano).

### Qué se conserva

- Tu propio usuario administrador (y el de cualquier administrador suplente
  legítimo — sección 9), con su rol intacto.
- `bitacora_auditoria` **completa**, incluidas las filas que dejó tu propia
  prueba de P1–P4. Es un registro de auditoría de solo escritura; borrar
  filas de ahí destruye evidencia sin ganar nada — `entidad_id` no es una
  llave foránea (`prisma/schema.prisma`), así que una fila de bitácora que
  quede apuntando a un participante de prueba ya borrado no rompe nada, solo
  queda como historia.
- Los equipos, jugadores y el fixture **reales** (si ya los cargaste con
  `npm run cargar:datos --aplicar` sobre los datos verdaderos).

### Cómo hacerlo

1. **Verifica antes de borrar** — cuenta lo que vas a eliminar, nunca
   confíes en la memoria de qué era de prueba (ejecuta esto en el editor
   SQL de Supabase, reemplazando la lista de correos por los que usaste tú
   mismo para probar P1–P4):

   ```sql
   -- Vista previa: nada se borra todavía.
   select id, correo, nombre_completo, fecha_registro
   from usuario
   where correo in ('prueba1@correo.com', 'prueba2@correo.com')
   order by fecha_registro;
   ```

2. **Borra en orden inverso a las llaves foráneas** (mismo orden que ya usa
   `scripts/qa-e2e-db.ts` para su propia base de QA), acotado siempre por
   los `id` de usuario confirmados en el paso 1 — nunca un `DELETE` sin
   `WHERE`:

   ```sql
   -- Sustituye (1,2) por los id reales confirmados en el paso 1.
   delete from puntaje where usuario_id in (1, 2);
   delete from prediccion_clasificado
     where prediccion_inicial_id in (
       select id from prediccion_inicial where usuario_id in (1, 2)
     );
   delete from prediccion_inicial where usuario_id in (1, 2);
   delete from prediccion_partido where usuario_id in (1, 2);
   delete from pago where usuario_id in (1, 2) or validado_por_usuario_id in (1, 2);
   delete from usuario where id in (1, 2);
   ```

3. Si además cargaste un resultado oficial de prueba sobre un partido real
   (P3), retíralo también — identifica el `partido_id` primero:

   ```sql
   select id, partido_id from resultado_oficial order by timestamp_ingreso desc limit 5;

   -- Con el partido_id confirmado (reemplaza 9):
   delete from puntaje where partido_id = 9;
   delete from resultado_goleador
     where resultado_oficial_id in (select id from resultado_oficial where partido_id = 9);
   delete from resultado_oficial where partido_id = 9;
   ```

   El partido en sí **no** se borra (es parte del fixture real); solo su
   resultado de prueba. Después de este paso, `/admin/resultados` volverá a
   mostrarlo como pendiente de cargar el resultado real.

4. **Confirma el cupo en cero** antes de anunciar `/registro`:

   ```sql
   select count(*) from usuario u
   join rol r on r.id = u.rol_id
   where r.nombre = 'participante';
   ```

   Debe dar `0` (o el número exacto de inscripciones reales tempranas, si
   ya empezaste a recibirlas) — cualquier otro número es una señal de que
   quedó un participante de prueba sin limpiar, y ese cupo (máximo 50, D.3)
   no debe gastarse en datos ficticios.

## Recordatorios operativos

- La pausa de Supabase por inactividad (7 días) queda cubierta por el
  keep-alive automatizado de la sección 7 — ya no depende de que alguien
  entre al panel manualmente. Aun así, revisa `/admin/salud` de vez en
  cuando: es la vista única de continuidad y observabilidad del sistema.
- El proyecto usa Vercel Hobby (uso personal, sin fines de lucro) — coherente
  con la polla, pero revisa los términos vigentes.
- Respaldo (Eslabón 0, `npm run respaldo`): no corre solo — no hay
  disciplina humana confiable ni servicio externo agregado (misma decisión
  de diseño que el keep-alive de la sección 7). Tómalo tú mismo antes de
  cualquier migración (obligatorio, ver 8.3) y periódicamente durante el
  torneo (recomendado: una vez por semana, y siempre antes de una acción
  que no se pueda deshacer, como cerrar una fase). Guarda el archivo
  `.dump` resultante fuera de este equipo (una carpeta en la nube personal,
  un correo a ti mismo con el adjunto, un USB) — un respaldo que vive solo
  en el mismo disco que la aplicación no protege contra la pérdida de ese
  equipo.
