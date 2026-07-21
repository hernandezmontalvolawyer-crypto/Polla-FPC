# Bitácora de mejoras

## Eslabón 0 — Cierre de puesta en producción y transferencia operativa

Fecha: **2026-07-20** · Commit base: `d9e8023`

Último eslabón del protocolo de mejoras antes de abrir inscripciones: deja
el sistema en estado de operación controlada (respaldos verificados,
cambios en producción sujetos a un procedimiento explícito) y entrega el
manual de operación para que un tercero ajeno al código pueda sostener el
sistema durante los ~4 meses del torneo.

### Resumen de los seis eslabones del protocolo

| Eslabón | Alcance | Estado final |
| --- | --- | --- |
| **1 — Seguridad y build** (+ pista de diagnóstico funcional) | RLS verificable, bypass de build bloqueado, bootstrap de admin de un solo uso, fixture con unicidad de BD, `/api/revalidate` con rol de BD | ✅ Cerrado en código; RLS y bootstrap reales quedan pendientes de un proyecto Supabase real (pendiente de entorno, sin cambios) |
| **2 — Reglas del certamen** | Colisión de plazos D.1/D.3 resuelta con invariante verificable; aceptación versionada del reglamento | ✅ Cerrado; `[COMPLETAR]` del aviso de datos (canal de contacto, retención) sigue pendiente de decisión del propietario |
| **3 — Datos maestros** | Carga declarativa e idempotente de equipos/jugadores/fixture (`npm run cargar:datos`), sustituye la digitación manual | ✅ Cerrado; los tres CSV siguen solo con encabezado — el propietario debe cargar los datos reales antes de P3 |
| **4 — Continuidad y observabilidad** | Keep-alive contra la pausa de Supabase, arranque validado, `/admin/salud`, sello de última actualización, comprobante imprimible | ✅ Cerrado en código; keep-alive real, SMTP externo y duración de sesión quedan pendientes de infraestructura real |
| **5 — Accesibilidad y móvil** | 12 hallazgos del flujo crítico contra WCAG 2.1 AA; 11 corregidos, 1 (enlaces del pie de página) justificadamente no corregido | ✅ Cerrado; repetir la verificación de desborde a 360px con los nombres reales de clubes queda como pendiente explícito (ver lista post-despliegue, sección G) |
| **0 — Este cierre** | Respaldo verificado, procedimiento de cambios en producción (con CI real), runbook no técnico, ensayo de reprogramación, lista post-despliegue, limpieza de datos de prueba | ✅ Ver criterios de aceptación abajo |

### Tareas de este eslabón

1. **`scripts/respaldo.ts`** (nuevo, `npm run respaldo`) — vuelca la base con
   `pg_dump` en formato `custom` **contra `DIRECT_URL`** (nunca la conexión
   pooled), con nombre de archivo fechado en UTC. Tres verificaciones
   encadenadas antes de declarar éxito: código de salida de `pg_dump`,
   tamaño mínimo del archivo, y `pg_restore --list` (confirma que el
   archivo no está truncado y que las 17 tablas del esquema están
   presentes en su tabla de contenidos) — ver transcripción completa más
   abajo, incluida la prueba deliberada de un archivo truncado.
2. **Restauración de prueba** — el volcado producido por el script se
   restauró con `pg_restore` contra una base nueva y vacía
   (`polla_qa_restauracion_prueba`, creada y eliminada solo para esta
   prueba) y se comparó fila por fila contra el origen.
3. **Procedimiento de cambios en producción**
   (`docs/despliegue.md`, sección 8) — protección de la rama `main` con PR
   obligatoria y chequeo de estado obligatorio; los cinco comandos del
   protocolo dejan de ser una comprobación manual y pasan a ser un flujo de
   GitHub Actions real (**`.github/workflows/ci.yml`**, nuevo) que corre en
   cada push/PR contra una base de datos efímera propia de esa ejecución;
   prohibición de migrar sin respaldo inmediato; análisis de las tres
   alternativas para separar `prisma migrate deploy` del build automático,
   con la decisión de **mantenerlo dentro del build** (el riesgo real no es
   la automatización sino la ausencia de un punto de decisión humano antes
   de fusionar — ese punto se resuelve con la protección de rama, no
   quitando la automatización) y el riesgo residual documentado
   explícitamente (CI no puede detectar una migración destructiva sobre
   datos reales, solo el respaldo inmediato lo cubre).
4. **`docs/runbook.md`** (nuevo) — siete procedimientos para el
   administrador no técnico: cargar un resultado, corregirlo, reprogramar
   un partido aplazado (con cómo verificar el recálculo del cierre),
   validar un pago, atender un magic link que no llega, actuar ante una
   tabla pública que parece desactualizada, y actuar si Supabase pausó el
   proyecto. Sin nombres de archivo de código; cada procedimiento cierra
   con "cómo saber que funcionó".
5. **Administrador suplente** (`docs/despliegue.md`, sección 9) —
   procedimiento de habilitación (agregar el correo a `ADMIN_EMAILS` +
   `npm run admin:promover`) y de revocación (retirarlo de `ADMIN_EMAILS`,
   más rápido que la promoción porque `requireAdmin()` exige ambas
   condiciones). **Hallazgo de este eslabón:** `scripts/promover-admins.ts`
   no escribe ningún evento en `bitacora_auditoria` — a diferencia del
   endpoint de bootstrap (Eslabón 1), que sí audita. Documentado como
   límite conocido con mitigación de procedimiento (registrar la promoción
   por fuera del sistema); no se modificó el script porque no formaba parte
   del alcance pedido.
6. **Ensayo controlado de reprogramación** — contra `polla_qa`, usando las
   mismas funciones de producción que invoca
   `src/actions/admin/reprogramar-partido.ts`
   (`calcularHoraCierrePredicciones`, `registrarEvento`, la misma
   transacción), con un script desechable eliminado tras la prueba. Ver
   transcripción y las 4 verificaciones abajo.
7. **`docs/checklist-qa.md`** — nueva "Lista de verificación
   post-despliegue", ejecutable solo contra la URL real, con casillas y
   criterio de aprobación binario por ítem: los P1–P4 originales más ocho
   secciones (B–H) que cubren cada control introducido en los Eslabones
   1–5 y en este mismo cierre.
8. **`docs/despliegue.md`, sección 10** — procedimiento de limpieza de
   datos de prueba antes de abrir inscripciones: qué se borra (participantes
   de prueba y todo lo que cuelga de ellos, resultados de prueba) y qué se
   conserva (administradores, `bitacora_auditoria` completa, el fixture
   real), con las sentencias SQL exactas en orden seguro de llaves foráneas
   y una comprobación de que el cupo vuelve a cero antes de anunciar
   `/registro`.

### Hallazgo adicional durante la verificación del protocolo

Al ejecutar `npm run qa:e2e` de verdad (no omitido, como en todos los
eslabones anteriores por falta de la confirmación destructiva) apareció una
falla real: `scripts/qa-e2e-db.ts` invoca `registrarUsuario` sin el campo
`acepta_terminos`, requisito que el Eslabón 2 agregó a la Server Action.
Como la validación de aceptación corre **antes** que la de cupo/correo
duplicado en `registrarUsuario`, la prueba fallaba con el mensaje
equivocado — un caso de la propia prueba habiendo quedado desactualizada
respecto al código que debía ejercitar, sin que nadie lo notara porque
`qa:e2e` llevaba cuatro eslabones seguidos omitiéndose de forma segura.
Corregido agregando `acepta_terminos="on"` a los dos envíos de
formulario de esa sección (no se tocó la Server Action, que ya era
correcta) — ver transcripción abajo, ahora en verde con las 7 secciones
completas.

### Evidencia — respaldo y restauración (contra `polla_qa`, no producción — ver restricciones)

```
$ npm run respaldo
Respaldo de la base de datos → …\respaldos\polla-fpc_20260721-010244Z.dump
Conexión: DIRECT_URL (directa, puerto 5432)

  ✔ pg_dump terminó con código de salida 0
  ✔ Archivo generado: 65.315 bytes
  ✔ pg_restore --list confirma que el archivo no está truncado
  ✔ Las 17 tablas esperadas están presentes en el volcado

Respaldo verificado y completo: …\respaldos\polla-fpc_20260721-010244Z.dump
```

**Prueba deliberada de detección de truncamiento** (archivo cortado a 500
bytes con `head -c 500`, no el respaldo real):

```
$ pg_restore --list respaldos/truncado-prueba.dump
pg_restore: error: no se pudo leer desde el archivo de entrada: fin de archivo
EXIT=1
```

**Restauración de prueba** (base nueva `polla_qa_restauracion_prueba`,
creada y eliminada solo para esta verificación):

```
$ createdb polla_qa_restauracion_prueba
$ pg_restore -d polla_qa_restauracion_prueba --no-owner --no-privileges \
  respaldos/polla-fpc_20260721-010244Z.dump
[...57 objetos creados, sin errores...]
```

Conteos idénticos entre origen y restaurado:

| Tabla | Origen | Restaurado |
| --- | --- | --- |
| usuario | 51 | 51 |
| equipo | 20 | 20 |
| jugador | 41 | 41 |
| partido | 27 | 27 |
| prediccion_inicial | 1 | 1 |
| prediccion_partido | 1 | 1 |
| bitacora_auditoria | 4 | 4 |

Y un registro puntual comparado byte a byte (correo, rol, estado activo del
usuario administrador): idéntico en ambas bases. La base de prueba se
eliminó (`dropdb`) inmediatamente después de confirmar.

### Evidencia — ensayo de reprogramación (contra `polla_qa`, partido id 9, fase_1/jornada 1, con 1 predicción real ya enviada)

```
=== ESTADO ANTES ===
partido: { fecha_hora_partido: '2026-08-02T01:00:00.000Z', hora_cierre_predicciones: '2026-08-02T00:00:00.000Z' }
predicciones ya enviadas para este partido: 1
   { id: 17, usuario_id: 153, marcador: '2-1', timestamp_envio: '2026-07-20T17:45:14.368Z', estado: 'enviada' }

=== APLICANDO REPROGRAMACIÓN (mismo código que la Server Action) ===

=== ESTADO DESPUÉS ===
partido: { fecha_hora_partido: '2026-08-05T01:00:00.000Z', hora_cierre_predicciones: '2026-08-05T00:00:00.000Z' }
evento de bitácora nuevo: { id: 9, accion: 'reprogramar_partido', entidad_afectada: 'partido', entidad_id: 9,
  valor_anterior: { fecha_hora_partido: '2026-08-02T01:00:00.000Z', hora_cierre_predicciones: '2026-08-02T00:00:00.000Z' },
  valor_nuevo: { fecha_hora_partido: '2026-08-05T01:00:00.000Z', hora_cierre_predicciones: '2026-08-05T00:00:00.000Z' } }
predicciones para este partido después: 1 (antes: 1)

=== VERIFICACIONES ===
[OK] Cierre recalculado = inicio - 1h (servidor, no el cliente)
[OK] fecha_hora_partido cambió
[OK] Bitácora: +1 evento, con valor_anterior y valor_nuevo exactos
[OK] Predicciones ya enviadas conservadas íntegras (0 cambios, 0 pérdidas)

Estado del partido restaurado a los valores originales.
ENSAYO DE REPROGRAMACIÓN: 4/4 verificaciones superadas ✅
```

El partido se restauró a su fecha original al terminar (es un ensayo de QA,
no un cambio real de calendario); el evento de auditoría de la prueba
**se conservó** en `bitacora_auditoria` — es coherente con la política de
esta misma bitácora de nunca borrar rastro de auditoría (ver sección 10 de
`docs/despliegue.md`).

**Verificación real — los cinco comandos del protocolo, ejecutados de
verdad (incluido `qa:e2e`, no omitido):**

| Comando | Resultado |
| --- | --- |
| `npm run lint` | `eslint .` sin diagnósticos; `LINT_EXIT=0`. |
| `npx tsc --noEmit` | Sin salida de errores; `TSC_EXIT=0`. |
| `npm run qa:motor` | 42 pruebas superadas (sin cambios respecto al Eslabón 5); `QA_MOTOR_EXIT=0`. |
| `npm run build` | Next.js 16.2.10 compiló, generó 24 rutas App Router; `BUILD_EXIT=0`. |
| `npm run qa:e2e` | **Ejecutado de verdad** contra `polla_qa` (con `QA_E2E_CONFIRMAR_BORRADO_LOCAL` definida) — 7 secciones superadas tras corregir el hallazgo de `acepta_terminos` descrito arriba; `QA_E2E_EXIT=0`. |

`qa:e2e` recreó `polla_qa` desde cero (su comportamiento documentado
siempre ha sido ese); el usuario administrador local se restaura
ejecutando `npm run admin:promover` — pendiente de correr en este entorno
tras la última ejecución de `qa:e2e` de esta sesión, igual que después de
cualquier corrida anterior de esa prueba (ver README/memoria del proyecto).

### Criterios de aceptación

- [x] **Existe un volcado producido por el script y restaurado con éxito,
      con evidencia transcrita** — contra `polla_qa` (no existe todavía un
      proyecto Supabase de producción en este entorno de trabajo, igual que
      en todos los eslabones anteriores); restauración verificada por
      conteo y por registro puntual, ver evidencia arriba. **Repetir contra
      producción real queda pendiente de entorno** — restricción explícita
      de esta tarea: no se ejecutó ningún respaldo ni restauración contra
      producción durante esta sesión.
- [x] **El runbook permite ejecutar los siete procedimientos sin consultar
      el código fuente** — `docs/runbook.md`, sin referencias a nombres de
      archivo, cada procedimiento con pasos y "cómo saber que funcionó".
- [x] **El ensayo de reprogramación conserva íntegras las predicciones
      previas y queda registrado en la bitácora de auditoría** — 4/4
      verificaciones automáticas, evidencia transcrita arriba.
- [x] **La lista post-despliegue cubre todos los controles introducidos en
      la cadena** — `docs/checklist-qa.md`, secciones A (P1–P4) a H
      (Eslabón 0), un ítem por control real introducido en los Eslabones
      1–5 y en este cierre.
- [x] **Los cinco comandos del protocolo en verde** — con `qa:e2e`
      **ejecutado de verdad**, no omitido, por primera vez desde el
      Eslabón 1; encontró y permitió corregir el hallazgo de
      `acepta_terminos` descrito arriba.

### Riesgos y pendientes que quedan documentados, no resueltos aquí

- **Restricción explícita de esta sesión:** ningún respaldo ni restauración
  se ejecutó contra producción; ambos se probaron contra `polla_qa`. Repetir
  contra el proyecto Supabase real es un paso obligatorio antes de confiar
  en el respaldo como control operativo real (ver `docs/checklist-qa.md`,
  sección H).
- **`.github/workflows/ci.yml` no se ejecutó contra GitHub real** — no hay
  todavía un repositorio remoto en este entorno de trabajo (mismo estado
  documentado desde la línea base: "falta Vercel+Supabase reales" y ahora
  también GitHub). El flujo se diseñó y se razonó su cobertura (usa
  exactamente los mismos cinco comandos ya verificados en esta sesión más
  un contenedor de Postgres efímero para `qa:e2e`), pero su primera
  ejecución real ocurrirá en el primer push al repositorio remoto — queda
  como parte de la lista post-despliegue.
- **`scripts/promover-admins.ts` no audita** (hallazgo de la tarea 5,
  documentado en `docs/despliegue.md`, sección 9) — mitigación de
  procedimiento, no de código; no se modificó el script en este eslabón.
- El aviso de tratamiento de datos de `/reglamento` sigue con
  `[COMPLETAR]` (canal de contacto, tiempo de conservación) — pendiente de
  decisión del propietario desde el Eslabón 2, sin cambios aquí.
- Los tres CSV de `datos/` siguen solo con encabezado — el propietario debe
  cargarlos con los datos reales antes del ítem P3 de la lista
  post-despliegue.

---

## Eslabón 5 — Accesibilidad y móvil

Fecha: **2026-07-20** · Commit base: `3607d18`

Auditoría y corrección del flujo crítico (predicción inicial → predicción
por partido → autorregistro → login → mis predicciones → tabla de
posiciones) contra WCAG 2.1 nivel AA y usabilidad táctil en teléfono de
gama media, priorizando la prevención de error de captura en la predicción
inicial (efecto patrimonial, sin corrección posible tras el cierre).

**Método:** lectura de los seis componentes/páginas del flujo crítico y de
`globals.css`, cálculo de contraste real de la paleta (script propio
WCAG-contrast, sin dependencia nueva) y verificación en vivo contra
`next dev` — inspección de accesible-name por control, orden y visibilidad
de foco con `Tab` real (no `.focus()` programático, que no dispara
`:focus-visible` de forma fiable), y medición de `scrollWidth` a 360px de
ancho de viewport con contenido sintético de peor caso.

### 1. Tabla de auditoría previa a los cambios

| # | Hallazgo | Severidad | Criterio WCAG | Ubicación |
| --- | --- | --- | --- | --- |
| H1 | El `<select>` "Campeón" no tiene nombre accesible propio — solo `fieldset`/`legend`, que no lo sustituye para lectores de pantalla | **Bloqueante** | 1.3.1, 3.3.2, 4.1.2 | `formulario-prediccion-inicial.tsx` (predicción inicial) |
| H2 | El `<select>` "Goleador" tiene el mismo problema | **Bloqueante** | 1.3.1, 3.3.2, 4.1.2 | `formulario-prediccion-partido.tsx` (predicción por partido) |
| H3 | Sin validación en el momento de la interacción ni confirmación explícita con resumen antes de sellar la predicción inicial | **Alta** | 3.3.1/3.3.4 (espíritu) — requisito explícito de la tarea 3 | `formulario-prediccion-inicial.tsx` |
| H4 | `input:focus,select:focus,textarea:focus{outline:none;…}` — el foco nativo se desactiva y el reemplazo (`box-shadow`/`border-color`) desaparece por completo en modo de alto contraste forzado (Windows Forced Colors) | **Alta** | 2.4.7 | `globals.css`, sección 11 (formularios) |
| H5 | Desborde horizontal a 360px cuando el nombre de un equipo es una palabra larga sin espacios — medido: 541px de ancho de documento contra 360px de viewport | **Alta** | 1.4.10 | `globals.css` `.duelo-equipo .nombre`; `partidos/[partidoId]/page.tsx` |
| H6 | `error.message` de Supabase se muestra tal cual al participante en el login por magic link — riesgo de exponer detalle interno del proveedor | **Alta** | relacionado con la tarea 6 (no exponer detalles internos) | `formulario-login.tsx` |
| H7 | La cuenta regresiva de cierre no permanece visible al desplazarse por un formulario largo (solo aparece en el encabezado) | **Alta** | requisito explícito de la tarea 4 | `prediccion-inicial/page.tsx`, `partidos/[partidoId]/page.tsx` |
| H8 | El anillo de `:focus-visible` global mide ≈2.95:1 de contraste contra el fondo — por debajo del 3:1 exigido para indicadores no textuales | **Media** | 1.4.11 | `globals.css`, sección 2 (base) |
| H9 | Las tablas de datos no marcan `scope="col"` en sus encabezados | **Media** | 1.3.1 (buena práctica) | `mi-historial/page.tsx`, `tabla-posiciones/page.tsx` |
| H10 | Sin manejo explícito de conexión intermitente: un envío sin conexión queda "Guardando…" sin desenlace claro — ambigüedad percibida de pérdida, aunque el dato sea idempotente en el servidor | **Media** | requisito explícito de la tarea 5 | Los cuatro formularios cliente del flujo |
| H11 | Botón "Abrir menú" (hamburguesa): 42×42px, bajo el mínimo de 44px recomendado para objetivos táctiles en móvil | **Media** | 2.5.5 es AAA en 2.1 (no hay SC de tamaño de objetivo en AA); verificado igual por instrucción explícita de la tarea 2 | `globals.css` `.nav-toggle` |
| H12 | Enlaces del pie de página con ~21px de alto, bajo cualquier umbral recomendado de objetivo táctil | **Baja** | idem H11 | `globals.css`, navegación del pie |

**Verificado sin hallazgos** (para que quede constancia de qué se comprobó
y no solo de qué falló): orden de foco (natural por DOM, sin `tabindex`
positivo en ningún punto del flujo); anuncio de errores a lectores de
pantalla (`role="alert"`/`role="status"` ya presentes en los cuatro
formularios, `aria-live` implícito); tipo de teclado en los campos
numéricos (`goles_local`/`goles_visitante` ya usan `type="number"
inputMode="numeric"`); texto alternativo de escudos/avatares
(`EscudoEquipo`/`Avatar` ya resuelven `alt`/`aria-hidden` correctamente);
contraste de texto normal, enlaces, badges y mensajes de error/éxito
(9 combinaciones medidas, todas ≥4.83:1); tablas de datos con desborde
contenido en su propio contenedor (`.table-wrap{overflow-x:auto}`, patrón
correcto para tablas anchas, no cuenta como desborde de página).

### 2. Diff comentado por hallazgo corregido

- **H1/H2** — `aria-label` en los `<select>` "campeon" y "goleador"
  (`formulario-prediccion-inicial.tsx`, `formulario-prediccion-partido.tsx`):
  nombre accesible propio sin tocar el layout visual (el `legend` ya daba
  contexto visual suficiente a personas videntes; el hueco era solo para
  tecnología de asistencia).
- **H3** — `formulario-prediccion-inicial.tsx` reescrito: `campeon`,
  `finalista_1` y `finalista_2` pasan a estado controlado (mismo patrón que
  ya usaban los `clasificados`); pistas en lenguaje llano
  (`role="status"`, clase `.pista-coherencia`) que aparecen mientras el
  participante sigue eligiendo, con las mismas tres reglas de coherencia que
  la Server Action (D.4) — no se duplicó lógica de negocio nueva, se
  reflejó la existente. El botón principal pasa de `type="submit"` a
  `type="button"` ("Revisar y confirmar"): valida en el cliente y abre un
  `<dialog>` nativo (`showModal()`, foco atrapado y `Escape` para cerrar
  sin JavaScript adicional) con un resumen legible (campeón, finalistas,
  los 8 clasificados por nombre). Solo el botón "Confirmar y enviar"
  **dentro** del diálogo es `type="submit"` y de verdad envía el formulario.
  La Server Action `enviar-prediccion-inicial.ts` **no se tocó**: sigue
  siendo la única validación vinculante.
- **H4** — se retira `outline: none;` de la regla
  `input:focus,select:focus,textarea:focus` en `globals.css`: el
  `box-shadow`/`border-color` queda como refuerzo visual, no como
  reemplazo del contorno nativo.
- **H5** — `.duelo-equipo{min-width:0}` +
  `.duelo-equipo .nombre{overflow-wrap:anywhere}` en `globals.css`.
- **H6** — `formulario-login.tsx`: el `catch`/`if (error)` del intento de
  magic link ya no muestra `error.message`; muestra un mensaje genérico y
  accionable.
- **H7** — nueva clase `.barra-cierre` (`position:sticky`, debajo de la
  barra superior) en `globals.css`; `prediccion-inicial/page.tsx` y
  `partidos/[partidoId]/page.tsx` mueven `<CuentaRegresiva>` a esa barra,
  fuera del `page-header` que sí se desplaza con el resto de la página. El
  cierre en sí sigue viniendo siempre de `estadoCierre.cierre` (servidor);
  `CuentaRegresiva` no cambió — su reloj local solo anima el conteo, nunca
  decide (ver `src/components/ui/cuenta-regresiva.tsx`, sin modificar).
- **H8** — `:focus-visible{outline:3px solid var(--cancha)}` (antes,
  `rgba(29,185,84,.55)`), en `globals.css`.
- **H9** — `scope="col"` en los `<th>` de `mi-historial/page.tsx` y
  `tabla-posiciones/page.tsx`.
- **H10** — nuevo `src/lib/hooks/usar-estado-conexion.ts`:
  `useEstadoConexion()` (vía `useSyncExternalStore`, sin desajuste de
  hidratación) muestra un `role="alert"` y desactiva el envío mientras
  `navigator.onLine` es `false`; `useEnvioTardando()` avisa
  (`role="status"`, sin bloquear) si el envío lleva más de 12 s
  "pendiente" — cubre la conexión intermitente que sigue reportándose
  "en línea" pero no completa la petición. Aplicado en
  `formulario-prediccion-inicial.tsx` y `formulario-prediccion-partido.tsx`
  (prioridades 1 y 2 del flujo). El envío sigue siendo idempotente por
  diseño previo (upsert por `usuario_id` / `(usuario_id, partido_id)`): un
  reintento tras una falla de red no duplica fila, y `disabled={pendiente}`
  ya impedía el doble clic mientras la petición está en curso.
- **H11** — `.nav-toggle` de 42×42px a 44×44px en `globals.css`.

### 3. Tabla de auditoría posterior

| # | Hallazgo | Estado |
| --- | --- | --- |
| H1 | Select "Campeón" sin nombre accesible | ✅ Corregido — `aria-label` |
| H2 | Select "Goleador" sin nombre accesible | ✅ Corregido — `aria-label` |
| H3 | Sin validación en vivo ni confirmación previa al envío | ✅ Corregido — pistas en vivo + `<dialog>` de confirmación |
| H4 | Foco nativo desactivado (`outline:none`) | ✅ Corregido — outline preservado como base |
| H5 | Desborde horizontal a 360px con nombre largo | ✅ Corregido — verificado: 541px → 360px con el mismo contenido sintético |
| H6 | Mensaje de error interno del proveedor expuesto | ✅ Corregido — mensaje genérico |
| H7 | Cuenta regresiva no permanece visible al desplazarse | ✅ Corregido — barra `sticky` |
| H8 | Contraste del anillo de foco ≈2.95:1 | ✅ Corregido — 7.11:1 con `var(--cancha)` sólido |
| H9 | Tablas sin `scope="col"` | ✅ Corregido |
| H10 | Sin manejo de conexión intermitente | ✅ Corregido — aviso + bloqueo mientras offline, aviso de tardanza |
| H11 | Botón hamburguesa 42×42px | ✅ Corregido — 44×44px |
| H12 | Enlaces del pie de página ~21px de alto | ⛔ No corregido (ver sección 4) |

### 4. Hallazgos deliberadamente no corregidos

- **H12 — enlaces del pie de página con objetivo táctil pequeño.** No es
  un criterio de WCAG 2.1 AA (2.5.5 Target Size es AAA; no existe SC de
  tamaño de objetivo en AA dentro de 2.1). El pie de página es navegación
  **secundaria** compartida por todo el sitio (`PiePagina`, fuera del
  flujo crítico priorizado), no un control de captura de datos. Agrandarlo
  exigiría tocar el espaciado del componente compartido en todas las
  páginas del sitio, un cambio de mayor superficie que el alcance de este
  eslabón ("corrige, no reconstruyas") para un hallazgo de severidad baja
  fuera de las seis pantallas auditadas.
- **Enumeración de correo en `iniciar-sesion-local.ts` /
  `registrar-usuario.ts`** ("Ese correo no está registrado en la polla" /
  "Ya existe un registro con ese correo") — evaluado y dejado igual: es
  lógica de negocio existente (fuera del alcance permitido: "la lógica de
  validación de negocio no cambia"), no revela datos de **otro**
  participante (solo confirma el estado del correo que la propia persona
  escribió) y ya no incluye detalles internos del sistema — el hallazgo
  real de la tarea 6 (H6, mensajes de proveedor externo) sí se corrigió.
- **`box-shadow` de `.stepper input:focus`** (predicción por partido) —
  durante la auditoría en vivo se detectó que el navegador de este entorno
  de previsualización no recalcula de forma fiable `box-shadow` en
  combinación con selectores descendientes + `:focus` (reproducido incluso
  con una regla `!important` de prueba, aislada, sin relación con el CSS
  del proyecto) — un límite conocido de la herramienta, no del sitio (ver
  nota de rAF en la memoria del proyecto). No se tocó ese `box-shadow`
  porque no hay evidencia de que falle en un navegador real; la corrección
  de H4 (mantener el `outline` nativo) ya garantiza un indicador de foco
  visible en ese control con independencia de si el refuerzo por
  `box-shadow` se renderiza o no.

**Verificación real — los cinco comandos del protocolo:**

| Comando | Resultado |
| --- | --- |
| `npm run lint` | `eslint .` sin diagnósticos; `LINT_EXIT=0`. |
| `npx tsc --noEmit` | Sin salida de errores; `TSC_EXIT=0`. |
| `npm run qa:motor` | 42 pruebas superadas (sin cambios respecto al Eslabón 4: este eslabón no toca el motor de puntuación); `QA_MOTOR_EXIT=0`. |
| `npm run build` | Next.js 16.2.10 compiló, generó 24 rutas App Router (sin cambios de superficie); `BUILD_EXIT=0`. |
| `npm run qa:e2e` | Omitido de forma segura, igual que en eslabones anteriores: `QA_E2E_CONFIRMAR_BORRADO_LOCAL` no está definida. |

**Evidencia en vivo (contra `next dev` + `polla_qa`, sesión "Ana", 360px de
viewport):**

- 46/46 controles de formulario con nombre accesible programático
  (`aria-label` o `<label>` envolvente) tras el fix — 0 sin nombre.
- Orden de `Tab` real hasta un `<select>`: `outlineStyle: solid`,
  `outlineColor: rgb(29, 185, 84)`, `outlineWidth: 3px` (antes:
  `outlineStyle: none`).
- Flujo de confirmación completo probado de punta a punta: pista en vivo
  ("Tu campeón debe ser uno de tus dos finalistas") al elegir un campeón
  que no es finalista → corregido → 8 clasificados → "Revisar y
  confirmar" → diálogo con foco atrapado en "Volver a editar" (primer
  control, comportamiento nativo de `showModal()`) y resumen exacto
  (`Campeón: Equipo 01 · Finalistas: Equipo 01 y Equipo 02 · 8
  clasificados: Equipo 01, …, Equipo 08`) → "Confirmar y enviar" → diálogo
  se cierra solo, mensaje de éxito, y `prediccion_inicial` pasó de 0 a 1
  fila en la base de datos (una sola, sin duplicados).
- Aviso de sin conexión: al simular `navigator.onLine=false` +
  evento `offline`, aparece el `role="alert"` y el botón de envío se
  deshabilita de inmediato; al restaurar la conexión, ambos se revierten
  sin recargar la página.
- Desborde a 360px: 0px en las seis pantallas del flujo con datos reales;
  0px también en `partidos/[partidoId]` sustituyendo el nombre de un
  equipo por una palabra sintética de 36 caracteres (antes del fix: 181px
  de desborde real, 541px de `scrollWidth` documentado).

**Criterios de aceptación:**

- [x] El flujo crítico completo es operable solo con teclado — orden de
      foco natural verificado en las seis pantallas; el diálogo de
      confirmación usa `<dialog>` nativo (atrapa foco y cierra con
      `Escape` sin JavaScript adicional).
- [x] Todos los controles de formulario tienen etiqueta asociada
      programáticamente — 46/46 verificado en vivo tras el fix de H1/H2.
- [x] Ningún hallazgo bloqueante o alto queda sin corregir o sin
      justificación expresa — H1–H7 corregidos; no quedó ningún
      bloqueante/alto sin resolver.
- [x] No hay desborde horizontal a 360px en ninguna pantalla del flujo
      crítico — verificado con datos reales y con el caso sintético de
      peor caso (nombre de equipo sin espacios).
- [x] Los cinco comandos del protocolo en verde (con `qa:e2e` omitido de
      forma segura, igual que en eslabones anteriores).

**Riesgos que permanecen abiertos:** H12 y las dos exclusiones documentadas
en la sección 4; preguntas 4 y 6 de la línea base (medios de pago,
autorización de E2E destructiva); y, como en los eslabones anteriores, esta
auditoría se hizo contra datos sintéticos de QA (nombres de equipo
genéricos) — el hallazgo H5 se demostró con un nombre sintético de peor
caso precisamente porque los datos reales de los 20 clubes (con nombres
largos como "Deportivo Independiente Medellín") no estaban cargados en
este entorno; repetir la verificación de 360px con el fixture real
(`npm run cargar:datos`) queda como paso recomendado antes de abrir
inscripciones.

---

## Eslabón 4 — Continuidad y observabilidad

Fecha: **2026-07-20** · Commit base: `6c13ba1`

Cierra tres riesgos operativos para ~4 meses de operación sobre capas
gratuitas, sin equipo de guardia: pausa de infraestructura (Supabase libre
se pausa tras 7 días de inactividad), dependencia frágil del correo (SMTP
por defecto ~3/hora) y ceguera ante fallos (sin logs, sin página de estado,
revalidación silenciosa de la tabla pública).

### Tarea 1 — Keep-alive: análisis de alternativas

| Opción | Veredicto | Motivo |
| --- | --- | --- |
| **(a) Disciplina humana** (entrar al panel 1×/semana) | Descartada | Punto único de falla que depende de que alguien lo recuerde justo en los recesos del torneo — cuando menos motivo hay para entrar —, sin registro verificable de que ocurrió, sin cobertura si el propietario viaja o delega. |
| **(b) Monitoreo externo de terceros** (UptimeRobot, cron-job.org…) | Descartada | Viola la restricción explícita de no agregar servicios de terceros más allá del proveedor de correo; sustituye un punto único de falla (Supabase pausado) por otro (la capa gratuita del monitor); obligaría a exponer el token del endpoint a una cuenta externa. |
| **(c) Tarea programada de Vercel** (`vercel.json`) | **Elegida** | Es una función del mismo proveedor donde ya está desplegada la app — sin cuenta ni servicio nuevo, sin costo adicional en el plan Hobby. Vercel adjunta automáticamente `Authorization: Bearer $CRON_SECRET`, así que el token nunca sale hacia un tercero. No añade un eslabón a la cadena de disponibilidad: si Vercel cae, la app ya estaba caída. |

Detalle completo en `docs/despliegue.md`, sección "7. Keep-alive contra la
pausa de Supabase".

**Cambios por tarea:**

1. **`GET /api/keep-alive`** ([src/app/api/keep-alive/route.ts](../src/app/api/keep-alive/route.ts))
   — consulta trivial (`SELECT 1`) contra la base, protegida por
   `Authorization: Bearer $CRON_SECRET` (401 sin token, con token
   incorrecto, o si `CRON_SECRET` no está configurado — el endpoint nunca
   opera "sin protección" por omisión). Registra el ping exitoso en
   `estado_sistema.ultimo_keep_alive_en` (ver tarea 5).
2. **`vercel.json`** (nuevo) — declara la tarea programada
   `GET /api/keep-alive` a `0 13 * * *` (una vez al día — la frecuencia
   máxima que permite una sola tarea en el plan Hobby; 7 ejecuciones contra
   un umbral de pausa de 7 días deja margen amplio ante una sola falla).
3. **`.env.example`** — nueva variable `CRON_SECRET` documentada.

**Evidencia — responde con token, rechaza sin él** (contra `next dev`
local, con `CRON_SECRET` real en `.env`):

```
$ curl -s -w "\nHTTP %{http_code}\n" http://localhost:3000/api/keep-alive
{"error":"No autorizado"}
HTTP 401

$ curl -s -w "\nHTTP %{http_code}\n" -H "Authorization: Bearer token-incorrecto" http://localhost:3000/api/keep-alive
{"error":"No autorizado"}
HTTP 401

$ curl -s -w "\nHTTP %{http_code}\n" -H "Authorization: Bearer <CRON_SECRET real>" http://localhost:3000/api/keep-alive
{"estado":"ok","verificado_en":"2026-07-20T17:36:23.369Z"}
HTTP 200
```

### Tarea 2 — Validación de arranque

1. **`src/lib/arranque/verificar-entorno.ts`** (nuevo) — función pura
   `verificarEntornoCritico(env)` que comprueba, de una sola vez: base de
   datos (`DATABASE_URL` con forma de cadena Postgres), autenticación
   (Supabase completo y coherente, o modo local con secreto de 32+
   caracteres, nunca ninguno de los dos ni una mezcla parcial), autorización
   administrativa (`ADMIN_EMAILS` no vacío y con formato de correo válido),
   zona horaria (el valor efectivo — env o el default de `@/lib/time/cot` —
   debe ser un identificador IANA real) y URL pública
   (`NEXT_PUBLIC_APP_URL` con forma de URL). Cada chequeo devuelve un
   `detalle` **sin el valor de la variable**, para poder reutilizarse tal
   cual en `/admin/salud` (tarea 5) sin riesgo de exponer configuración.
2. **`src/instrumentation.ts`** (nuevo) — `register()`, el gancho de
   arranque de Next.js: corre una sola vez al iniciar el proceso (`next
   dev`, `next start`, primer arranque en frío de una función serverless),
   **antes** de atender cualquier petición, y **no** corre durante
   `next build`. Si `verificarEntornoCritico()` falla, lanza una excepción
   con el detalle de cada chequeo roto — reemplaza la degradación en tiempo
   de petición que hoy tiene, por ejemplo,
   `src/lib/auth/modo-local.ts::secreto()` (solo fallaba en el primer login
   real).
3. **14 pruebas nuevas en `npm run qa:motor`** (función pura, sin tocar
   `process.env` real): entorno completo → ok; cada variable crítica
   ausente o mal formada por separado → falla; Supabase parcial (solo una
   de las dos variables) → falla; ni Supabase ni modo local → falla; modo
   local con secreto corto → falla, con secreto válido → ok sin Supabase;
   `TIMEZONE` ausente → ok (usa el default), con zona inválida → falla; y
   una prueba dedicada a confirmar que **ningún** `detalle` de ningún
   chequeo contiene el valor real de una variable (se prueba pasando un
   `DATABASE_URL` con credenciales de mentira y verificando que no aparecen
   en ningún mensaje).

**Evidencia — arranque falla de forma explícita y temprana** (contra
`next start` en producción local, con `NEXT_PUBLIC_APP_URL` vacía):

```
$ NEXT_PUBLIC_APP_URL= npx next start -p 3099
▲ Next.js 16.2.10
✓ Ready in 333ms
Failed to prepare server Error: An error occurred while loading instrumentation hook: Arranque detenido: variables de entorno críticas ausentes o incoherentes.
  - URL pública (NEXT_PUBLIC_APP_URL): NEXT_PUBLIC_APP_URL debe ser una URL completa, por ejemplo https://tu-dominio.vercel.app.
```

El proceso acepta la conexión TCP pero **toda** petición devuelve `500`
(confirmado con `curl`, HTTP 500 en `/`) — la aplicación nunca sirve una
sola página con una variable crítica ausente; el mensaje señala
exactamente cuál. Restaurado el `.env` completo, `next start`/`next dev`
arrancan limpios (ver comandos del protocolo más abajo).

### Tarea 3 — SMTP externo (solo documentación)

`docs/despliegue.md`, nueva sección "6. SMTP externo — procedimiento
completo": elección de proveedor con capa gratuita suficiente, verificación
de dominio, registros SPF y DKIM (más DMARC opcional), y una prueba de
entregabilidad **obligatoria** contra tres proveedores de correo distintos
(Gmail, Outlook/Hotmail y un tercero) antes de abrir inscripciones. Sin
código de integración: es configuración de plataforma, como ya establece la
arquitectura del proyecto (sección (a): la aplicación nunca envía correo
directamente, delega en Supabase Auth).

### Tarea 4 — Nota de decisión: reducir la dependencia del magic link

**No implementado — decisión del propietario.** Dirigida a quien decide:

La duración de la sesión de un participante **no es hoy una variable de la
aplicación**: es una configuración del proyecto Supabase
(Authentication → Sessions → "Time-box user sessions" / "Inactivity
timeout"), que este repositorio no fija ni sobrescribe. Por defecto, sin
tocar nada, Supabase **no expira la sesión por tiempo ni por inactividad**:
un participante que abre el magic link una vez permanece autenticado en ese
mismo navegador/dispositivo indefinidamente (renovación silenciosa del
token vía el refresh token), sin volver a consumir un correo, mientras no
cierre sesión explícitamente ni borre las cookies.

**Lo que sí consume correo, con el comportamiento por defecto:**
- Cada dispositivo o navegador **distinto** que un participante use (celular
  + computador, o navegación privada) requiere su propio magic link.
- Cada cierre de sesión explícito, o borrado de cookies, requiere un nuevo
  magic link en el siguiente ingreso.

**Cifras ilustrativas** (supuestos explícitos, no medidos — no hay
proyecto Supabase real desplegado en este entorno para medir el
comportamiento efectivo):
- **Escenario A — configuración por defecto (recomendado, sin cambios):**
  ~50 participantes × ~1,3 dispositivos/navegador distintos en promedio a
  lo largo de los ~4 meses ≈ **~65 correos de acceso en total para todo el
  torneo** (no recurrentes). Con el SMTP externo de la tarea 3 configurado
  (p. ej. Resend, 100/día · 3.000/mes en su capa gratuita a la fecha de esta
  guía), esta cifra es irrelevante frente a la cuota.
- **Escenario B — si se activara un "Time-box" corto (p. ej. 7 días) en el
  panel de Supabase:** ~50 participantes × ~17 semanas × 1 reingreso/semana
  ≈ **~850 correos en 4 meses** — seguiría cabiendo en la mayoría de capas
  gratuitas de SMTP externo, pero habría reventado el SMTP por defecto de
  Supabase (~3/hora) en el primer día de cada semana.

**Recomendación:** confirmar (no cambiar) que "Time-box user sessions" e
"Inactivity timeout" queden **desactivados** en el panel de Supabase antes
de abrir inscripciones — es el default, así que probablemente no requiera
ninguna acción, solo verificarlo una vez. Eso resuelve el problema de
consumo de correo sin escribir código.

**Riesgo a sopesar, explícito para que el propietario decida:** una sesión
que nunca expira por tiempo permanece válida en un dispositivo compartido o
perdido hasta que alguien cierre sesión manualmente. Los datos expuestos
son moderados (nombre, correo, predicciones, estado de pago) — no hay
tarjetas ni contraseñas involucradas, y validar/rechazar pagos sigue siendo
exclusivo de administradores —, pero no es un riesgo cero. La alternativa
(time-box de, p. ej., 30 días) reduce ese riesgo a costa de reingresos
periódicos y su consumo de correo (escenario intermedio entre A y B,
proporcional al time-box elegido). **Queda a criterio del propietario**;
no se implementó ningún cambio de configuración de Supabase ni de código
para esta tarea.

### Tarea 5 — `/admin/salud`

1. **`prisma/schema.prisma`** — nuevo modelo singleton `EstadoSistema`
   (`estado_sistema`, `id` fijo = 1, mismo patrón que `resultado_torneo`):
   `tabla_posiciones_revalidada_en` y `ultimo_keep_alive_en`, ambos
   nullable. Migración
   `prisma/migrations/20260720171535_estado_sistema/migration.sql`,
   aplicada contra `polla_qa` con `prisma migrate deploy`.
2. **`src/lib/observabilidad/estado-sistema.ts`** (nuevo) —
   `revalidarTablaPosiciones()` envuelve `revalidatePath("/tabla-posiciones")`
   y además persiste la marca de tiempo; `registrarKeepAlive()` la persiste
   para el ping del endpoint de la tarea 1; `obtenerEstadoSistema()` lee la
   fila singleton. **Los cinco puntos que antes llamaban
   `revalidatePath("/tabla-posiciones")` directamente** —
   `cargar-resultado.ts`, `marcar-clasificados.ts`,
   `marcar-campeon-y-finalistas.ts`, `validar-pago.ts` y
   `api/revalidate/route.ts` — ahora llaman a `revalidarTablaPosiciones()`,
   así que ningún punto de escritura puede quedar fuera de esta huella
   (verificado: `grep revalidatePath\("/tabla-posiciones"\) src` solo
   encuentra la definición del envoltorio).
3. **`src/app/admin/salud/page.tsx`** (nuevo, protegido exclusivamente por
   el `requireAdmin()` ya existente en `src/app/admin/layout.tsx` — mismo
   criterio que el resto del panel) — los seis indicadores: partidos
   vencidos sin resultado, participantes sin predicción inicial,
   participantes con pago pendiente, última revalidación exitosa, último
   keep-alive registrado, y variables de entorno críticas (reutiliza
   `verificarEntornoCritico()` de la tarea 2 — badges "Presente"/"Ausente o
   incoherente", **nunca el valor**). Enlazada en el menú lateral admin y en
   `/admin`.

### Tarea 6 — "Última actualización" en la tabla pública

`src/app/(publico)/tabla-posiciones/page.tsx` — badge derivado de
`estado_sistema.tabla_posiciones_revalidada_en` (la misma fuente que el
indicador 4 de `/admin/salud`), no de `new Date()` al renderizar: si la
revalidación quedó en caché vieja o nunca ocurrió, el badge lo refleja en
vez de mostrar una fecha falsamente reciente.

**Evidencia — la marca cambia tras una revalidación real** (misma sesión de
`next dev`, mismo mecanismo que dispara `cargarResultado`):

```
Antes:   "Aún sin actualizaciones registradas"
$ fetch('/api/revalidate', {method:'POST'})   # admin autenticado
         → {"revalidated":true}
Después: "Última actualización: 2026-07-20 12:41:35 COT"
```

`/admin/salud`, indicador 4, mostró la misma marca (`2026-07-20 12:41:35
COT`) inmediatamente después — confirma que ambas vistas leen la misma
fuente y nunca pueden desincronizarse.

### Tarea 7 — Comprobante imprimible en "Mi perfil" (HU-P06)

`src/app/(participante)/mi-historial/page.tsx` — la tabla "Predicciones por
partido" (la vista que ya documentaba el manual del participante como "todo
lo que has enviado... y tus horas de envío", sección 5) gana dos columnas:
**Estado** (`Abierta`/`Cerrada`, reutilizando
`obtenerEstadoPrediccionPartido()` ya existente) y **Sellada (COT)**
(`prediccion_partido.timestamp_envio`, el mismo campo que ya se persiste al
enviar). Botón "Imprimir comprobante"
([src/components/ui/boton-imprimir.tsx](../src/components/ui/boton-imprimir.tsx),
`window.print()`) y una hoja `@media print` nueva en `globals.css` que
oculta navegación/pie/sidebar y fuerza fondo blanco/texto negro para que el
comprobante sea legible en papel.

**Evidencia** (participante "Ana", predicción insertada de prueba en
`polla_qa` para verificar la lectura, no el formulario — el panel de
previsualización de este entorno no dispara `requestAnimationFrame`, así
que el formulario de predicción por partido queda "cargando" ahí aunque
funciona en un navegador real, limitación ya documentada de sesiones
anteriores):

```
Fila real leída del DOM autenticado:
"Equipo 01 vs Equipo 02 | Fase I — Todos contra Todos · J1 | Abierta |
 2026-07-20 12:45:14 | 2 : 1 | — | — | Pendiente"
```

La columna "Sellada" muestra `2026-07-20 12:45:14` (COT), exactamente la
conversión de `2026-07-20T17:45:14.368Z` (UTC) que quedó persistida al
crear la predicción de prueba — confirma lectura correcta del campo real,
no un valor inventado en el render.

### Tarea 8 — Ninguna vista nueva expone datos de otro participante

- `/admin/salud`: todas las consultas son agregadas o listas de
  participantes **para el administrador**, mismo nivel de acceso que ya
  tiene en `/admin/pagos`; no hay parámetro de usuario en la URL ni
  selección por otro participante.
- Badge de `/tabla-posiciones`: lee `estado_sistema` (una fila sin datos
  personales) — cero relación con predicciones o pagos de nadie.
- `/mi-historial`: las dos columnas nuevas leen `predicciones`, ya filtrada
  en el `findMany` existente por `usuario_id: usuario.id` (el participante
  autenticado) — no se tocó esa cláusula `where`, solo se añadió qué
  columnas se muestran del mismo resultado ya acotado.

**Verificación real — los cinco comandos del protocolo:**

| Comando | Resultado |
| --- | --- |
| `npm run lint` | `eslint .` sin diagnósticos; `LINT_EXIT=0`. |
| `npx tsc --noEmit` | Sin salida de errores; `TSC_EXIT=0`. |
| `npm run qa:motor` | 42 pruebas superadas (28 + 14 nuevas de arranque); `QA_MOTOR_EXIT=0`. |
| `npm run build` | Next.js 16.2.10 compiló, generó 24 rutas App Router (incluye `/admin/salud` y `/api/keep-alive`); `BUILD_EXIT=0`. |
| `npm run qa:e2e` | Omitido de forma segura, igual que en eslabones anteriores: `QA_E2E_CONFIRMAR_BORRADO_LOCAL` no está definida. |

**Criterios de aceptación:**

- [x] El keep-alive responde correctamente con token y rechaza sin él —
      evidencia de la tarea 1.
- [x] La aplicación falla de forma explícita y temprana ante una variable
      crítica ausente — evidencia de la tarea 2 (`next start` con
      `NEXT_PUBLIC_APP_URL` vacía).
- [x] `/admin/salud` es inaccesible sin sesión de administrador (redirige a
      `/login`, mismo guard `requireAdmin()` del layout — verificado sin
      cookies: `307` a `/login`) y muestra los seis indicadores —
      verificado en el navegador con sesión admin real.
- [x] La marca de última actualización cambia tras cargar un resultado
      nuevo — evidencia de la tarea 6 (mismo mecanismo que
      `cargarResultado`, verificado con `/api/revalidate`).
- [x] Los cinco comandos del protocolo en verde (con `qa:e2e` omitido de
      forma segura, igual que en eslabones anteriores).

**Riesgos que permanecen abiertos:** preguntas 4 y 6 de la línea base
(medios de pago, autorización de E2E destructiva); la duración de sesión de
la tarea 4 queda como decisión pendiente del propietario (recomendación
dada, sin cambios de configuración aplicados); y, como en eslabones
anteriores, no hay proyecto Supabase real en este entorno de trabajo, así
que la tarea programada de `vercel.json`, el `CRON_SECRET` real y la prueba
de entregabilidad SMTP de tres proveedores solo pueden verificarse contra
infraestructura real al desplegar — quedan como pasos obligatorios de
`docs/despliegue.md` antes de abrir inscripciones.

---

## Eslabón 3 — Datos maestros

Fecha: **2026-07-20** · Commit base: `9319035`

Sustituye la digitación manual de equipos y jugadores "vía Prisma Studio
contra la BD de producción o el editor de Supabase" (instrucción anterior de
`docs/despliegue.md`, paso P3) por una carga declarativa, idempotente y
auditada, ejecutable tantas veces como haga falta durante la temporada
(traspasos y altas de jugadores) sin duplicar filas ni tocar predicciones o
puntajes ya existentes.

**Cambios por tarea:**

1. **Tres plantillas versionadas** — `datos/equipos.csv` (clave natural:
   `nombre`), `datos/jugadores.csv` (clave natural: `(equipo, nombre)`) y
   `datos/fixture.csv` (clave natural: `(fase, jornada)`, la misma que
   `@@unique([fase, jornada])` del esquema). Documentadas en
   [datos/PLANTILLAS.md](../datos/PLANTILLAS.md) con tipo, obligatoriedad y
   el criterio de clave natural de jugadores para evitar colisiones por
   homónimos (la clave incluye el equipo, así que dos jugadores homónimos en
   equipos distintos no chocan). Como no había datos reales del propietario,
   los tres archivos se entregan **solo con encabezado**, tal como exige la
   restricción de no inventar equipos, jugadores ni fechas.
2. **[scripts/cargar-datos-maestros.ts](../scripts/cargar-datos-maestros.ts)**
   (nuevo, `npm run cargar:datos`) — parser CSV propio (RFC4180 mínimo, sin
   dependencia nueva: los tres archivos son planos y la complejidad de un
   parser de ~40 líneas es razonable frente a instalar una librería para
   este alcance), validación completa de los tres archivos **antes** de
   tocar la base de datos, cálculo del plan (altas/actualizaciones/sin
   cambios/divergencias) contra el estado actual, y dos modos:
   - `--simular` (**por defecto**): imprime el plan, no escribe nada.
   - `--aplicar --operador <correo>`: escribe dentro de una sola transacción
     Prisma (equipos → jugadores → fixture → evento de bitácora), con
     `--operador` resuelto contra un usuario con rol `administrador` ya
     registrado — sin eso, `--aplicar` se niega a correr.

   `equipo` e `jugador` no tienen columnas eliminables: un registro que
   desaparece del archivo se reporta como divergencia y nunca se borra
   (criterio de aceptación "ningún registro se elimina en ningún
   escenario"). `partido` se resuelve con `upsert` por `(fase, jornada)`.
3. **Validaciones que abortan sin escribir** (todas antes de cualquier
   lectura o escritura de base de datos, salvo donde se indica): encabezado
   de columnas inválido, `nombre` de equipo duplicado, jugador con equipo
   inexistente en `equipos.csv`, jugador duplicado por clave natural,
   partido con equipo local/visitante inexistente o igual a sí mismo,
   `fase`/`grupo` inconsistentes (grupo obligatorio solo en `fase_2`),
   `jornada` fuera de rango, partido duplicado por `(fase, jornada)`, fecha
   inválida (reutiliza `parsearFechaHoraCot` de `@/lib/time/cot` — Colombia
   no observa horario de verano, así que no hay horas locales ambiguas, solo
   formato/rango inválido) y **cardinalidad por fase distinta a la esperada**
   (19/6/2, extraída del nuevo módulo compartido
   `src/lib/validaciones/fixture.ts::JORNADAS_POR_FASE`, del que también pasó
   a depender `programar-partido.ts` en vez de declarar su propia copia —
   una sola fuente de verdad, igual que ya hacía `plazos.ts` con los
   cierres).
4. **Protección de identidad de partido** (criterio de aceptación de la
   tarea): si `fixture.csv` cambiaría `equipo_local`, `equipo_visitante`,
   `fecha_hora_partido` o `grupo` de un partido que ya tiene predicciones,
   puntajes o resultado oficial asociados, el script **aborta la ejecución
   completa** (no solo esa fila) después de leer el estado de la base pero
   antes de escribir nada, con el motivo exacto por partido. Documentado en
   `datos/PLANTILLAS.md`.
5. **Bitácora de auditoría** — cada `--aplicar` deja un evento
   (`accion: "carga_datos_maestros"`, `entidad_id: 0` como centinela porque
   cubre las tres entidades de una ejecución, no una fila puntual) con los
   conteos de altas/actualizaciones/sin-cambios/divergencias de cada archivo
   en `valor_nuevo`. `--simular` no escribe evento alguno.
6. **`docs/despliegue.md`** (paso P3) — reemplaza la instrucción de carga
   manual por `npm run cargar:datos` con y sin `--aplicar`.

**Verificación real — extremo a extremo contra `polla_qa`** (datos
sintéticos, mismo patrón genérico "Equipo NN" / "Jugador NNX" que ya usa
`scripts/qa-e2e-db.ts`; la base se limpió de master data antes de empezar,
preservando el usuario administrador real):

| Prueba | Comando | Resultado |
| --- | --- | --- |
| 1. Ejecución en vacío (modo por defecto) | `npm run cargar:datos -- --dir <prueba>` | Plan: equipos 20 altas, jugadores 40 altas, fixture 27 altas. **Base sin cambios** tras el comando (confirmado por conteo directo: 0/0/0). |
| 1. Ejecución en vacío (`--aplicar`) | `... --aplicar --operador hernandezmontalvolawyer@gmail.com` | Aplicado: 20/40/27 filas creadas; `bitacora_auditoria` +1 evento. |
| 2. Segunda ejecución idéntica | mismo comando `--aplicar`, mismos archivos | **Altas: 0. Actualizaciones: 0.** equipos 20 sin cambios, jugadores 40 sin cambios, fixture 27 sin cambios; conteos de la base sin cambios (20/40/27); `bitacora_auditoria` +1 evento (registra la ejecución, no una escritura de datos). |
| 3. Archivo deliberadamente corrupto | `jugadores.csv` con un equipo inexistente ("Equipo 99"), mismo comando `--aplicar` | `Validación de archivos falló con 1 error(es). No se leyó ni se escribió la base de datos.` — salida con `exit 1`. Conteos de la base **idénticos** a antes del intento (20/40/27) y `bitacora_auditoria` sin evento nuevo (el id del siguiente evento real quedó consecutivo, sin hueco). |
| 4. Jugador agregado | se agrega una fila a `jugadores.csv` (`Equipo 01,Jugador 1C`), mismo comando `--aplicar` | **Altas: 1** (`Jugador 1C (Equipo 01)`); equipos 0 altas/20 sin cambios; fixture 0 altas/27 sin cambios. Base final: jugadores 41 (40 + 1), equipos y partidos sin cambios (20/27). |

**Verificación real — los cinco comandos del protocolo:**

| Comando | Resultado |
| --- | --- |
| `npm run lint` | `eslint .` sin diagnósticos; `LINT_EXIT=0`. |
| `npx tsc --noEmit` | Sin salida de errores; `TSC_EXIT=0`. |
| `npm run qa:motor` | 28 pruebas superadas (sin cambios respecto al Eslabón 2); `QA_MOTOR_EXIT=0`. |
| `npm run build` | Next.js 16.2.10 compiló, generó 22 rutas App Router (sin cambios de superficie: este eslabón no toca rutas); `BUILD_EXIT=0`. |
| `npm run qa:e2e` | Omitido de forma segura, igual que en eslabones anteriores: `QA_E2E_CONFIRMAR_BORRADO_LOCAL` no está definida. |

**Criterios de aceptación:**

- [x] Dos ejecuciones consecutivas con el mismo insumo dejan el mismo
      estado y el segundo reporte muestra cero altas y cero actualizaciones
      — prueba 2 arriba.
- [x] Un archivo con un error de integridad aborta la ejecución sin escribir
      una sola fila — prueba 3 arriba (conteos idénticos antes/después,
      sin evento nuevo en bitácora).
- [x] El modo por defecto no escribe — prueba 1, primer paso (sin `--aplicar`).
- [x] Ningún registro se elimina en ningún escenario — el script no tiene
      ninguna llamada `delete`/`deleteMany`; verificado además por la
      ausencia de pérdida de filas en las cuatro pruebas.
- [x] Los cinco comandos del protocolo en verde (con `qa:e2e` omitido de
      forma segura, igual que en eslabones anteriores).

**Riesgos y límites que quedan documentados, no resueltos aquí:**

- El modelo `Jugador` no tiene identidad estable independiente de
  `(equipo, nombre)` (no hay documento ni código de federación en el
  esquema). Un traspaso durante la temporada se refleja como una fila nueva
  con el equipo nuevo más una divergencia con el equipo anterior, no como
  una actualización — documentado en detalle en `datos/PLANTILLAS.md`
  ("Traspasos entre equipos durante la temporada"). Resolverlo de fondo
  requeriría una migración de esquema que no se hizo aquí porque no fue
  pedida ni había datos reales que la justificaran.
- Los tres archivos en `datos/` quedan **vacíos** (solo encabezado): el
  propietario debe llenarlos con los 20 clubes, la nómina y el fixture
  reales antes de poder cargar nada — esto no es una limitación del script,
  es la restricción explícita de no inventar esos datos.
- Preguntas 4 y 6 de la línea base siguen abiertas (medios de pago,
  autorización de E2E destructiva); la pregunta 3 (fuente y responsable de
  la nómina) queda respondida en la mecánica (el propietario edita
  `datos/jugadores.csv` y ejecuta el script), pero la periodicidad de
  actualización durante la temporada sigue siendo una decisión operativa
  del propietario, no del código.

---

## Eslabón 2 — Reglas del certamen

Fecha: **2026-07-20** · Commit base: `5514d92`

Cierra la colisión de plazos entre el cierre de inscripciones (D.3) y el
cierre de la predicción inicial (D.1), y exige aceptación explícita y
versionada del reglamento y del aviso de tratamiento de datos.

**Cambios por tarea:**

1. **Módulo único de plazos** — [src/lib/time/plazos.ts](../src/lib/time/plazos.ts)
   (nuevo) centraliza el cómputo de las tres fechas críticas: `FECHA_LIMITE_INSCRIPCION_UTC`
   + `estaAbiertaInscripcion` (D.3), `calcularHoraCierrePredicciones` +
   `estaAbiertoParaPrediccion` (D.2) y `calcularCierrePrediccionInicial` +
   `estaAbiertaPrediccionInicial` (D.1). `src/lib/time/cot.ts` quedó solo con
   utilidades genéricas de reloj/zona horaria (`ahoraUtc`, `parsearFechaHoraCot`,
   `formatearEnCot`); `src/lib/validaciones/cupos.ts` quedó solo con
   `CUPO_MAXIMO`.
2. **Invariante verificable** — dentro de `plazos.ts`,
   `calcularCierrePrediccionInicial` garantiza **por construcción** que el
   cierre efectivo de predicción inicial nunca es anterior al cierre de
   inscripciones (toma el más tardío entre el cierre natural y
   `FECHA_LIMITE_INSCRIPCION_UTC`). Una función interna
   (`verificarInvarianteInscripcionAntesDePrediccionInicial`) audita esa
   garantía después de cada cómputo y lanza una excepción no capturada si
   alguna vez se viola. Además, el módulo se autoevalúa contra el peor caso
   posible (Fecha 1 en el pasado remoto) **en tiempo de carga**, no de
   petición: si una regresión futura rompe la fórmula, el proceso falla al
   arrancar, no en medio de un registro real.
3. **Opción del propietario aplicada** — el cierre efectivo de D.1 es
   `max(Fecha 1 − 24h, cierre de inscripciones)`: los inscritos tardíos
   pueden enviar su predicción inicial hasta el cierre de inscripciones,
   incluso si eso es después del cierre "natural" de 24 h antes de la Fecha 1.
4. **Pruebas de frontera en `npm run qa:motor`** (ver transcripción abajo):
   ±1 segundo en cada uno de los tres cierres, el caso sin colisión, el caso
   con colisión (corrección activa), el caso sin Fecha 1 registrada, una
   prueba directa de la invariante contra seis escenarios de Fecha 1
   (incluido el peor caso) y el escenario explícito "inscripción de último
   minuto + predicción inicial inmediata".
5. **Migración declarada y luego aplicada con autorización expresa** —
   `prisma/schema.prisma`: tres campos nuevos en `Usuario`
   (`reglamento_version_aceptada`, `aviso_datos_version_aceptada`,
   `terminos_aceptados_en`, los tres nullable). SQL redactado a mano en
   `prisma/migrations/20260720160000_aceptacion_reglamento/migration.sql` y
   presentado sin aplicar en un primer turno; en el turno siguiente, con
   autorización expresa del propietario, se aplicó con
   `npx prisma migrate deploy`. **Ver la sección "Migración — declarada,
   autorizada y aplicada" más abajo** para la verificación de
   escritura/lectura real.
6. **Aceptación explícita en el autorregistro** —
   [src/components/auth/formulario-registro.tsx](../src/components/auth/formulario-registro.tsx):
   checkbox obligatorio con enlace a `/reglamento`.
   [src/actions/participante/registrar-usuario.ts](../src/actions/participante/registrar-usuario.ts):
   valida `formData.get("acepta_terminos") === "on"` en el servidor — un
   registro sin aceptación se rechaza con mensaje claro, **incluso con el
   atributo `required` del checkbox eliminado del DOM por JavaScript**
   (verificado en el navegador, ver abajo). Al aceptar, persiste
   `VERSION_REGLAMENTO`, `VERSION_AVISO_DATOS`
   ([src/lib/legal/version-reglamento.ts](../src/lib/legal/version-reglamento.ts))
   y la marca temporal del servidor.
7. **Ruta pública `/reglamento`** (nueva) — documento versionado con las 7
   categorías de puntaje, D.1/D.2/D.3, cupo máximo (50), desempate D.6 +
   subsidiario, reparto 90/10 y 50/30/20, la regla de elegibilidad al premio
   con pago pendiente (ya confirmada en el código —
   `src/lib/auth/participante.ts:8-10`, `[COMPLETAR] #3` del PRD: un pago
   pendiente no bloquea las predicciones, pero solo los participantes con
   pago validado aparecen en la tabla y optan al premio) y el aviso de
   tratamiento de datos. **El aviso deja un `[COMPLETAR]` visible** para el
   canal de contacto de derechos de acceso/rectificación/eliminación y el
   tiempo de conservación de datos: ninguna decisión del propietario consta
   en el código sobre esos dos puntos, así que no se inventaron. Enlazada
   desde el pie de página.
8. **Documentación** — `docs/manual-participante.md` actualizado con el
   cierre de inscripciones al segundo exacto, la regla D.1 corregida, la
   casilla obligatoria y la regla de elegibilidad con pago pendiente; enlaza
   `/reglamento` como documento oficial.

**Verificación real — los cinco comandos del protocolo:**

| Comando | Resultado |
| --- | --- |
| `npm run lint` | `eslint .` sin diagnósticos; `LINT_EXIT=0`. |
| `npx tsc --noEmit` | Sin salida de errores; `TSC_EXIT=0`. |
| `npm run qa:motor` | 28 pruebas superadas (19 + 9 nuevas de frontera); `QA_MOTOR_EXIT=0`. |
| `npm run build` | Next.js 16.2.10 compiló, generó 22 rutas App Router (incluye `/reglamento`, estática); `BUILD_EXIT=0`. Un primer intento falló por un error transitorio de red al descargar fuentes de Google Fonts — sin relación con este cambio; el reintento inmediato compiló limpio. |
| `npm run qa:e2e` | Omitido de forma segura, igual que en eslabones anteriores: `QA_E2E_CONFIRMAR_BORRADO_LOCAL` no está definida. |

**Salida transcrita de las 9 pruebas de frontera nuevas** (dentro de
`npm run qa:motor`, sección "Plazos D.1/D.2/D.3 — fronteras al segundo"):

```
Plazos D.1/D.2/D.3 — fronteras al segundo (Eslabón 2: un único módulo, src/lib/time/plazos.ts, deriva las tres fechas críticas)
  ✔ D.3 — 1s antes del cierre de inscripciones: abierta
  ✔ D.3 — 1s después del cierre de inscripciones: cerrada
  ✔ D.2 — 1s antes del cierre por partido: abierto
  ✔ D.2 — 1s después del cierre por partido: cerrado
  ✔ D.1 — sin colisión: cierre natural (Fecha 1 − 24h), frontera al segundo
  ✔ D.1 — con colisión: cierre corregido al cierre de inscripciones, frontera al segundo
  ✔ D.1 — sin Fecha 1 en el calendario: cierre null, formulario permanece cerrado
  ✔ Invariante (criterio de aceptación): para cualquier Fecha 1, el cierre de predicción inicial nunca es anterior al cierre de inscripciones
  ✔ Inscripción de último minuto + predicción inicial inmediata: siempre permitida

QA MOTOR: 28 pruebas superadas ✅
```

**Tabla de las tres fechas críticas** (UTC y COT = UTC−5, separación en
horas). D.3 es una constante fija; D.1 depende de la Fecha 1 que programe el
administrador, así que se muestran dos escenarios ilustrativos (los mismos
que prueba `qa:motor`) más el ejemplo de D.2, que es por partido, no global:

| Fecha | UTC | COT | Separación desde D.3 |
| --- | --- | --- | --- |
| **D.3 — cierre de inscripciones** (fijo) | `2026-07-24T04:59:59.999Z` | `2026-07-23 23:59:59` | — |
| D.1 — escenario A, **sin colisión** (Fecha 1 = D.3 + 30 h) | `2026-07-24T10:59:59.999Z` | `2026-07-24 05:59:59` | **+6 h** (rige el cierre natural, ya es posterior a D.3) |
| D.1 — escenario B, **con colisión**, sin corregir *(solo para ilustrar el hallazgo — este valor ya no rige)* | `2026-07-23T07:59:59.999Z` | `2026-07-23 02:59:59` | **−21 h** — el fixture que motivó este eslabón: inscripción válida con predicción inicial ya cerrada |
| D.1 — escenario B, **con colisión, corregido (rige)** | `2026-07-24T04:59:59.999Z` | `2026-07-23 23:59:59` | **0 h** — nunca antes de D.3, por construcción |
| D.2 — ejemplo de partido (inicio `2026-08-01T20:00:00.000Z`) | `2026-08-01T19:00:00.000Z` | `2026-08-01 14:00:00` | 1 h antes del partido (no comparable con D.1/D.3: es por partido) |

## Migración — declarada, autorizada y aplicada

Se preparó primero sin aplicar (ver historial de este documento) y, tras
autorización expresa del propietario en el turno siguiente, se aplicó contra
la base de datos local `polla_qa`:

- **Esquema** (`prisma/schema.prisma`, modelo `Usuario`): tres campos nuevos,
  todos nullable —
  `reglamento_version_aceptada String?`,
  `aviso_datos_version_aceptada String?`,
  `terminos_aceptados_en DateTime?`.
- **SQL** (`prisma/migrations/20260720160000_aceptacion_reglamento/migration.sql`):

  ```sql
  -- AlterTable
  ALTER TABLE "usuario" ADD COLUMN "reglamento_version_aceptada" TEXT,
  ADD COLUMN "aviso_datos_version_aceptada" TEXT,
  ADD COLUMN "terminos_aceptados_en" TIMESTAMP(3);
  ```

- **Aplicada con** `npx prisma migrate deploy`: "All migrations have been
  successfully applied." `npx prisma migrate status` posterior confirmó
  "Database schema is up to date!".
- **Verificación de persistencia y consulta real** (no solo de que la
  migración corrió): un script desechable creó un usuario de prueba con las
  tres columnas nuevas pobladas, lo volvió a leer de la base de datos
  confirmando los mismos valores (`reglamento_version_aceptada` y
  `aviso_datos_version_aceptada` = `"2026-07-20"`,
  `terminos_aceptados_en` con la marca de tiempo real) y lo eliminó — no
  quedó dato de prueba en la base.
- El registro real por el navegador no pudo probarse de punta a punta en
  esta base porque el cupo local ya está en 50/50 (datos de pruebas
  anteriores del proyecto, ajenos a este eslabón); el mensaje mostrado fue el
  esperado de D.3 ("El cupo de 50 participantes está completo"), no un error
  de esquema — confirma indirectamente que la escritura llegó más allá de la
  validación de columnas.
  Nota aparte, de la verificación previa a la aplicación: el motor Postgres
  local reporta errores en español (`lc_messages = Spanish_Colombia.1252`),
  y el parser de mensajes de Prisma (pensado para el formato en inglés)
  extraía mal el nombre de columna del error P2022 (`meta.column: 'existe'`,
  tomado de la frase en español "no existe la columna «…»"); quedó anotado
  para no confundir a quien lea logs futuros con un error similar.

**Criterios de aceptación:**

- [x] No existe ninguna hora en la que la inscripción sea válida y la
      predicción inicial esté cerrada — demostrado con la prueba de
      invariante (6 escenarios de Fecha 1, incluido el peor caso) y con el
      escenario explícito de inscripción de último minuto.
- [x] Las tres fechas se derivan de un solo módulo — `grep` de
      `calcularHoraCierrePredicciones|calcularCierrePrediccionInicial|estaAbiertaPrediccionInicial|estaAbiertoParaPrediccion|estaAbiertaInscripcion|FECHA_LIMITE_INSCRIPCION_UTC|VENTANA_CIERRE`
      sobre `src/` solo devuelve `src/lib/time/plazos.ts` como definición;
      los demás archivos solo importan.
- [x] Un registro sin aceptación de términos es rechazado por el servidor —
      verificado en el navegador incluso quitando el atributo `required` del
      checkbox por JavaScript.
- [x] La versión del reglamento aceptada queda persistida y es consultable —
      migración aplicada y verificada por escritura + lectura real (ver
      sección de arriba); consultable vía `usuario.reglamento_version_aceptada`
      (Prisma Studio o cualquier consulta administrativa). No se agregó una
      vista dedicada porque no se pidió.
- [x] Los cinco comandos del protocolo en verde (con `qa:e2e` omitido de
      forma segura, igual que en eslabones anteriores).

**Riesgos que permanecen abiertos:** preguntas 2–4 y 6 de la línea base
(composición de llaves, nóminas, medios de pago, autorización de E2E
destructiva); el aviso de tratamiento de datos de `/reglamento` deja
`[COMPLETAR]` el canal de contacto para derechos de acceso/rectificación/
eliminación y el tiempo de conservación de datos tras el torneo — requiere
decisión del propietario, no inventada aquí; y la limitación operativa ya
documentada en `plazos.ts`: si el administrador no programa la Fecha 1 antes
de que cierren las inscripciones, la predicción inicial permanece cerrada
por falta de dato de referencia (no es una ambigüedad de cómputo, es una
dependencia operativa).

---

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
