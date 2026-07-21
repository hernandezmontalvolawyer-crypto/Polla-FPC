# Manual de operación — Polla FPC

Para quien administra el torneo día a día. No necesitas saber programar
para seguir estos pasos: todo se hace desde el panel de administración
(`/admin`, en el navegador) o desde los paneles de los proveedores
(Vercel, Supabase). Cuando un paso requiere entrar a Vercel o a Supabase,
te lo digo explícitamente; el resto se hace desde el sitio de la polla.

Si en algún punto un paso no funciona como se describe aquí, o el
resultado que obtienes no coincide con "cómo saber que funcionó", detente
y contacta a quien mantiene el sistema técnicamente — no sigas
improvisando pasos que no están en esta guía, sobre todo si involucran
dinero o resultados oficiales.

---

## 1. Cargar el resultado de un partido

**Cuándo:** cuando un partido ya terminó y quieres registrar el marcador
oficial para que se calculen los puntos de todos los participantes.

**Pasos:**

1. Entra a `/admin`, sección **Resultados**.
2. El partido solo aparece disponible para cargar resultado desde 1 hora
   antes de su hora de inicio (antes de eso, no tiene sentido: las
   predicciones todavía podrían estar abiertas). Ábrelo.
3. Escribe el **marcador final** (goles del equipo local y del visitante).
4. Registra **una fila por cada gol** anotado en el partido: elige quién lo
   metió, o marca la casilla **Autogol** si fue en propia puerta. El
   sistema no te deja guardar si el número de filas de goles no coincide
   con el marcador que escribiste — es una comprobación automática, no
   hace falta que la cuentes tú dos veces.
5. Si el partido pertenece a la Fase II o a la Final y **define quién
   avanza** (por penales o prórroga), selecciona el equipo que clasifica.
   Si es el partido de ida de una llave (no define nada todavía), deja la
   opción "derivar del marcador" tal como está.
6. Pulsa **Guardar**.

**Cómo saber que funcionó:** el sistema te muestra una confirmación y el
partido pasa a mostrarse con su resultado ya cargado en la lista de
Resultados. Los puntos de todos los participantes que hicieron una
predicción para ese partido se recalculan solos en ese mismo momento — no
tienes que hacer nada más, ni avisarle a nadie, ni "actualizar" la tabla de
posiciones a mano.

---

## 2. Corregir un resultado que ya habías cargado

**Cuándo:** te diste cuenta de un error de digitación (marcador, goleador,
o quién clasificó) después de guardar.

**Pasos:**

1. Vuelve a entrar a **Resultados**, abre el mismo partido.
2. Corrige lo que esté mal y pulsa **Guardar** de nuevo, igual que la
   primera vez.

**Cómo saber que funcionó:** los puntos de todos los participantes se
vuelven a calcular desde cero con el dato corregido — nadie se queda con
puntos duplicados ni con puntos del marcador equivocado, sin importar
cuántas veces corrijas el mismo partido. Además, la corrección queda
registrada en **Auditoría** (`/admin`, sección **Auditoría**) con el valor
que había antes y el valor nuevo, con fecha y con tu usuario — así que si
un participante reclama por qué cambió su puntaje, ahí está la explicación
completa. No necesitas avisar nada por fuera del sistema: el cambio ya es
visible para todos en la tabla de posiciones.

---

## 3. Reprogramar un partido aplazado

**Cuándo:** un partido se pospuso (lluvia, orden público, decisión de la
liga) y necesitas mover su fecha y hora en el sistema.

**Pasos:**

1. Entra a `/admin`, sección **Calendario**.
2. Busca el partido en la lista (aparece agrupado por fase) y usa la
   opción **Reprogramar** en su fila.
3. Escribe la nueva fecha y hora, en hora Colombia, y confirma.

> Nota: un partido que **ya tiene resultado oficial cargado** no se puede
> reprogramar — si necesitas cambiar la fecha de un partido que ya jugaste
> por error, contacta soporte técnico en vez de intentarlo por aquí.

**Cómo saber que funcionó — verifica el recálculo del cierre:**

El sistema calcula solo la nueva hora límite para enviar predicciones de
ese partido: siempre **una hora antes** de la nueva hora de inicio que
escribiste. No hay ningún paso adicional que hacer para "activar" ese
cálculo — ocurre en el mismo momento en que guardas la reprogramación.
Para confirmarlo con tus propios ojos:

1. En la misma sección **Calendario**, junto al partido reprogramado, verás
   el texto "Predicciones abren hasta…" con la fecha y hora nuevas — debe
   ser exactamente una hora antes de la nueva hora de inicio que
   escribiste. Si el partido se aplazó hacia adelante, las predicciones que
   ya estaban cerradas para ese partido **vuelven a abrirse solas** hasta el
   nuevo límite; si se adelantó, el cierre también se adelanta con él.
2. Entra a **Auditoría** y confirma que aparece un evento nuevo de
   reprogramación para ese partido, con la fecha y hora que tenía antes y
   la que quedó — igual que con la corrección de resultados (paso 2), todo
   cambio de calendario queda con su rastro.
3. Las predicciones que los participantes ya habían enviado para ese
   partido **no se tocan**: siguen ahí exactamente como las enviaron
   (mismo marcador que predijeron, mismo goleador si lo eligieron, misma
   hora en que las sellaron), y ahora corren con el nuevo horario de
   cierre. Un participante que ya envió su predicción no necesita volver a
   enviarla por una reprogramación.

---

## 4. Validar el pago de un participante

**Cuándo:** un participante te confirmó (por el medio que hayan acordado)
que ya pagó su cupo.

**Pasos:**

1. Entra a `/admin`, sección **Pagos y cupos**.
2. Busca al participante en la lista de inscritos pendientes.
3. Pulsa **Validar pago**.

**Cómo saber que funcionó:** el participante pasa de "pendiente" a activo
de inmediato — ocupa su cupo y a partir de ese momento aparece en la tabla
de posiciones pública. Si en vez de validar necesitas rechazar una
inscripción (el pago no llegó o hubo un error), usa el botón **Rechazar**
en la misma fila; queda como "inscripción no confirmada" y no ocupa cupo.

**Cupo lleno (51º participante):** el sistema bloquea la validación número
51 automáticamente. Si necesitas hacer una excepción autorizada, escribe la
**justificación** en el campo correspondiente (es obligatorio, no se puede
dejar en blanco) y pulsa **Autorizar cupo extra** antes de validar ese
pago — la justificación queda guardada junto con el resto de la auditoría.

---

## 5. Un participante dice que no le llega el enlace de acceso (magic link)

**Cuándo:** alguien te escribe diciendo que pidió el enlace de acceso por
correo en `/login` y nunca le llegó.

**Pasos, en este orden:**

1. **Pide que revise spam / promociones / correo no deseado** primero — es
   la causa más común, sobre todo en Outlook/Hotmail.
2. **Confirma que el correo esté bien escrito y sea el mismo con el que se
   registró.** Un error de tipeo en el correo (un punto, una letra de más)
   hace que el enlace se envíe a una dirección que no es la suya y nunca lo
   va a recibir — pídele que confirme letra por letra el correo con el que
   completó `/registro`.
3. **Pídele que intente de nuevo** después de un par de minutos — puede ser
   una demora momentánea del proveedor de correo.
4. Si aun así sigue sin llegarle, y le pasa a **varias personas del mismo
   proveedor de correo** (por ejemplo, todos los de Outlook), probablemente
   no es un caso individual sino un problema de entrega general — contacta
   soporte técnico: puede requerir revisar la configuración de envío de
   correo del proyecto, algo que no se arregla desde el panel de
   administración.
5. Como alternativa mientras se resuelve un caso individual, y solo si el
   entorno de la polla tiene habilitado el **modo de acceso local** (una
   opción de respaldo pensada para pruebas, visible como "Modo de acceso
   local" en la pantalla de inicio de sesión, no siempre disponible): puede
   usarse para que esa persona entre sin depender del correo. Si no ves esa
   opción en la pantalla de inicio de sesión, no está disponible y no es
   una alternativa válida en ese momento.

**Cómo saber que se resolvió:** el participante te confirma que pudo
entrar y llegó a su página de predicciones o a "Mi perfil".

---

## 6. La tabla pública de posiciones muestra datos que parecen desactualizados

**Cuándo:** cargaste un resultado, validaste pagos, o cerraste una fase, y
la tabla pública (`/tabla-posiciones`) no parece reflejar el cambio.

**Pasos:**

1. Antes que nada, pídele a quien te lo reportó que **recargue la página**
   del navegador (a veces el navegador muestra una versión guardada). Si
   con eso se resuelve, no hay nada más que hacer.
2. Si sigue sin verse el cambio, entra a `/admin`, sección **Salud del
   sistema**, e ingresa en el indicador **"Última revalidación exitosa de
   la tabla pública"**. Esa fecha y hora te dice, con certeza, cuándo fue la
   última vez que la tabla realmente se actualizó — no cuándo alguien la
   visitó.
3. Compara esa fecha con la del cambio que hiciste (cargar un resultado,
   validar un pago, marcar clasificados, marcar campeón/finalistas): esas
   son las cinco acciones que disparan la actualización automática de la
   tabla. Si la fecha de "Última revalidación" es **posterior** a tu
   cambio, la tabla sí se actualizó — es un problema de caché del
   navegador de quien la consultó (vuelve al paso 1 con esa persona).
4. Si la fecha de "Última revalidación" es **anterior** a tu cambio (o
   nunca hay ninguna fecha registrada), algo falló al guardar tu cambio.
   Repite la acción original (paso 1 de "Cargar el resultado de un
   partido", por ejemplo) y confirma que el sistema te mostró el mensaje de
   éxito esa vez. Si vuelve a fallar sin mensaje de éxito, contacta soporte
   técnico.

---

## 7. Supabase pausó el proyecto

**Cuándo:** el sitio de la polla deja de responder por completo (no carga
ninguna página, ni siquiera la de inicio) después de un período sin uso —
por ejemplo, durante un receso entre fases del torneo.

**Contexto que necesitas saber:** el proyecto de base de datos (Supabase,
en su plan gratuito) se pausa automáticamente si pasa una semana completa
sin ninguna actividad. El sistema tiene una tarea automática diaria que
existe exactamente para evitar que esto pase (ver el indicador **"Último
keep-alive registrado"** en `/admin/salud`) — así que, si de verdad ves el
sitio caído por esta causa, es señal de que esa tarea automática dejó de
correr, no de que "se te olvidó entrar".

**Pasos:**

1. Entra al panel de **Supabase** (supabase.com), inicia sesión con la
   cuenta del proyecto, y busca el proyecto de la polla en el listado.
2. Si aparece marcado como **"Paused"** (pausado), hay un botón para
   **reanudarlo** ("Restore" o "Resume", según la versión del panel) —
   púlsalo. La reanudación toma unos minutos; el sitio de la polla vuelve a
   responder normalmente en cuanto termina, sin que tengas que hacer nada
   más en ningún otro panel.
3. Una vez reanudado, entra a `/admin/salud` y revisa el indicador **"Último
   keep-alive registrado"**. Si tiene más de un par de días de antigüedad,
   entra al panel de **Vercel** (vercel.com), busca el proyecto, y revisa
   **Settings → Cron Jobs**: confirma que la tarea programada diaria
   aparece activa y con ejecuciones recientes. Si no aparece o muestra
   errores repetidos, contacta soporte técnico — esa tarea es justamente la
   que existe para que este escenario no vuelva a ocurrir, y si dejó de
   funcionar hay que averiguar por qué.

**Cómo saber que se resolvió:** el sitio vuelve a cargar con normalidad
para cualquiera que lo visite, sin iniciar sesión siquiera (la portada
pública es lo primero que debe volver a funcionar).

---

## Cuándo escalar a soporte técnico

Ninguno de los siete procedimientos de arriba requiere tocar código ni
bases de datos directamente. Si en algún punto un paso te pide algo que no
está aquí (editar una tabla a mano, ejecutar un comando, tocar una
variable de configuración distinta a las mencionadas), no es un paso que
debas improvisar — es señal de que el caso salió del alcance de este
manual y necesita soporte técnico.
