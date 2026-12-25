# Canción con audio (tab + grabación sincronizadas)

Plan para unir la tablatura de una canción con las herramientas de práctica sobre la grabación (velocidad, tono, bucle, marcadores), al estilo Songsterr / Songsteer.

## Punto de partida (diciembre 2026)

- **Canción con tab** (Mi Biblioteca, formato canción): se reproduce con alphaTab y su propio reloj de compases y tempo.
- **Repertorio > "Practicar con la grabación"** (`AudioPlayerPanel`, `useAudioPlayer`, `lib/stretchWorklet.ts`): MP3 decodificado en el navegador, velocidad y tono independientes, bucle A‑B (con trainer), modo de canal, marcadores y forma de onda. Local en IndexedDB; nube con límites para Pro (`lib/audioCloud.ts`).
- **YouTube**: `hooks/useYouTubePlayer.ts`, usado solo en Improv para backing tracks.
- Problema: las herramientas de audio están enterradas en un submenú, desconectadas de la tab, y la canción no sabe que tiene una grabación.

## Decisiones

| Tema | Decisión |
|---|---|
| Dónde vive | **En la canción con tab.** La canción es el contenedor: puede tener tab, audio o ambos. |
| Fuentes de audio | MP3 subido **o** enlace de YouTube, en dos niveles de capacidad. |
| Sincronía | **Puntos manuales** "compás N = segundo X" (inicio y cambios de sección). |
| Almacenamiento | Igual que hoy: MP3 local (IndexedDB) y nube Pro con los límites actuales. |
| Repertorio | Pasa a ser una entrada rápida: subir un MP3 crea una "canción solo audio" que luego se puede enriquecer con tab. |

## Dos niveles de fuente

YouTube se incrusta con su iframe: no hay acceso al audio, y extraerlo en servidor incumple sus términos. Por eso:

| Capacidad | MP3 | YouTube |
|---|---|---|
| Velocidad (conserva tono) | ✔ (worklet) | ✔ (`playbackRate`) |
| Tono independiente | ✔ | ✘ |
| Bucle A‑B | ✔ (con trainer) | ✔ (por seek, menos preciso) |
| Forma de onda y marcadores sobre onda | ✔ | ✘ (marcadores sí, por tiempo) |
| Modo de canal | ✔ | ✘ |
| Puntos de sincronía con la tab | ✔ | ✔ |

Lo que falta en YouTube aparece desactivado con una nota breve, no oculto.

## Experiencia

- Pantalla única de canción: tab arriba, franja de audio debajo y transporte unificado (play, velocidad, tono, bucle, marcadores).
- "Añadir audio" ofrece subir MP3 o pegar enlace de YouTube.
- Sin puntos de sincronía, tab y audio se usan por separado (cada uno con su transporte). Con puntos, el cursor de la tab sigue al audio y viceversa.
- Los bucles pueden definirse por compases; tab y audio los respetan a la vez.
- Seguir las reglas de [ui-sala-practica.md](ui-sala-practica.md): una línea de título + ⓘ, ayudas largas tras el ⓘ, controles en barra compacta, sin párrafos de ayuda visibles por defecto.

## Sincronía

- Modelo: lista ordenada de puntos `{ bar, time }`. Entre dos puntos se interpola linealmente (compás → segundo); antes del primero y después del último se extrapola con el tempo de la tab.
- Alta de puntos: (a) tecla "marcar aquí" mientras suena, asociando al compás del cursor de la tab; (b) arrastrando un punto sobre la forma de onda (MP3) o editando el tiempo (YouTube).
- Si el desajuste estimado entre puntos lejanos es grande (tempo variable, rubato), sugerir "añade un punto por sección".
- La edición de puntos es opcional: el flujo básico no la exige.

## Datos

- Vínculo canción ↔ audio: `source` (`file` | `youtube`), `fileId` (id local/nube) o `videoId`, y `syncPoints[]`. Se guarda en la nube junto a la canción.
- Estado de práctica (velocidad, tono, bucle, marcadores) ya existe en `AudioPracticeState`; se reutiliza ligado a la canción.
- Si el MP3 no está en el dispositivo, se pide volver a subirlo (se reconoce por `audioFileId`).
- Sin migración destructiva: la canción sin audio sigue igual.

## Fases

1. **Extraer un reproductor de audio reutilizable** de `AudioPlayerPanel` (hook + UI de transporte, onda, bucle, marcadores) para poder alojarlo dentro del reproductor de canción.
2. **Vincular audio a canción**: modelo de datos, "Añadir audio" (solo MP3), persistencia local/nube y reconexión del archivo.
3. **Puntos de sincronía y seguimiento en la tab**: reloj compartido entre alphaTab y el audio, edición de puntos, bucle por compases. Es la fase más difícil.
4. **Fuente YouTube** con el nivel reducido (reutilizando `useYouTubePlayer`).
5. **Redirigir Repertorio**: la herramienta de audio crea una "canción solo audio"; retirar el panel antiguo o dejarlo como atajo.

## Estado

- **Fase 1 hecha**: `hooks/useAudioPractice.ts` (estado de práctica), `components/player/panels/audio/PracticeControls.tsx` (controles) y `AudioPlayerPanel` reducido a gestión de archivos y nube.
- **Fase 2 hecha**: migración `20261216_exercise_audio.sql` (tabla `exercise_audio`, solo el vínculo por usuario), `lib/exerciseAudio.ts` y `components/player/SongAudio.tsx`, montado bajo la partitura en `GuitarPlayer`. Sección plegable "Audio de la canción"; el MP3 se decodifica solo al abrirla; sin atajos de teclado propios (Space y letras siguen siendo de la tab). Tab y audio todavía tienen cada uno su transporte.
- **Fase 3 hecha (sin probar en navegador)**: `lib/songSync.ts` (mapa compás ↔ segundo, lineal entre puntos y a ritmo de la tab fuera de ellos), `hooks/useSongSync.ts` (el cursor de alphaTab sigue al audio con `api.tickPosition`, clic en un compás lleva el audio allí, nunca suenan a la vez) y el panel "Sincronizar con la tab" en `SongAudio`. El synth de alphaTab no suena mientras sigue al audio: solo se mueve su cursor. Los compases con repeticiones se tratan en su primera pasada. Bucles por compases: seleccionar compases en la tab hace bucle de ese pasaje del audio.
- **Ubicación definitiva: sección del panel lateral** (diciembre 2026). Bajo la tab pasaba desapercibido en tabs largas, y una barra fija que se abría desde Herramientas tampoco convenció. Ahora "Audio de la canción" es una sección propia del panel lateral, entre Reproducción y Herramientas:
  - Sin audio: botón "＋ Añadir audio" y una línea de ayuda.
  - Con audio: tarjeta como la de una pista (nombre, menú ⋯ con cambiar/quitar, Play, posición, velocidad, tono en semitonos, volumen), y debajo filas de herramienta: "Bucle del audio" (A/B aquí, o seleccionando compases en la tab cuando hay sincronía), "La tab sigue al audio" y "Sincronizar con la tab" (lista de puntos).
  - Se carga sola al abrir la canción (tras la tab). Lo avanzado (onda, marcadores, canales, cents, trainer) se queda en Entrenamiento > Repertorio.
  - El editor de ejercicio (crear y editar) tiene además el campo opcional "Audio de la canción" (`ExerciseAudioField`) con "el compás 1 empieza en el segundo N", que crea el primer punto de sincronía. La sincronía fina se hace al practicar: no se puede calcular sola sin analizar el audio.
- **Fase 4 hecha (sin probar en navegador)**: fuente YouTube. `hooks/useYouTubeSource.ts` expone la misma interfaz que el reproductor de MP3 (`PracticePlayer` en `hooks/useAudioPlayer.ts`), así que velocidad, bucle (A/B o compases de la tab) y sincronía funcionan igual. En el panel lateral: "Subir MP3" / "YouTube" (pegar enlace); el vídeo se ve en la tarjeta (200 px de alto, mínimo que pide YouTube) y el tono aparece desactivado ("solo con MP3"). Velocidad en pasos de 25 % (las velocidades propias de YouTube). El título del vídeo se guarda en el vínculo cuando carga. El editor de ejercicio también acepta un enlace de YouTube. No se guarda el estado de práctica (velocidad, bucle) de los vídeos entre sesiones; sí los puntos de sincronía.
- **Transporte único (tras probar la fase 4)**: tener que darle al play del vídeo para que se moviera la tab, y que la tab no moviera el vídeo, eran dos mecanismos separados. Ahora, con el audio cargado (MP3 o vídeo), **el Play general del panel lateral (y Espacio, Esc, L) controla el audio**, la tab lo sigue siempre, un clic en la tab lleva el audio a ese tiempo y seleccionar compases hace bucle de ese pasaje. El synth de alphaTab no suena (Evaluar se oculta mientras tanto). La única configuración es el **Inicio** (segundo del audio donde empieza el compás 1: botón "Aquí" con la canción sonando, y ±0,1 s). El mapa usa el tempo de la propia tab (cambios de tempo y repeticiones, `buildTimeline` en `lib/songSync.ts`), no una media. Se quitaron del panel el Play propio, la barra de posición, el bucle A/B, "La tab sigue al audio" y la lista de puntos.
- **Fase 5 hecha (sin probar en navegador)**: Entrenamiento > Repertorio se queda como atajo y entrada rápida. Con un MP3 abierto, **"Guardar como canción"** crea un ejercicio propio (área repertorio, formato canción, sin tab) con ese audio vinculado; después el botón pasa a **"Añadir tablatura"** (lleva al editor). Si el MP3 ya es de una canción, lo dice ("En tu biblioteca como …") y ofrece abrirla (o añadir la tab si no la tiene). Abrir en el reproductor una canción **solo audio** muestra la herramienta de audio completa (onda, marcadores, bucle…) con su grabación cargada y una línea "Añade la tablatura"; si solo tiene un vídeo de YouTube, lo muestra en grande con «Tocar encima» y tres velocidades (`VideoOnlySong`). En los dos casos la tablatura se añade ahí mismo. Al subir la tab desde el editor, la canción pasa al modo tab + audio con transporte único. Componentes: `AudioOnlySong`, `findSongForFile` en `lib/exerciseAudio.ts`, prop `exerciseId` de `AudioPlayerPanel`. Crear la canción cuenta para el límite de ejercicios del plan gratuito.
- **Un solo bloque de sonido (tras la fase 5)**: "Audio de la canción" y "Sonido de guitarra" eran dos secciones del panel para lo mismo, qué suena al darle a Play, y lo cargaban. Ahora, bajo Play, un interruptor **Tablatura | Grabación** elige qué suena y debajo solo aparecen los ajustes de lo elegido: con Tablatura, el sonido de guitarra (de la partitura, clean, crunch…); con Grabación, la tarjeta del audio (o "Subir MP3" / "YouTube" si no tiene). En modo Grabación se ocultan también lo que solo afecta al synth: Evaluar, click de la pista, cuenta atrás y la mezcla de pistas (volumen, mute, solo); la lista de pistas queda solo para elegir cuál ver, si hay más de una. El interruptor empieza en Grabación si la canción tiene audio vinculado. Con Grabación elegida pero sin audio cargado, Play está desactivado (el synth no hace de sustituto). El audio sigue montado aunque se elija Tablatura (no se pierde lo cargado), pausado; el MP3 solo se decodifica cuando se elige Grabación.
- **El interruptor nombra la fuente**: "Grabación" confundía (suena a grabarte tú, y eso es Evaluar). La segunda opción se llama como lo que tiene la canción: **YouTube** (icono de play genérico en monocromo, no el logo oficial) o **MP3** (una nota), y **Audio** mientras no tiene ninguno.
- **Velocidad = BPM de la cabecera**: la tarjeta del audio ya no tiene control de velocidad. La grabación suena a `BPM de la cabecera / tempo de la tab`, la misma proporción que el synth, así que cambiar el BPM cambia la velocidad del MP3 o del vídeo al momento. Límites del reproductor: 25–150 %. YouTube puede redondear a sus velocidades propias; la sincronía no se ve afectada (la tab sigue la posición real del vídeo).

## Riesgos y puntos abiertos

- **Reloj compartido**: alphaTab tiene su propio reloj; hay que decidir si el audio manda (cursor de la tab sigue al audio) o si se usa el modo de media externa de alphaTab. Prototipar antes de la fase 3.
- **Precisión del bucle en YouTube**: el seek del iframe tiene latencia; el bucle puede "cortar" con jitter. Aceptado como limitación del nivel reducido.
- **Tempo variable**: con solo el inicio, una grabación que no sigue el tempo de la tab (en directo, rubato) se desajusta. El modelo admite más puntos (`sync_points`), pero la UI hoy solo expone el inicio, a petición del usuario (sin menús extra).
- **Derechos de autor**: el audio de usuario es local; la nube Pro queda como hoy. YouTube solo se incrusta.
- **Límite de duración**: 15 min por archivo (`MAX_DURATION_S`), se mantiene.
