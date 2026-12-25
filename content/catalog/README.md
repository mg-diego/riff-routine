# Catálogo de ejercicios

Partituras del catálogo (ejercicios base que todos los usuarios ven en su biblioteca), escritas en alphaTex y convertidas a Guitar Pro por [`scripts/build-catalog.mjs`](../../scripts/build-catalog.mjs). Todo el contenido es original.

## Estructura

Una carpeta por colección:

- `collection.json`: área, título y descripción de la colección y, por ejercicio, `slug` (estable: es la clave en la BD), archivo, dificultad 1–5, `bpm.start` (tempo de la partitura y BPM sugerido) y `bpm.goal`, técnicas y formato (valores de `lib/taxonomy.ts`), `program` (instrumento GM 24–39: 27 limpia, 29 overdrive, 30 distorsión), `grid` (`16`, `8`, `8t` = tresillos de corchea, `down` = todo púa abajo, `free` = sin plumeado, para licks con figuras mezcladas) y título y notas en `es` y `en`.
- Un `.tex` por ejercicio, solo con la música (sin tempo, pista ni plumeado: los añade el script). Se permiten comentarios `//`.

El plumeado sigue el movimiento de la mano sobre la rejilla: en `16`, cada semicorchea alterna abajo/arriba desde el pulso, así que una nota en el pulso siempre es abajo y un silencio no rompe la alternancia. Las notas que no se pulsan (hammer-on, pull-off, slide ligado, ligadura) no llevan plumeado.

Sintaxis de alphaTex que se usa: `5.3` = traste 5 de la 3.ª cuerda (1 = Mi agudo), `:16` duración, `{tu 3}` tresillo, `(5.6 7.5)` acorde, `r` silencio, `{h}` hammer-on o pull-off hacia la nota siguiente, `{sl}` slide ligado, `{b (0 4)}` bend de un tono (en cuartos de tono), `{v}` / `{vw}` vibrato, `{pm}` palm mute, `x.4` nota muerta, `-.6` ligadura.

## Colecciones

| Colección | Área | Ejercicios |
|---|---|---|
| Púa alterna | Técnica | 8 |
| Legato | Técnica | 5 |
| Bends y vibrato | Técnica | 5 |
| Ritmo metal | Ritmo | 5 |
| Rasgueo y shuffle | Ritmo | 3 |
| Pentatónica en 5 posiciones | Teoría | 6 |
| Tríadas por grupos de cuerdas | Teoría | 3 |
| Licks de blues | Repertorio | 6 |
| Riffs de rock y metal | Repertorio | 6 |
| Oído | Oído | 9 (configuraciones) |
| Improvisación | Creatividad | 6 (configuraciones) |

`order` en `collection.json` fija el orden en que se muestran las colecciones. Cada build reescribe `lib/catalog/collections.json`, el índice que usa la app (pestaña Colecciones de la Biblioteca): textos y slugs en orden. Ese archivo va al repo; un ejercicio que aún no esté subido no aparece en la app.

También escribe `lib/catalog/previews.json`: los primeros compases de cada partitura en texto, para dibujar su tablatura en la home y en la ficha del ejercicio.

## Configuraciones de herramientas (oído, improvisación)

Un ejercicio de una colección puede ser una herramienta ya configurada en lugar de una partitura: lleva `"tool"` y `"preset"` en vez de `file`, `bpm`, `program` y `grid`, y su slug debe ser `<herramienta>--<nombre>` (por ejemplo `earTraining--chords-1`). Se sube como fila de herramienta del catálogo (`kind = 'tool'`, sin archivo), así que registra su propia práctica, sale en su colección y puede ir en rutinas. Entrenamiento solo muestra las herramientas base.

| Herramienta | `preset` |
|---|---|
| `earTraining` | `mode`: `intervals` · `chords` · `degrees`; `level`: 1–4 (los de `EAR_LEVELS` en `lib/earTraining.ts`); `direction` (solo intervalos): `up` · `down` · `together` |
| `improvisation` | `trackId`: id de un backing track oficial (`backing_tracks.user_id` nulo) |

El build las valida y escribe `lib/catalog/toolPresets.json`; el reproductor abre la herramienta con esa configuración y enseña las notas del ejercicio como «Objetivo». Para admitir otra herramienta: su comprobación en `PRESET_CHECKS` (script), su tipo en `lib/toolPresets.ts` y que su panel acepte la prop `preset` (ver `EarTrainingPanel`).

## Rutinas plantilla

`routines.json`: sesiones ya montadas. Cada una tiene `slug`, `minutes` (debe ser la suma de sus ejercicios), título y descripción en `es`/`en`, e `items`: `{ "exercise": <slug>, "minutes": N }`, donde el slug es un ejercicio de cualquier colección o una herramienta del catálogo (`improvisation`, `speed`, `scales`, `earTraining`, `rhythm`, `chords`, `harmonization`, `composition`, `audio`). El build las comprueba y escribe `lib/catalog/routines.json`. En la app, «Usar plantilla» (página Rutinas) copia la plantilla a una rutina propia; las partituras llevan su BPM objetivo del catálogo y las herramientas ninguno.

## Uso

```
npm run catalog                       # construye y comprueba todo → content/catalog/.build/*.gp
npm run catalog -- --only ap-03-pentatonic-2nps
npm run catalog -- --dry-run          # compara con la BD y dice qué cambiaría --upload, sin escribir nada
npm run catalog -- --upload           # sube a Supabase (bucket system-library/catalog/) y crea o actualiza las filas por slug
```

Solo se escribe lo que cambia: la URL del archivo lleva un hash de su contenido, así que un ejercicio sin cambios no se resube. Las claves salen del entorno (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) o de `.env.local`.

### Automático (GitHub Actions)

[`.github/workflows/catalog.yml`](../../.github/workflows/catalog.yml):

- **Al hacer push o PR** que toque el catálogo: construye y valida, y falla si `lib/catalog/` no está al día (olvidaste ejecutar `npm run catalog` antes de commitear).
- **Tras cada deploy de Producción en Vercel** que acabe bien: sube el catálogo de ese commit. Va después del deploy, no en el push, para que el código que entiende el contenido nuevo esté en línea antes que el contenido. Un deploy sin cambios en el catálogo no sube nada.
- A mano: pestaña Actions → Catalog → Run workflow.

Necesita los secretos `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en el repo (Settings → Secrets and variables → Actions).

Comprueba que cada compás cuadra con su compás, trastes y cuerdas en rango, notas sobre la rejilla, y que el `.gp` exportado se lee igual. Para revisar un ejercicio antes de subirlo, arrastra su `.gp` a Práctica libre en la app (o ábrelo en Guitar Pro).

Subir sobrescribe el archivo y la fila del mismo slug: los usuarios lo ven al momento. Cambiar un slug crea un ejercicio nuevo (el viejo se queda en la BD con su historial).
