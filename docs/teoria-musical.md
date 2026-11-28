# Teoría musical

Curso de teoría por niveles dentro de la app (`/theory`), basado en el material de *Armonía y composición* del profesor del usuario, **con su permiso**, y adaptado al formato de la app (lecciones cortas, ejemplos para escuchar, preguntas y ejercicios que se corrigen solos, conexión con las herramientas de práctica).

- Los escaneos originales están en `/teoria/` (**ignorado por git**: no se publican). Para leerlos sin dependencias, las páginas son JPEG incrustados y se extraen con un script de Pillow (los streams pueden terminar en `stream\r`, sin `\n`).
- El contenido es **solo en español** por ahora; en inglés la app avisa de ello.
- **Sin crédito visible ni preguntas de comprobación intermedias**: el usuario pidió quitarlos (no aportan en este formato). Las lecciones se completan al pulsar el botón; las que tienen ejercicios exigen ≥ 80 %.

## Estado

| Nivel | Fuente | Lecciones |
|---|---|---|
| I · Fundamentos | "Nivel I - Armonía y Composición" + **ritmo** (pulso, compás, negras a corcheas, silencios) | 8 |
| II · Acordes | Tríadas, séptimas, escalas armonizadas, pentatónica sobre acordes + **inversiones y tríadas por cuerdas**, **ritmo** (semicorcheas, puntillo, ligadura, síncopa, tresillos, swing, 6/8) y **blues** (12 compases, escala de blues, blues mayor) | 8 |
| III · Escala mayor y tensiones | Escala mayor, posiciones, campo armónico, funciones, cadencias, tensiones + **notas guía y voicings shell** | 8 |
| IV · Menores, arpegios y dominantes | Menores natural/armónica, arpegios, dominantes secundarios, IIm7 relativos, análisis de Fly Me to the Moon y Bunko + **voicings drop 2** | 9 |
| V · Armonía menor | Menor melódica, campo armónico menor, funciones y cadencias, análisis melódico, análisis de Minor Mishap y Misty | 7 |
| VI · Modos | Modos (con audio de cada uno sobre bordón), sonoridad, intercambio modal, análisis de Look to the Sky | 5 |
| VII · Modos en profundidad | Familias de modos y escala madre, armonizar modos | 3 |
| VIII · Análisis y modulación | **Escrito para la app**: método completo de análisis + disminuidos, intercambio modal en profundidad, modulación | 4 |
| IX · Escalas avanzadas | Hirajoshi (escaneo) + **escrito para la app**: modos de la menor armónica, de la menor melódica y de la Hirajoshi | 5 |

Cada nivel termina con una lección **"Entrena el oído"** (intervalos, calidad de acordes, cadencias, escalas y modos sobre bordón, dominantes secundarios, préstamos), que cuenta como ejercicio (≥ 80 %). Las partes en **negrita** no están en los escaneos: se añadieron a propuesta propia (blues, ritmo, inversiones, notas guía, drop 2, oído) tras pedir el usuario que se aplicaran todas las mejoras.

Orden pedido por el usuario: los modos de las menores van en el IX (no junto a los griegos del VII) porque son más avanzados y tienen más sentido tras el análisis y el intercambio modal del VIII.

Los análisis de standards van como lecciones finales del nivel cuyo contenido aplican. Muestran **solo progresiones y análisis en grados** (más un resumen en prosa del análisis melódico), nunca la partitura ni la letra (derechos de terceros). Los ejemplos melódicos del análisis melódico son nuevos, escritos para la app.

Nota: "Acordes de Tríada" lleva "Nivel II" en el pie, así que va en el nivel II.

## Código

| Pieza | Archivo |
|---|---|
| Formato (tipos de nivel, lección y bloques) | [lib/theory/types.ts](../lib/theory/types.ts) |
| Contenido (un archivo por nivel) | [lib/theory/content/](../lib/theory/content/) |
| Índice de niveles (los no escritos muestran sus temas) | [lib/theory/index.ts](../lib/theory/index.ts) |
| Motor de notas e intervalos con ortografía correcta (Gb + 2ª m = Abb) | [lib/theory/notes.ts](../lib/theory/notes.ts) |
| Etiquetas en español, audio (Web Audio), progreso (localStorage) | `lib/theory/labels.ts`, `audio.ts`, `progress.ts` |
| Pentagrama SVG | [components/theory/Staff.tsx](../components/theory/Staff.tsx) |
| Renderizado de bloques, preguntas y ejercicios | [components/theory/LessonBlocks.tsx](../components/theory/LessonBlocks.tsx) |
| Páginas | `app/[locale]/(dashboard)/theory/page.tsx` (mapa) y `theory/[level]/[lesson]/page.tsx` |

### Bloques disponibles
`heading`, `text` (admite `**negrita**` y `*cursiva*`), `callout` (`tip` = "un dato interesante", `rule` = regla, `guitar` = aplicación en la guitarra), `list`, `table`, `noteRow` (fila de notas con T/S entre ellas), `staff` (notas en pentagrama, clave de sol o fa, grupos = notas a la vez, `playable`; el ancho de cada grupo se adapta a su etiqueta), `listen` (botones de escuchar; `both` = melódico y luego armónico), `chords` (diagramas de acorde con etiquetas T/3/5/7 calculadas por el motor y tónica en dorado. Con `rootString` (+ `near`) la digitación sale de la **base del panel de acordes** vía `lib/theory/voicings.json`, generado con `npm run theory:voicings` desde `data/chords.json`; `frets` queda de respaldo. Sin `rootString`, `frets` se dibuja tal cual: formas que la base no tiene, como tríadas en 3 cuerdas, shells, drop 2 o el m7(b5) estándar), `intervalDrill` (modos `findNote`, `nameInterval`, `buildChord`, `diatonic`, `buildScale`, `degreeChord` —tétrada de un grado en cualquier escala o modo—, `analysis` —grado, `V/…`, `susV/…` o préstamo (`IVm`, `bVI`, `bVII`…) en tonalidad mayor; acepta todas las lecturas válidas de un dominante ambiguo—, `secondaryDominant`, `parentScale` —escala madre de un modo de la mayor, de las menores o de la Hirajoshi— y `findKey` —tonalidad de un fragmento—, todos corregidos por el motor), `fretboard` (una posición de la escala o arpegio por grados, calculada con el **mismo algoritmo que el panel de escalas** (`lib/scalePositions.ts`): digitaciones a medida o 3/2 notas por cuerda, caja de 5 trastes para escalas de 6 notas; `from` elige la posición que empieza más cerca de ese traste y un bloque no repite posiciones; en móvil, varias ventanas pasan a carrusel horizontal), `scaleListen` (botones que tocan cada escala/modo sobre un bordón en la misma tónica), `earQuiz` (oído: modos `interval`, `chord`, `scale` sobre bordón y `progression`; preguntas aleatorias en una tonalidad al azar, generadas al pulsar Empezar para no romper la hidratación), `rhythm` (notación rítmica en una línea con vigas, puntillos, ligaduras, tresillos y silencios, conteo debajo, salto de línea cada 2 compases y reproducción con claqueta; tokens `w h q e s te`, `.` puntillo, prefijo `r` silencio, sufijo `_` ligadura, `|` barra), `progression` (compases con grado encima y acorde debajo, se puede escuchar; los acordes con tensiones entre paréntesis o `alt` suenan como su tétrada) y `practice` (enlace a una herramienta de la app).

Los enlaces de práctica a la improvisación pasan `trackId=new&key=A&tonality=minor`: el panel se abre con la tonalidad puesta y sugiere sus escalas.

### Criterios al transcribir
- Mantener el **orden y las explicaciones** del original; reescribir para leer en pantalla (párrafos cortos, tablas en lugar de listas largas).
- Añadir: destacados de **guitarra** (traste = semitono, clave de sol una octava por encima, unísonos para afinar…), **ejemplos para escuchar** y convertir las hojas de ejercicios en ejercicios interactivos. Las tareas abiertas del original (armar posiciones, componer una melodía) van como destacado de guitarra.
- Digitaciones: posiciones estándar (tónica en 6ª, 5ª y 4ª cuerda) comprobadas con el motor (todas las notas son del acorde y están las cuatro).
- Pitches en notación científica (`C4`, `F#4`); intervalos con la notación del curso (`2m`, `3`, `4aum`, `5dism`…).
- Completar lección: ≥ 80 % en los ejercicios, si los tiene.

### Verificación
- El motor resuelve los 48 ejercicios de la hoja del Nivel I (incluidos Abb y F##) y los de tríadas y tétradas del Nivel II (A#m7 = A# C# E# G#, C°7 = C Eb Gb Bbb); las armonizaciones salen con las cualidades del original y las tablas de pentatónicas sobre acordes coinciden con las del profesor.
- Niveles III–VII: campos armónicos mayor, de las tres menores y de los siete modos sobre La (coinciden con la hoja de intercambio modal), las 28 respuestas de la hoja de dominantes secundarios (`analyzeChord`), la tabla de dominantes secundarios y la escala madre de cada modo.
- Fe de erratas del original corregidas al transcribir: *Summertime* es de *Porgy and Bess* (no de *Rhapsody in Blue*); en la tabla de dominantes, V7/III en Mib es D7 (no G7); el locrio parte del VII grado.
- Las lecciones se pueden renderizar con `react-dom/server` en Node (stubs para CSS modules y `next/link`) para detectar errores sin navegador, y los SVG del pentagrama rasterizarse con Pillow usando `C:/Windows/Fonts/seguisym.ttf` para revisar la colocación de la clave.

## Pendiente / ideas
- Progreso en Supabase (ahora en el navegador) y tiempo de lectura contado en el área *Teoría y diapasón* de las estadísticas.
- Entrenador de intervalos de oído (el panel actual de oído es de acordes).
