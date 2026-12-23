# Taxonomía de ejercicios

Sustituye el campo libre `technique` (que mezclaba técnicas de mano, tipos de pieza y áreas de estudio, en inglés y sin traducir) por **tres ejes independientes**, con listas cerradas gestionadas por el sistema. Es la base para las estadísticas por área y el plan automático del [roadmap](roadmap-funcionalidades.md) (puntos 4 y 7).

Fuente de verdad en código: [lib/taxonomy.ts](../lib/taxonomy.ts). Textos: `Taxonomy.*` en `messages/{es,en}.json`. En BD se guardan ids (`alternate_picking`), nunca textos.

## Los tres ejes

**Área** — una por ejercicio, obligatoria. "¿Qué habilidad entreno?" → estadísticas y equilibrio del plan.

| id | Área | Qué entra |
|---|---|---|
| `technique` | Técnica | mecánica: púa, legato, sweep, velocidad |
| `rhythm` | Ritmo | rasgueo, subdivisiones, palm muting, groove |
| `theory` | Teoría y diapasón | escalas, acordes, arpegios, notas en el mástil |
| `ear` | Oído | intervalos, acordes de oído, transcripción |
| `creativity` | Creatividad | improvisación, composición, fraseo |
| `repertoire` | Repertorio | canciones, solos y riffs para tocar enteros |

*Repertorio* existe porque la biblioteca real está llena de canciones; sin él contarían como Técnica y falsearían el reparto.

**Técnicas** — 0..n, lista cerrada agrupada. "¿Qué mecánica trabajo?"
- Mano derecha: `alternate_picking`, `downpicking`, `economy_picking`, `sweep_picking`, `hybrid_picking`, `tremolo_picking`, `string_skipping`, `palm_muting`
- Mano izquierda: `legato`, `tapping`, `bending`, `vibrato`, `slides`, `stretches`
- Coordinación: `synchronization`, `position_shifts`

**Formato** — uno. "¿Qué es?": `exercise`, `study`, `warmup`, `lick`, `riff`, `solo`, `song`. `warmup` además sirve al plan automático para ponerlo al principio.

Para añadir un valor: añadirlo en `lib/taxonomy.ts`, en `Taxonomy.*` (es/en) y en el `check` correspondiente de la BD (nueva migración).

## Migración desde `technique`

[supabase/migrations/20261128_exercise_taxonomy.sql](../supabase/migrations/20261128_exercise_taxonomy.sql), en dos partes: la 1 crea funciones auxiliares y muestra una **vista previa** sin tocar datos; la 2 añade `area`, `techniques`, `format` (con valores por defecto, así que las inserciones antiguas siguen funcionando), los rellena, añade los `check` y borra las funciones.

Reglas (idénticas a `classifyLegacy()`):
- Formato: Song → `song`, Solo → `solo`, Lick → `lick`, Warm-up → `warmup` (gana el primero), si no `exercise`.
- Área: ejercicios de sistema de los modos especiales por título (`sys_scales/chords/harmonization` → teoría, `sys_ear_training` → oído, `sys_improvisation/composition` → creatividad, `sys_rhythm` → ritmo, `sys_speed` → técnica); si es canción o solo → repertorio; si tiene Rhythm → ritmo; si no → técnica.
- Técnicas: las 9 antiguas de mano pasan a su id; Song/Solo/Lick/Warm-up/Rhythm dejan de ser técnicas.

`technique` se mantiene como respaldo de lectura (`getClassification()` usa las columnas nuevas si existen y si no clasifica el texto antiguo). Se eliminará cuando todo lea los ejes nuevos.

## Fases

| # | Fase | Estado |
|---|---|---|
| 1 | Lista cerrada en código, tipos, traducciones, migración con vista previa | ✅ Hecho y migración aplicada (2026-11-28) |
| 2 | Formulario de ejercicio (área, técnicas por grupos, formato) y filtros/etiquetas de la Biblioteca y Explorar en el idioma del usuario | ✅ Hecho (ver notas) |
| 3 | Estadísticas por área (incluye el tiempo en las herramientas: escalas, oído, etc., que ya se registra contra sus ejercicios de sistema) | ✅ Hecho (ver notas) |
| 4 | Plan automático con equilibrio por área (prioriza objetivos de tempo activos y lo más olvidado de la rotación; se guarda como rutina) | ✅ Hecho (2026-12-01): ver el punto 4 de [roadmap-funcionalidades.md](roadmap-funcionalidades.md) |
| 5 | Pack de 15–20 ejercicios de sistema de Teoría, Oído, Creatividad y Ritmo sobre las herramientas existentes. Los ejercicios de sistema se crean a mano en Supabase: se entregará como SQL de seed y el usuario revisa el contenido musical | En curso, con otro enfoque: colecciones de partituras en alphaTex en [content/catalog](../content/catalog/README.md), convertidas a `.gp` y subidas con `npm run catalog -- --upload`. 9 colecciones y 46 ejercicios (técnica, ritmo, teoría, repertorio). Oído y creatividad quedan para configuraciones de las herramientas |

Ideas para el pack (fase 5): "Pentatónica menor, 5 posiciones, 80 BPM", "Arpegios mayores por el mástil", "Encuentra todas las La"; "Intervalos 2ª–5ª, 10 preguntas", "Mayor/menor de oído"; "Improvisa 5 min sobre backing track en Mi menor con 3 notas", "Compón un riff de 4 compases"; "Corcheas con palm muting a 100 BPM", "Tresillos contra negras".

## Notas de la fase 2

- **Escritura:** crear, editar, importar y copiar de sistema escriben `area`, `techniques`, `format` **y** un `technique` antiguo derivado (`classificationColumns()` / `toLegacyTechnique()`), para que los lectores aún no migrados (gráficas de Estadísticas) sigan funcionando hasta la fase 3. Ida y vuelta probada: `classifyLegacy(toLegacyTechnique(c)) === c` para los valores que existían antes; los nuevos (p. ej. `palm_muting`, `study`) no tienen equivalente antiguo y se omiten del espejo.
- **Lectura:** todo pasa por `getClassification()` / `useTaxonomy()` (`describe`, `summary`, `searchText`), que usa las columnas nuevas o, si una consulta no las trae, el texto antiguo.
- **Pantallas:** formulario de ejercicio (tarjetas de área con descripción, formato, técnicas por grupo de mano), Biblioteca (filtros por área, formato y técnica agrupada; etiquetas traducidas en filas y tarjetas; la búsqueda también encuentra por etiqueta), Explorar (partituras agrupadas por área), creación/detalle de rutinas y actividad reciente.
- **Pendiente:** la importación por lista ya usa los tres ejes: acepta los nombres que se ven en la biblioteca, sus ids y los antiguos en inglés, sin distinguir mayúsculas ni tildes (`parseClassification`), y el tercer valor es siempre el BPM objetivo (un valor que no sea un tempo se marca en la revisión en lugar de guardarse). El panel de admin muestra el texto antiguo. La columna `technique` se eliminará cuando la fase 3 migre las gráficas.

## Notas de la fase 3

- **Agregación pura** en [lib/practiceStats.ts](../lib/practiceStats.ts): `aggregatePractice()` (minutos por área con las 6 siempre presentes; por técnica repartiendo a partes iguales entre las técnicas de un ejercicio; minutos sin técnica aparte; ignora ejercicios borrados y duraciones 0) y `untouchedAreas()`. Datos vía [hooks/usePracticeBreakdown.ts](../hooks/usePracticeBreakdown.ts), que trae `title, technique, area, techniques, format` del ejercicio (el título hace falta para clasificar herramientas de sistema en filas antiguas).
- **Estadísticas → carrusel:** "Tiempo por área" (radar de 6 ejes, tooltip con tiempo y %, leyenda con qué entra en cada área y una nota con las áreas sin práctica del periodo) sustituye al antiguo "Radar de habilidades" de 5 pilares (Velocidad/Precisión/Expresión/Ritmo/Teoría), que comparaba el texto completo de `technique` y mandaba a "Precisión" cualquier ejercicio con más de una técnica. "Tiempo por técnica" sustituye a la distribución por etiqueta antigua (que contaba Song/Solo como técnicas) y anota aparte el tiempo en ejercicios sin técnica.
- Con esto ningún gráfico lee ya `technique`. Lector restante del campo antiguo: el panel de admin. Cuando se migre se podrá dejar de escribir el espejo y eliminar la columna.
