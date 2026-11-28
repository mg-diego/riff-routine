# Teoría musical

Curso de teoría por niveles dentro de la app (`/theory`), basado en el material de *Armonía y composición* del profesor del usuario, **con su permiso**, y adaptado al formato de la app (lecciones cortas, ejemplos para escuchar, preguntas y ejercicios que se corrigen solos, conexión con las herramientas de práctica).

- Los escaneos originales están en `/teoria/` (**ignorado por git**: no se publican). Para leerlos sin dependencias, las páginas son JPEG incrustados y se extraen con un script de Pillow (los streams pueden terminar en `stream\r`, sin `\n`).
- El contenido es **solo en español** por ahora; en inglés la app avisa de ello.
- **Sin crédito visible ni preguntas de comprobación intermedias**: el usuario pidió quitarlos (no aportan en este formato). Las lecciones se completan al pulsar el botón; las que tienen ejercicios exigen ≥ 80 %.

## Estado

| Nivel | Fuente | Estado |
|---|---|---|
| I · Fundamentos | "Nivel I - Armonía y Composición" (14 págs.) | ✅ Escrito (formato validado) |
| II · Acordes | Acordes de tríada, séptima (tétradas + digitaciones), escalas armonizadas, pentatónica sobre acordes | ✅ Escrito |
| III · Escala mayor y tensiones | Escala mayor, tensiones, "Acordes con alteraciones (9ª, 13ª)" (sin nivel en el pie; encaja aquí) | Pendiente |
| IV · Menores, arpegios y dominantes | Menor natural/armónica, arpegios con 7ª, dominantes secundarios, IIm7 relativos | Pendiente |
| V · Armonía menor | Menor melódica, campo armónico menor, análisis melódico | Pendiente |
| VI · Modos | Modos de la escala mayor, intercambio modal | Pendiente |
| VII · Modos en profundidad | Modos griegos | Pendiente |
| VIII | Sin material todavía | — |
| IX · Ritmo y escalas exóticas | Lectura rítmica, Hirajoshi | Pendiente |
| Aplicación | Análisis de standards (Fly Me to the Moon, Misty, Minor Mishap, Bunko…) | Pendiente: se mostrarán **solo progresiones y análisis en grados**, no las partituras del Real Book (derechos de terceros) |

Nota: "Acordes de Tríada" lleva "Nivel II" en el pie, así que va en el nivel II.

## Código

| Pieza | Archivo |
|---|---|
| Formato (tipos de nivel, lección y bloques) | [lib/theory/types.ts](../lib/theory/types.ts) |
| Contenido | [lib/theory/content/level1.ts](../lib/theory/content/level1.ts) |
| Índice de niveles (los no escritos muestran sus temas) | [lib/theory/index.ts](../lib/theory/index.ts) |
| Motor de notas e intervalos con ortografía correcta (Gb + 2ª m = Abb) | [lib/theory/notes.ts](../lib/theory/notes.ts) |
| Etiquetas en español, audio (Web Audio), progreso (localStorage) | `lib/theory/labels.ts`, `audio.ts`, `progress.ts` |
| Pentagrama SVG | [components/theory/Staff.tsx](../components/theory/Staff.tsx) |
| Renderizado de bloques, preguntas y ejercicios | [components/theory/LessonBlocks.tsx](../components/theory/LessonBlocks.tsx) |
| Páginas | `app/[locale]/(dashboard)/theory/page.tsx` (mapa) y `theory/[level]/[lesson]/page.tsx` |

### Bloques disponibles
`heading`, `text` (admite `**negrita**` y `*cursiva*`), `callout` (`tip` = "un dato interesante", `rule` = regla, `guitar` = aplicación en la guitarra), `list`, `table`, `noteRow` (fila de notas con T/S entre ellas), `staff` (notas en pentagrama, clave de sol o fa, grupos = notas a la vez, `playable`; el ancho de cada grupo se adapta a su etiqueta), `listen` (botones de escuchar; `both` = melódico y luego armónico), `chords` (diagramas de acorde: trastes de 6ª a 1ª cuerda, etiquetas T/3/5/7 calculadas por el motor, tónica en dorado), `intervalDrill` (modos `findNote`, `nameInterval`, `buildChord` —escribir las notas de un acorde, en cualquier orden— y `diatonic` —nota a n grados dentro de una tonalidad mayor—, todos corregidos por el motor) y `practice` (enlace a una herramienta de la app).

### Criterios al transcribir
- Mantener el **orden y las explicaciones** del original; reescribir para leer en pantalla (párrafos cortos, tablas en lugar de listas largas).
- Añadir: destacados de **guitarra** (traste = semitono, clave de sol una octava por encima, unísonos para afinar…), **ejemplos para escuchar** y convertir las hojas de ejercicios en ejercicios interactivos. Las tareas abiertas del original (armar posiciones, componer una melodía) van como destacado de guitarra.
- Digitaciones: posiciones estándar (tónica en 6ª, 5ª y 4ª cuerda) comprobadas con el motor (todas las notas son del acorde y están las cuatro).
- Pitches en notación científica (`C4`, `F#4`); intervalos con la notación del curso (`2m`, `3`, `4aum`, `5dism`…).
- Completar lección: ≥ 80 % en los ejercicios, si los tiene.

### Verificación
- El motor resuelve los 48 ejercicios de la hoja del Nivel I (incluidos Abb y F##) y los de tríadas y tétradas del Nivel II (A#m7 = A# C# E# G#, C°7 = C Eb Gb Bbb); las armonizaciones salen con las cualidades del original y las tablas de pentatónicas sobre acordes coinciden con las del profesor.
- Las lecciones se pueden renderizar con `react-dom/server` en Node (stubs para CSS modules y `next/link`) para detectar errores sin navegador, y los SVG del pentagrama rasterizarse con Pillow usando `C:/Windows/Fonts/seguisym.ttf` para revisar la colocación de la clave.

## Pendiente / ideas
- Validar el formato con el Nivel I y escribir el resto.
- Progreso en Supabase (ahora en el navegador) y tiempo de lectura contado en el área *Teoría y diapasón* de las estadísticas.
- Entrenador de intervalos de oído (el panel actual de oído es de acordes).
- Diagramas de mástil (posiciones de escalas y arpegios) para los niveles II–IX, reutilizando el diapasón existente.
