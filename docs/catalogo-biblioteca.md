# Catálogo en la biblioteca y Entrenamiento

Cómo llegan los ejercicios base del catálogo a la biblioteca de cada usuario. Formato del contenido en [content/catalog/README.md](../content/catalog/README.md). Estado en [roadmap-funcionalidades.md](roadmap-funcionalidades.md).

## 13. Ejercicios base en la biblioteca + Entrenamiento ✅

**Antes:** "Añadir a biblioteca" copiaba la fila del ejercicio de sistema (`forked_from`), practicar desde Explorar no registraba nada (modo preview), las copias no recibían correcciones y consumían el límite gratuito. Los ejercicios extra quedaban escondidos en Explorar y la biblioteca de un usuario nuevo estaba vacía.

**Ahora** — migraciones [20261130_catalog_library.sql](../supabase/migrations/20261130_catalog_library.sql) y [20261201_catalog_in_library.sql](../supabase/migrations/20261201_catalog_in_library.sql), [lib/library.ts](../lib/library.ts):
- `exercises` con `user_id` nulo = catálogo. Columnas: `slug` (las herramientas usan el nombre del modo del player), `kind` (`score` | `tool`), `translations` (texto por idioma, leído con `useTranslatedExercise`) y `source_id` (copia propia hecha con "Duplicar para editar").
- **Ejercicios base:** todos los `score` del catálogo aparecen en la biblioteca de todos los usuarios (insignia "Base", filtro "Origen"). Un ejercicio nuevo en el catálogo llega a todos sin hacer nada. El usuario puede ocultarlo (se recupera al final de la biblioteca) o duplicarlo para editarlo.
- `library_items` guarda solo las decisiones del usuario sobre un ejercicio base: `hidden` y su `bpm_goal`. La vista `library_exercises` junta lo propio y lo base no oculto.
- Practicar un ejercicio base registra la práctica sobre la fila del catálogo (y lo vuelve a mostrar si estaba oculto). El player se abre siempre por `?id=`.
- Los ejercicios base no consumen el límite gratuito; duplicar sí.
- **Entrenamiento** (`/training`, antes Explorar): solo las actividades interactivas (`kind = 'tool'`), agrupadas por área, con minutos y sesiones de cada una.

**Hecho después (2026-12-02/03):** colecciones por área, rutinas plantilla y configuraciones de herramientas (Oído, Improvisación); ver el punto 13 en [roadmap-funcionalidades.md](roadmap-funcionalidades.md). Más adelante: gestionar el catálogo desde el panel de admin.


## Ficha del ejercicio y vista previa de la tablatura

`/library/[id]` enseña primero qué es y cómo va, y después lo que se puede cambiar ([`ExerciseOverview`](../components/library/ExerciseOverview.tsx)): «Tocar» es el único botón principal; debajo, el principio de la partitura con «Escuchar» (tono simple al tempo sugerido) y la curva de tempo con lo subido desde el primer día. En un ejercicio base se cambia el objetivo sin salir de la página; en uno propio, el formulario va debajo.

- **Imagen de un ejercicio** (`exerciseArt` en [`lib/tabPreview.ts`](../lib/tabPreview.ts)): portada del disco, si no su tablatura, si no el icono del área. La portada manda siempre, también sobre un PDF. En la ficha salen las dos: la portada identifica la canción y la partitura va en su tarjeta.
- **Marco en listas** (`framed`, en Biblioteca y Rutinas): todos miden igual, a la medida de la tablatura. La portada, cuadrada, va entera y nítida en el centro, y ella misma, desenfocada y oscurecida, llena los lados. No se recorta ni se deja sin marco, para que la lista no pierda alineación.
- **De dónde sale la tablatura:** del catálogo, de `lib/catalog/previews.json` (lo escribe `npm run catalog`: los 8 primeros compases desde el primero con notas). De un Guitar Pro propio, se lee el archivo en el navegador con alphaTab la primera vez y se guarda en `localStorage` (los 60 últimos). PDF y herramientas no tienen.
- **En la biblioteca:** «En curso» son siempre tarjetas grandes; el resto, filas o tarjetas según se elija, con la misma imagen. El título abre la ficha. La tablatura se carga al acercarse a la pantalla y los archivos propios se leen de uno en uno, para no bloquear una biblioteca grande. Sin tocar: «Sin tocar» y el rango de BPM; tocado: tempo frente a la meta.
- **Sin tablatura:** en lugar de la partitura salen las notas, que se editan ahí mismo, y los botones para añadir la tablatura o la grabación ([`NotesCard`](../components/library/NotesCard.tsx), [`AttachMaterial`](../components/library/AttachMaterial.tsx)). El botón principal dice a qué tempo se va a tocar.

## Nuevo ejercicio

`/library/new` empieza por el archivo, no por el formulario: con un Guitar Pro casi todo se rellena solo.

- **Tres caminos:** soltar la tablatura, «Tengo la grabación» (MP3 o YouTube) y «Solo quiero apuntarlo». La tablatura puede llegar después.
- **Lo que se lee del archivo** ([`lib/scoreFile.ts`](../lib/scoreFile.ts), `readScoreFile` en `lib/tabPreview.ts`): el nombre, el tempo como meta y los primeros compases. «Empiezas a» se propone al 70 % de la meta, en pasos de 5. De un PDF solo sale el nombre.
- **Preguntas mínimas:** nombre, tempos, qué es y nivel (3 por defecto). El área se deduce del formato (`areaOfFormat`) hasta que se elige a mano en «Más detalles», con técnicas, notas y grabación.
- **«Empiezas a» se cumple:** un ejercicio propio nunca tocado abre la sala a ese tempo (`openingBpm` en `lib/bpmGoal.ts`); los del catálogo siguen abriendo al tempo de su partitura.
