# Manual del administrador — Polla FPC

Todo el panel vive en **`/admin`** y requiere iniciar sesión (magic link) con
un correo que esté (1) en la variable `ADMIN_EMAILS` y (2) con rol
`administrador` en la tabla `usuario`. Nadie más puede ver estas rutas.

## Gestionar inscripciones y pagos (`/admin/pagos`)

1. Los participantes se registran solos en `/registro` y quedan "pendientes";
   también puedes registrarlos tú desde el formulario superior (útil para las
   excepciones de cupo, que quedan bajo tu autorización).
2. Cuando confirmes que alguien pagó los $50.000, pulsa **Validar pago**: el
   participante queda activo, ocupa cupo y aparece en la tabla de posiciones.
   **Rechazar** lo deja como "inscripción no confirmada".
3. El sistema bloquea la validación número 51. Para autorizar una excepción,
   escribe la **justificación** (obligatoria) y pulsa **Autorizar cupo
   extra**; luego valida el pago. Todo queda en la bitácora.

## Ingresar el resultado de un partido (`/admin/resultados`)

1. Abre el partido (el enlace aparece solo cuando sus predicciones ya
   cerraron, es decir, desde 1 hora antes del inicio).
2. Escribe el **marcador final** y registra **una fila por cada gol**: elige
   el jugador, o marca **Autogol** (los autogoles cuentan para el marcador
   pero nunca dan puntos de goleador). El sistema exige que el número de
   filas coincida con el marcador.
3. En Fase II/III, si el partido **define la llave**, selecciona el equipo
   que clasifica según reglamento (penales/prórroga); si es partido de ida,
   deja "derivar del marcador".
4. Al guardar, los puntajes de todos los participantes se recalculan solos y
   la tabla pública se actualiza. No hay que hacer nada más.

## Corregir un error de digitación

Vuelve a abrir el mismo partido, corrige y guarda. El recálculo es
idempotente (no duplica puntos) y la corrección queda registrada en
`/admin/auditoria` con el valor anterior y el nuevo, por si hay reclamos.

## Cerrar la Fase I y la Final (`/admin/fases`)

- Al terminar la Fase I, marca los **8 clasificados oficiales** → se calcula
  la categoría Clasificados (10 pts por acierto).
- Al terminar la Final, marca **finalistas y campeón** → se calculan las
  categorías Finalistas (20) y Campeón (25).
- Ambos se pueden corregir; cada cambio recalcula y queda auditado.

## Fondo de premios (`/admin/auditoria` y `/admin/fondo-premios`)

`/admin/fondo-premios` muestra el recaudo (pagos validados × $50.000), el
90/10 y el 50/30/20 con los líderes actuales. El cálculo es en vivo y
reproducible; muestra ese desglose a los participantes para transparencia.

## Salud del sistema (`/admin/salud`)

Vista única con las seis señales que de otro modo tendrías que recordar o
adivinar:

1. **Partidos vencidos sin resultado** — partidos cuya hora de inicio ya
   pasó y siguen sin marcador oficial. Si aparece alguno, ve a
   `/admin/resultados` y cárgalo.
2. **Participantes sin predicción inicial** — quiénes no han enviado
   campeón/finalistas/clasificados. Útil para recordarles antes del cierre.
3. **Participantes con pago pendiente** — el mismo criterio de
   `/admin/pagos`, resumido aquí.
4. **Última revalidación exitosa de la tabla pública** — cuándo fue la
   última vez que `/tabla-posiciones` se actualizó de verdad (no la hora en
   que alguien la visitó). Cambia automáticamente cada vez que cargas un
   resultado, marcas clasificados o campeón/finalistas, o validas un pago.
5. **Último keep-alive registrado** — confirma que la tarea programada
   contra la pausa de Supabase sigue corriendo (ver `docs/despliegue.md`,
   sección "Keep-alive contra la pausa de Supabase"). Más de 2 días de
   antigüedad es señal de revisar **Vercel → Settings → Cron Jobs**.
6. **Variables de entorno críticas** — presente/ausente para cada una
   (base de datos, autenticación, administradores, zona horaria, URL
   pública). Nunca muestra el valor, solo si está bien configurada. Si algo
   aparece "Ausente o incoherente" en producción, algo está mal en Vercel →
   Settings → Environment Variables — pero si la app está sirviendo
   páginas, es porque el arranque ya lo validó (una configuración crítica
   rota impide que el servidor arranque, no solo que esta página lo avise).

No requiere ninguna acción manual periódica: entra cuando quieras un
diagnóstico rápido, no como rutina obligatoria.
