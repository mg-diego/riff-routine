# Teoría musical

Curso de teoría por niveles dentro de la app (`/theory`): lecciones cortas, ejemplos para escuchar y enlaces para practicar cada tema con las herramientas de la app.

- **Contenido propio.** El curso partió de los apuntes del profesor del usuario (con su permiso), pero en diciembre de 2026 el usuario pidió que no se pareciera tanto al original: se **reescribió entero** con estructura, redacción y ejemplos propios, enfocado a la guitarra. No volver a seguir el orden ni las explicaciones de los apuntes, ni recuperar sus ejemplos (análisis de *Fly Me to the Moon*, *Bunko*, *Minor Mishap*, *Misty*, *Look to the Sky*, *Summertime*, *Love of My Life*), su terminología propia (cadencia "compuesta", "plagal alterada", flechas y corchetes en el análisis, tipos de IIm7 relativos) ni sus tablas (pentatónicas sobre acordes, intercambio modal sobre La, siete posiciones desde cada nota).
- Los escaneos siguen en `/teoria/` (**ignorado por git**: no se publican) solo como referencia del temario.
- **Sin ejercicios corregidos, sin quiz de oído y sin requisito para completar**: el usuario pidió quitarlos. Las lecciones se completan con el botón. Para practicar de oído se enlaza al entrenador de la app (`/practice?mode=earTraining`).
- El contenido es **solo en español** por ahora.

## Estado

| Nivel | Lecciones |
|---|---|
| I · Fundamentos | Las doce notas (en el mástil) · Partitura y tablatura · Ritmo · Intervalos · Cómo suena cada intervalo |
| II · Acordes | Tríadas (y sus) · Séptimas · Inversiones · Melodías a dos voces · Una pentatónica, muchos acordes · Ritmo · Blues |
| III · Escala mayor y armonía tonal | Escala mayor y armaduras · Posiciones · Acordes de la tonalidad · Funciones · Cadencias · Notas guía · Tensiones |
| IV · Menores, arpegios y dominantes | Menor natural · Menor armónica · Arpegios · Drop 2 · Dominantes secundarios y sustitutos · II – V · Análisis de *All of Me* y *Autumn Leaves* |
| V · Armonía menor | Menor melódica · Acordes en menor · Cadencias en menor (andaluza, picardía) · Melodía y armonía · Blues menor · Análisis de *Blue Bossa* |
| VI · Modos | Siete modos por brillo · Cómo suena cada modo · Un modo por acorde · Análisis de *So What* |
| VII · Modos en profundidad | Escala madre y paralelo · Que suene a modo · Riffs y bases modales |
| VIII · Análisis y modulación | Método de análisis + disminuidos · Intercambio modal · Modulación |
| IX · Escalas avanzadas | Modos de la menor armónica · Modos de la menor melódica · Hirajoshi · Modos de la Hirajoshi |

Los análisis de standards muestran **solo progresiones y análisis en grados**, nunca partitura ni letra (derechos de terceros). Los ejemplos melódicos son propios.

## Código

| Pieza | Archivo |
|---|---|
| Formato (tipos de nivel, lección y bloques) | [lib/theory/types.ts](../lib/theory/types.ts) |
| Contenido (un archivo por nivel) | [lib/theory/content/](../lib/theory/content/) |
| Índice de niveles (los no escritos muestran sus temas) | [lib/theory/index.ts](../lib/theory/index.ts) |
| Motor de notas e intervalos con ortografía correcta (Gb + 2ª m = Abb) | [lib/theory/notes.ts](../lib/theory/notes.ts) |
| Etiquetas en español, audio (Web Audio), progreso (localStorage) | `lib/theory/labels.ts`, `audio.ts`, `progress.ts` |
| Pentagrama SVG | [components/theory/Staff.tsx](../components/theory/Staff.tsx) |
| Renderizado de bloques | [components/theory/LessonBlocks.tsx](../components/theory/LessonBlocks.tsx) |
| Páginas | `app/[locale]/(dashboard)/theory/page.tsx` (mapa) y `theory/[level]/[lesson]/page.tsx` |

### Bloques disponibles
`heading`, `text` (admite `**negrita**` y `*cursiva*`), `callout` (`tip` = "un dato interesante", `rule` = regla, `guitar` = aplicación en la guitarra), `list`, `table`, `noteRow` (fila de notas con T/S entre ellas), `staff` (notas en pentagrama, clave de sol o fa, grupos = notas a la vez, `playable`; el ancho de cada grupo se adapta a su etiqueta), `listen` (botones de escuchar; `both` = melódico y luego armónico), `chords` (diagramas de acorde con etiquetas T/3/5/7 calculadas por el motor y tónica en dorado. Con `rootString` (+ `near`) la digitación sale de la **base del panel de acordes** vía `lib/theory/voicings.json`, generado con `npm run theory:voicings` desde `data/chords.json`; `frets` queda de respaldo. Sin `rootString`, `frets` se dibuja tal cual: formas que la base no tiene, como tríadas en 3 cuerdas, shells, drop 2 o el m7(b5) estándar), `fretboard` (una posición de la escala o arpegio por grados, calculada con el **mismo algoritmo que el panel de escalas** (`lib/scalePositions.ts`): digitaciones a medida o 3/2 notas por cuerda, caja de 5 trastes para escalas de 6 notas; `from` elige la posición que empieza más cerca de ese traste y un bloque no repite posiciones; en móvil, varias ventanas pasan a carrusel horizontal), `scaleListen` (botones que tocan cada escala/modo sobre un bordón en la misma tónica), `rhythm` (notación rítmica en una línea con vigas, puntillos, ligaduras, tresillos y silencios, conteo debajo, salto de línea cada 2 compases y reproducción con claqueta; tokens `w h q e s te`, `.` puntillo, prefijo `r` silencio, sufijo `_` ligadura, `|` barra), `progression` (compases con grado encima y acorde debajo, se puede escuchar; los acordes con tensiones entre paréntesis o `alt` suenan como su tétrada) y `practice` (enlace a una herramienta de la app).

Los enlaces de práctica a la improvisación pasan `trackId=new&key=A&tonality=minor`: el panel se abre con la tonalidad puesta y sugiere sus escalas.

### Criterios de redacción
- Escribir para la pantalla y para guitarristas: párrafos cortos, tablas, destacados de **guitarra**, **ejemplos para escuchar** y un enlace de práctica cuando lo haya.
- Digitaciones: posiciones estándar (tónica en 6ª, 5ª y 4ª cuerda) comprobadas con el motor.
- Pitches en notación científica (`C4`, `F#4`); intervalos con la notación del curso (`2m`, `3`, `4aum`, `5dism`…).
- Las progresiones solo usan símbolos que entiende `parseChordLoose` (no hay power chords "5": usar la tríada).

### Verificación
- `npx tsc --noEmit` y un script con `npx jiti` (en el scratchpad) que recorre `LEVELS` y comprueba que todos los acordes de las progresiones se parsean, que los pitches son válidos, que las escalas existen y que cada compás de los bloques `rhythm` suma lo que pide su compás.
- Las lecciones se pueden renderizar con `react-dom/server` en Node (stubs para CSS modules y `next/link`), y los SVG del pentagrama rasterizarse con Pillow usando `C:/Windows/Fonts/seguisym.ttf`.

## Pendiente / ideas
- Progreso en Supabase (ahora en el navegador) y tiempo de lectura contado en el área *Teoría y diapasón* de las estadísticas.
