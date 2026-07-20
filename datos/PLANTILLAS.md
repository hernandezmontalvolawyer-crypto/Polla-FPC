# Plantillas de datos maestros

Estos tres archivos son el insumo de `npm run cargar:datos`
([scripts/cargar-datos-maestros.ts](../scripts/cargar-datos-maestros.ts)),
que reemplaza la digitación manual vía Prisma Studio o el editor de Supabase.
Edítalos con cualquier hoja de cálculo (guarda como CSV, codificación UTF-8,
separador coma) o directamente como texto plano.

Los tres son **declarativos**: cada ejecución compara el archivo completo
contra el estado actual de la base de datos, no solo "lo que cambió a mano".
Si una fila que existía en la base ya no aparece en el archivo, el script
**no la borra** — la reporta como divergencia y sigue. Vuelve a incluirla si
fue un error de edición, o ignora el aviso si el retiro fue intencional (el
script nunca decide eso por ti).

El modo por defecto es `--simular`: solo imprime el plan (qué altas,
actualizaciones y omisiones haría) sin tocar la base. Para escribir de
verdad:

```bash
npm run cargar:datos -- --aplicar --operador tu-correo-de-administrador@dominio.com
```

`--operador` debe ser el correo de un usuario que ya tiene rol
`administrador` en la base de datos objetivo (mismo criterio que
`requireAdmin()`); queda registrado en `bitacora_auditoria` junto con los
conteos de la ejecución.

---

## datos/equipos.csv

| Columna | Tipo | Obligatoria | Descripción |
| --- | --- | --- | --- |
| `nombre` | texto | Sí | Nombre oficial del club. **Clave natural** (equivale a `equipo.nombre`, único en el esquema). |
| `escudo_url` | texto (URL) | No | Enlace a la imagen del escudo. Vacío = sin escudo. |

Ejemplo:

```csv
nombre,escudo_url
Atlético Nacional,https://ejemplo.org/escudos/nacional.png
Millonarios,
```

El `nombre` es el ancla de todo lo demás: `jugadores.csv` y `fixture.csv` lo
referencian tal cual está escrito aquí (comparación exacta, ya recortada de
espacios sobrantes). Si cambias el nombre de un equipo en este archivo, el
script lo tratará como un equipo **nuevo** (alta) y el nombre anterior
quedará como divergencia — no hay forma de expresar "renombrar" sin editar
la base directamente; para el uso normal de la polla esto no debería
necesitarse.

## datos/jugadores.csv

| Columna | Tipo | Obligatoria | Descripción |
| --- | --- | --- | --- |
| `equipo` | texto | Sí | Debe coincidir exactamente con un `nombre` de `equipos.csv`. |
| `nombre` | texto | Sí | Nombre del jugador tal como debe verse al elegir goleador. |

Ejemplo:

```csv
equipo,nombre
Atlético Nacional,Jefferson Duque
Atlético Nacional,Marino Hinestroza
Millonarios,Leonardo Castro
```

**Clave natural: `(equipo, nombre)`.** Este es el criterio elegido para
evitar colisiones por homónimos: dos jugadores con el mismo nombre en
equipos distintos no chocan entre sí porque la clave incluye el equipo.

Limitaciones que debes conocer antes de llenar este archivo (vienen del
modelo de datos actual, `prisma/schema.prisma`, que no tiene un
identificador externo de jugador — solo `equipo_id` + `nombre`):

- **Homónimos dentro del mismo equipo** (dos jugadores con el mismo nombre
  en el mismo plantel): el script los rechaza como fila duplicada. Si de
  verdad ocurre, agrega un desambiguador visible al nombre, por ejemplo
  `"Jhon Pérez (2)"`, para que la clave natural vuelva a ser única.
- **Traspasos entre equipos durante la temporada**: si un jugador cambia de
  club, edita su fila cambiando la columna `equipo`. El script tratará esto
  como dos eventos independientes: una **alta** con el equipo nuevo, y el
  registro con el equipo anterior queda como **divergencia** (no se borra
  ni se actualiza — son dos filas de jugador distintas en la base, porque el
  esquema no guarda una identidad de persona separada del par
  equipo+nombre). Si el jugador ya anotó goles con el club anterior antes
  del traspaso, esa historia sigue asociada correctamente a la fila vieja;
  solo las predicciones de goleador hechas *después* del traspaso deben usar
  la fila nueva. Si esto se vuelve un problema operativo frecuente, la
  solución de fondo es agregar un campo de identidad estable al modelo
  `Jugador` (p. ej. un documento o código de federación) — es un cambio de
  esquema que requiere su propia migración y no se hizo aquí porque no
  estaba pedido ni había datos reales que lo justificaran.

No hay columna para eliminar un jugador: si uno deja de estar habilitado,
quítalo del archivo y el script lo reportará como divergencia, sin borrarlo
(puede tener goles o predicciones asociadas).

## datos/fixture.csv

| Columna | Tipo | Obligatoria | Descripción |
| --- | --- | --- | --- |
| `fase` | `fase_1` \| `fase_2` \| `fase_3` | Sí | Todos contra Todos / Cuadrangulares / Final. |
| `jornada` | entero | Sí | 1–19 en `fase_1`, 1–6 en `fase_2`, 1–2 en `fase_3`. |
| `grupo` | `A` \| `B` | Solo en `fase_2` | Vacío en `fase_1` y `fase_3`; obligatorio en `fase_2`. Descriptivo, no afecta el cálculo. |
| `equipo_local` | texto | Sí | Debe coincidir con un `nombre` de `equipos.csv`. |
| `equipo_visitante` | texto | Sí | Ídem; distinto del local. |
| `fecha_hora_partido` | `yyyy-MM-ddTHH:mm` | Sí | Hora de Colombia (mismo formato que el campo `datetime-local` del panel admin). |

Ejemplo:

```csv
fase,jornada,grupo,equipo_local,equipo_visitante,fecha_hora_partido
fase_1,1,,Atlético Nacional,Millonarios,2026-07-25T20:00
fase_2,1,A,Atlético Nacional,Junior,2026-10-04T16:00
fase_3,1,,Atlético Nacional,Millonarios,2026-12-06T15:00
```

**Clave natural: `(fase, jornada)`** — la misma que impone
`@@unique([fase, jornada])` en `prisma/schema.prisma` (un solo partido
seleccionado por fecha/jornada de cada fase; 19 + 6 + 2 = 27 en total). El
archivo debe traer exactamente ese número de filas por fase o el script
aborta antes de escribir.

`hora_cierre_predicciones` **no** es una columna del archivo: el script
siempre la recalcula como `fecha_hora_partido − 1 hora`, igual que la acción
de programación individual del panel admin (`programar-partido.ts`) — es un
valor derivado, nunca una entrada manual.

### Cuando un partido ya tiene predicciones, puntajes o resultado

Si `fixture.csv` intenta cambiar `equipo_local`, `equipo_visitante`,
`fecha_hora_partido` o `grupo` de un partido que la base ya tiene con
predicciones, puntajes o resultado oficial asociados, el script **aborta la
ejecución completa** (no solo esa fila) sin escribir nada. Corrige el
archivo para que coincida con lo ya jugado, o resuelve el cambio a mano
desde el panel de administración, que sí permite reprogramar con las
mismas garantías caso por caso.

---

## Bitácora de auditoría

Cada ejecución en modo `--aplicar` deja **un** evento en `bitacora_auditoria`
(`accion: "carga_datos_maestros"`, `entidad_afectada: "carga_datos_maestros"`,
`entidad_id: 0` como centinela porque el evento cubre las tres entidades de
la ejecución, no una fila puntual) con los conteos de altas, actualizaciones,
sin-cambios y divergencias de cada archivo en `valor_nuevo`. El modo
`--simular` no escribe evento alguno, porque no escribe nada en absoluto.
