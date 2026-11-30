# Roadmap de funcionalidades (análisis de referencia)

Documento de trabajo para ir incorporando funcionalidades poco a poco. Sale del análisis (noviembre 2026) de una app web de práctica de guitarra parecida a RiffRoutine: se revisaron sus páginas públicas y la app con una cuenta nueva y vacía. Aquí solo se recogen **funcionalidades e ideas**, sin nombres, marcas ni datos de terceros.

Cada bloque tiene: qué hace la app de referencia, cómo adaptarlo aquí, qué datos necesita, por dónde empezar en el código y cuándo darlo por terminado.

---

## Estado

| # | Funcionalidad | Prioridad | Estado |
|---|---|---|---|
| 0 | Motor de metrónomo preciso + indicador de pulso | — | ✅ Hecho |
| 2 | Controles de metrónomo (compás, subdivisión, % velocidad, entrada, atajos) | Alta | ✅ Hecho |
| 1 | Objetivos de tempo por hitos | Alta | ✅ Hecho (requiere migración SQL) |
| 3 | Rotación ("mantenlo en tus manos") | Alta | ✅ Hecho (requiere migración SQL) |
| T | Taxonomía de ejercicios (área · técnicas · formato) — ver [taxonomia-ejercicios.md](taxonomia-ejercicios.md) | **Alta (en curso)** | Fases 1–3 hechas; siguiente: plan automático (fase 4) |
| TM | Teoría musical por niveles — ver [teoria-musical.md](teoria-musical.md) | **Alta** | Niveles I–IX escritos (VIII y parte del IX sin escaneo, escritos para la app) con análisis de standards |
| 4 | Plan automático por tiempo disponible | Media | Pendiente (tras taxonomía) |
| 5 | Entrenador de tempo en el metrónomo (rampa / lento-rápido) | Media | ✅ Hecho |
| 6 | Registro manual de práctica (sin temporizador) | Media | Pendiente |
| 7 | Reparto por categorías en Estadísticas | Media | ✅ Hecho (fase 3 de la taxonomía) |
| 8 | Exportar CSV (sesiones, canciones, resumen) | Baja | Descartado por ahora |
| 9 | Retos diarios | Baja | Pendiente |
| 10 | Afinador por micrófono | Baja | Pendiente |
| 11 | Apuestas grandes (puntuación por micro, modo espera, social) | Exploratorio | — |
| 12 | Entrada de audio por línea (interfaz) + evaluación rítmica | Media | Fase 1 hecha + evaluación por notas esperadas (tab de velocidad y Guitar Pro); falta probar con interfaz real; siguiente: afinador (fase 2) |
| 13 | Catálogo + biblioteca sin copias (guardar en vez de copiar) | **Alta** | Fase 1 hecha (requiere migración SQL); siguiente: colecciones y rutinas plantilla (fase 2) |

---

## 0. Motor de metrónomo ✅

**Problema que había:** `setInterval` en el hilo principal (clics irregulares con carga de alphaTab/timer), cada cambio de BPM reiniciaba el pulso (al teclear "120" pasaba por 1 → intervalo de 60 s), acento casi inaudible y sin referencia visual.

**Cómo está ahora** — [hooks/useMetronome.ts](../hooks/useMetronome.ts):
- Patrón "two clocks": un ticker cada 25 ms (en un Web Worker para que no lo frene una pestaña en segundo plano; con *fallback* a `setInterval`) programa los clics con 120 ms de antelación sobre el reloj de `AudioContext`.
- Cambios de BPM/compás/subdivisión se aplican al vuelo sin reiniciar. BPM fuera de 30–300 se ignora (valores intermedios al teclear).
- Cada ejecución usa su propio `GainNode` de salida: al parar se desconecta y se silencian los clics ya programados.
- Indicador visual: cola de tiempos de pulso leída con `requestAnimationFrame`, compensando `outputLatency` para que el punto se ilumine cuando el clic suena de verdad.
- Sonidos (`CLICKS`): acento 1760 Hz, pulso 880 Hz (una octava), subdivisión 1320 Hz muy suave, entrada 1175 Hz senoidal más larga.

## 2. Controles del metrónomo ✅

UI en [components/player/MetronomeControls.tsx](../components/player/MetronomeControls.tsx) (+ `.module.css`), montada en [PlayerHeader.tsx](../components/player/PlayerHeader.tsx). Lógica de BPM por teclado en [hooks/usePlayerHeader.ts](../hooks/usePlayerHeader.ts) (`nudgeMetronomeBpm`, `resetMetronomeTempo`). Textos en `PlayerHeader.metronome.*` de `messages/{es,en}.json`.

- Compás 2/4–7/4, subdivisión (negras, corcheas, tresillos, semicorcheas), velocidad 100/75/50/25 % (no cambia el BPM registrado; el chip muestra el BPM real), compás de entrada.
- Persisten en `localStorage` (`riff-routine:metronome`): compás, subdivisión y entrada. La velocidad vuelve a 100 % al cambiar de ejercicio.
- Atajos: ↑/↓ ±1 BPM, Shift ±5, Espacio iniciar/parar, Enter → 100 % y BPM sugerido. Espacio/Enter solo si **no** hay partitura alphaTab cargada (`isScoreLoaded`, que pasa `GuitarPlayer`), porque `SidebarControls` ya usa Espacio, Esc, M, L, +/−. `SmartFretboard` usa ←/→.
- ↑/↓ editan "BPM Actual" si es editable; si el ejercicio no tiene BPM (`has_bpm === false`) editan el BPM propio del metrónomo; si el BPM está deshabilitado (preview) no hacen nada y la tecla sigue su curso normal.

---

## 1. Objetivos de tempo por hitos ✅

**Implementado (2026-11-27):**
- **BD:** [supabase/migrations/20261127_tempo_goals.sql](../supabase/migrations/20261127_tempo_goals.sql) → `tempo_goals` (un objetivo activo por ejercicio y usuario vía índice único parcial, `on delete cascade` con el ejercicio) y `tempo_goal_runs` (cada pasada marcada), con RLS por `user_id`. El repo no tenía migraciones: se aplica a mano en el SQL editor de Supabase. Sin la migración la app no rompe: el reproductor actúa como si no hubiera objetivo y la UI muestra "falta aplicar la migración" (`isMissingTableError`).
- **Lógica pura** en [lib/tempoGoals.ts](../lib/tempoGoals.ts): `buildMilestones` (siempre termina en el objetivo exacto), `applyRun` (limpia suma; al llegar a `runs_required` sube un hito o completa; fallo en modo `streak` reinicia y en `total` no resta), `goalProgress`, más el acceso a datos (`fetchActiveGoal`, `fetchGoals`, `createGoal`, `recordRun`, `deleteGoal`).
- **Biblioteca:** pestañas Ejercicios / Objetivos de tempo ([TempoGoalsTab](../components/goals/TempoGoalsTab.tsx)): en curso (hito N de M, BPM actual → objetivo, pasadas ●●○, barra de progreso, Practicar, borrar) y conseguidos (fecha).
- **Modal de creación** ([TempoGoalModal](../components/goals/TempoGoalModal.tsx)): selector de ejercicio (propios con BPM, muestra la mejor marca de `practice_logs`), tempo inicial/objetivo, salto (+5/10/15/20), pasadas por hito (2/3/5), seguidas/en total y vista previa del camino.
- **Reproductor** ([TempoGoalBar](../components/goals/TempoGoalBar.tsx) + [useTempoGoal](../hooks/useTempoGoal.ts)): si el ejercicio tiene objetivo activo, "BPM Actual" se fija al hito (y el último BPM registrado no lo pisa), franja con un segmento por hito que se rellena con las pasadas, botones **Fallo (F)** / **Limpia (C)** y aviso al superar un hito; al completarse el hito el BPM sube solo y el metrónomo sigue sin cortes. Solo cuenta a tempo del hito y al 100 % de velocidad; si no, ofrece "Ir a N BPM". Sin objetivo (y fuera de rutinas) muestra el enlace "Crear objetivo de tempo para este ejercicio".
- **Pendiente / ideas:** la velocidad de reproducción de la partitura alphaTab (sidebar) no se tiene en cuenta al validar una pasada; historial de pasadas (`tempo_goal_runs`) aún no se muestra; ofrecer actualizar `bpm_goal` del ejercicio al completar; ¿limitar objetivos activos en plan gratuito?

**Referencia:** eliges ejercicio, tempo inicial y tempo objetivo. El camino se divide en hitos (p. ej. 40 → 50 → … → 140, 11 hitos, saltos de 10). Cada hito exige 3 pasadas limpias. "Limpia" = precisión ≥ 80 / 90 / 95 % (relajado / estándar / estricto). Opción "seguidas" (un fallo reinicia la cuenta) o "en total". En el selector cada ejercicio muestra su rango de BPM recomendado. Medían la precisión con micrófono.

**Adaptación (sin micrófono):**
- Tras cada pasada al BPM del hito, el usuario marca **Limpia / Fallo** (botones grandes junto al metrónomo, o teclas, p. ej. `C` / `F`; comprobar conflictos con el mapa de atajos de arriba).
- Con 3 limpias (seguidas o en total, según el objetivo) el hito se completa y el metrónomo pasa solo al siguiente BPM (el motor ya cambia de tempo sin cortes).
- Sustituye el nivel de exigencia por porcentaje por la elección "seguidas / en total" + tamaño del salto (5 / 10 BPM o % configurable).
- Al completar el último hito: celebración y actualizar `bpm_goal` / "BPM Actual".

**Datos (Supabase, tablas nuevas):**
- `tempo_goals`: `id, user_id, exercise_id, start_bpm, target_bpm, step_bpm, runs_required (3), mode ('streak'|'total'), current_bpm, created_at, completed_at`.
- `tempo_goal_runs` (opcional, para historial): `goal_id, bpm, clean boolean, created_at`. Alternativa mínima: contador `clean_runs` en `tempo_goals`.
- El ejercicio ya tiene `bpm_suggested`, `bpm_goal`, `has_bpm` ([lib/types.ts](../lib/types.ts)); los logs guardan `bpm_used` en `practice_logs`.

**Dónde:** página de objetivos (¿pestaña en Biblioteca o en Estadísticas?), creación desde el detalle del ejercicio, y "modo objetivo" en el reproductor (`PlayerHeader` / `usePlayerHeader`, cabecera ya tiene BPM actual/objetivo).

**Hecho cuando:** se puede crear un objetivo, el reproductor lo detecta y muestra hito actual + progreso (●●○), marcar pasadas sube el BPM al completar el hito, y el progreso persiste entre sesiones.

## 3. Rotación ✅

**Implementado (2026-11-27):**
- **BD:** [supabase/migrations/20261127_rotation.sql](../supabase/migrations/20261127_rotation.sql) → `rotation_items (user_id, exercise_id, added_at)`, único por usuario+ejercicio, `on delete cascade` con el ejercicio, RLS por `user_id`. Sin migración la pestaña muestra el aviso (`isMissingTableError`, ahora en [lib/dbErrors.ts](../lib/dbErrors.ts)).
- **Lógica** en [lib/rotation.ts](../lib/rotation.ts): `fetchRotation` cruza con `practice_logs` (última fecha y último BPM), `sortByNeglect` (nunca practicado primero, luego el más antiguo), `daysSince`, `addToRotation` (upsert sin duplicados), `removeFromRotation`.
- **Biblioteca → pestaña Rotación** ([RotationTab](../components/rotation/RotationTab.tsx)): tarjeta "Toca repasar" con el más olvidado y botón primario, lista con "Hoy / Ayer / Hace N días / Nunca practicado" (en negrita a partir de 14 días) y último BPM, repaso de 3/5/10 min (se recuerda en `localStorage`), quitar de la rotación. Selector múltiple para añadir ([RotationPickerModal](../components/rotation/RotationPickerModal.tsx)).
- **Sesión corta:** `/practice?id=<id>&duration=<seg>`; `GuitarPlayer` usa `duration` (60–3600 s) como duración objetivo del temporizador en modo ejercicio (barra de progreso + aviso sonoro al terminar, igual que en rutinas).
- **Ideas pendientes:** botón "añadir a rotación" en cada fila de la Biblioteca y en el reproductor; encadenar varios repasos seguidos como una rutina temporal.

**Referencia:** lista de canciones/ejercicios/técnicas que no quieres perder. Sale primero lo que llevas más tiempo sin tocar; un toque lanza una sesión corta con eso.

**Adaptación:** marcar ejercicios como "en rotación" (flag o tabla `rotation_items(user_id, exercise_id, added_at)`), ordenar por último `practice_logs.created_at` ascendente, botón "Practicar" que abre el reproductor con duración corta (p. ej. 5 min). Barato: el historial ya existe.

**Hecho cuando:** hay una vista de rotación ordenada por antigüedad de práctica y se puede añadir/quitar desde la biblioteca.

## 4. Plan automático

**Referencia:** slider de minutos disponibles (pasos de 15, por defecto 30) + matriz Categoría × Dificultad (Técnica / Teoría / Creatividad / Oído × Principiante / Fácil / Medio / Difícil), contador "N ejercicios coinciden". "Generar" crea una lista con duración por ejercicio, categoría, dificultad y miniatura de la partitura; se puede reordenar arrastrando, regenerar y cambiar ejercicios uno a uno; luego "Empezar".

**Adaptación:** generar una rutina temporal (o guardable como rutina) a partir de la biblioteca del usuario + ejercicios del sistema. Requisito previo: que los ejercicios tengan **categoría** (hoy hay `technique` texto libre y `difficulty` numérica) → definir un mapeo `technique → categoría` o añadir columna.

**Hecho cuando:** se genera una rutina que suma el tiempo pedido respetando filtros, editable antes de empezar, y se practica con el flujo normal de rutinas.

## 5. Entrenador de tempo en el metrónomo ✅

**Implementado (2026-11-27):**
- **Lógica pura** en [lib/tempoTrainer.ts](../lib/tempoTrainer.ts): `trainerBpmForBar(base, settings, bar)` → *rampa* (`base + floor(bar / rampEvery) * rampStep`, tope en `rampTarget`) y *lento/rápido* (tramos de `intervalBars` compases al `slowPct` % y al 100 %, empezando por el lento); `rampBarsToTarget`; `normalizeTrainer` para valores de `localStorage`.
- **Motor** ([useMetronome.ts](../hooks/useMetronome.ts)): `settings.trainer`; con el entrenador activo el tempo se fija por compás (se recalcula en cada primer tiempo) y la velocidad % se ignora; cambiar los ajustes del entrenador reinicia su cuenta de compases; el compás de entrada va al tempo del primer compás. Expone `liveBpm` (tempo que suena, sincronizado con el audio), `trainerOn`, `baseBpm` y `updateTrainer`. Se recuerdan saltos/compases/% lento; el modo y el destino de la rampa se reinician por ejercicio.
- **UI** ([MetronomeControls.tsx](../components/player/MetronomeControls.tsx)): grupo "Entrenador de tempo" (Apagado / Rampa / Lento-rápido) con hasta (±5 BPM, por defecto el objetivo de tempo activo o el BPM objetivo del ejercicio), sube +1/2/5/10, cada 1/2/4/8 compases, lento al 50–90 %, compases por tramo, y una frase que resume el plan. El chip muestra `↗ 104 → 120` o `⇄ 70 / 100` con el tempo en vivo. Enter, "Ir a N BPM" y cambiar de ejercicio lo apagan.
- **Con objetivos de tempo:** mientras el entrenador está activo las pasadas no cuentan ("Apaga el entrenador para contar pasadas").
- **Aviso de cambio:** el scheduler mira un compás por delante; si el siguiente compás cambia de forma notable (`isNoticeableChange`: ≥ 4 BPM y ≥ 5 %, así que los +1/+2 de una rampa suave no avisan), durante el compás previo el chip se resalta y muestra `70 ▸ 100` (con anuncio `aria-live`). Opcional y apagado por defecto: **aviso sonoro**: en ese compás los clics de los tiempos 2..n suben de nota y de volumen (`cueClickFor`: Do#6 → Mi6 → Sol#6 en 4/4, el último siempre la sensible Sol#6 que resuelve en el acento La6 del compás nuevo); mismo ataque y mismo momento, así que el pulso no cambia. Una primera versión con un tono senoidal superpuesto quedaba enmascarada por el clic y no se oía.

**Referencia (metrónomo independiente):**
- *Rampa:* empieza en un tempo y sube un % o N BPM cada X compases hasta el objetivo; se mantiene al llegar. Recomiendan +2–3 % cada 2–4 compases.
- *Práctica:* ciclo lento → pausa → rápido → pausa; se define el tempo rápido y cuánto más lento es el lento.
- También: editor de patrón por subdivisión con estados acentuado / normal / suave / mudo, y tap tempo.

**Adaptación:** el scheduler de `useMetronome` ya cuenta compases (`beat`); añadir un modo que modifique `bpmRef` al cerrar cada N compases. Mostrar BPM actual vs objetivo en el chip.

## 6. Registro manual

**Referencia:** apuntar una sesión a posteriori (fecha, duración, ejercicio, BPM) sin usar el temporizador.

**Adaptación:** formulario que inserta en `practice_logs` (mismo formato que `usePracticeSession.saveExerciseLog`).

## 7. Estadísticas por categoría

**Referencia:** tarjetas de tiempo total, puntos, sesiones, "hábitos saludables"; reparto % y minutos por Técnica / Teoría / Creatividad / Oído; vista general por periodo; sesión media, puntos/hora, área más fuerte, sesión más larga, racha máxima, puntuación más alta; mapa de actividad por año; nivel de canciones por tiers (D/C/B/A/S); 77 logros; hitos.

**Adaptación:** depende de la categoría del punto 4. Revisar qué hay ya en `app/[locale]/(dashboard)/stats` y `components/stats` antes de duplicar.

## 8. Exportar CSV

Tres exportaciones: sesiones, canciones y resumen. Generar en cliente desde los datos ya cargados en Estadísticas.

## 9. Retos diarios

**Referencia:** 3 retos al día (p. ej. "practica 15 min", "supera un tempo", "completa un paso de un curso"), contador de tiempo hasta el reinicio, botón para cambiar un reto, recompensa al completar los 3. Postura explícita contra la "presión de rachas" (aunque muestran racha máxima).

**Adaptación:** decidir primero si RiffRoutine quiere gamificación. Si sí, empezar por retos calculables con datos existentes (minutos del día, objetivos de tempo del punto 1).

## 10. Afinador

Afinador por micrófono con lectura en cents; guitarra, bajo, ukelele…; afinaciones estándar, Drop D, Open G, DADGAD y más; tonos de referencia. Web Audio + detección de pitch (autocorrelación/YIN).

## 11. Apuestas grandes (exploratorio)

- **Puntuación por micrófono** en el reproductor de tablatura: puntuación, precisión y combo en vivo, con **calibración de latencia** (~125 ms medidos en un equipo de prueba). La referencia ofrece una app de escritorio para baja latencia: en navegador es difícil.
- **Modo espera** ("learn mode"): la tablatura se detiene hasta que tocas la nota correcta (requiere detección de pitch).
- **Social:** duelos 1 vs 1 sobre el mismo ejercicio (48 h), jefes que se vencen tocando, clasificaciones mensuales que empiezan de cero, feed de actividad con "dar ánimos", retos mensuales con grabaciones.
- **Economía:** puntos/XP por nivel, moneda para cosméticos (guitarras/pedales virtuales).
- **Asistente IA** que lee el historial y propone planes y objetivos de tempo (con permiso explícito para modificar). Podría ser una ventaja Pro.

## 12. Entrada de audio por línea + evaluación rítmica (fase 1 ✅ + notas esperadas ✅)

**Implementado (2026-11-29), fase 1:**
- **Metrónomo** ([useMetronome.ts](../hooks/useMetronome.ts)): expone `getAudioContext`, `getClickLog` (cada clic programado en la pasada actual: tiempo, separación de la rejilla, si es de entrada) y `subscribeRuns` (eventos inicio/parada en el reloj de audio). `scheduleClick` se exporta para la calibración.
- **Detector de ataques** ([lib/onsetWorklet.ts](../lib/onsetWorklet.ts)): `AudioWorklet` cargado desde un Blob (sin ficheros en `public/`). Banco de 6 pasa-banda (200 Hz–6,4 kHz) → flujo espectral por bandas: subida media de cada banda sobre su máximo de los 20 ms anteriores (cubre un periodo del Mi grave, así el batido de armónicos no dispara). Umbral adaptativo (media + 4 × desviación media del valor reciente: con distorsión o siseo sube solo) sobre un suelo de ruido adaptativo. Los candidatos dentro de 40 ms compiten y gana el más fuerte: con distorsión, el roce de la púa 15–35 ms antes de la nota se detectaba como nota y tapaba el ataque real. Canal "Auto" = el más fuerte de cada bloque; se puede fijar cualquier entrada (útil si la pedalera manda una salida limpia: en la simulación, semicorcheas a 160 → 12/48 con la distorsionada y 35/48 con la limpia). Se piden hasta 8 canales y el número real se toma de lo que llega al worklet (Chrome a menudo no lo informa); el panel muestra un medidor por entrada. Sensibilidad baja/media/alta = `riseDb` 4/2,5/2. Probado offline con señales sintéticas: notas separadas, legato en una cuerda, semicorcheas a 180, DI flojo → aciertos completos con error < 1 ms y sin falsos positivos en ruido o notas largas. Punto débil: muchas cuerdas sonando a la vez con notas rápidas encima.
- **Entrada** ([useLineInput.ts](../hooks/useLineInput.ts)): `getUserMedia` con `echoCancellation/noiseSuppression/autoGainControl: false`, sobre el mismo `AudioContext` del metrónomo (mismo reloj). Dispositivo, canal, sensibilidad, exigencia y calibraciones por `deviceId` en `localStorage` (`riff-routine:line-input`). Si estaba activa y el permiso sigue concedido, se reconecta sola al cargar (y reanuda el contexto con el primer gesto). Nivel y ataques llegan por suscripción (no por estado de React) para no repintar la cabecera a 20 fps.
- **Calibración:** 4 clics de entrada + 12 a 90 BPM; el usuario toca una nota apagada en cada uno. Busca el desfase en el que coinciden más clics (cada clic se queda con la detección más cercana, a ±40 ms), así los dobles disparos y roces no cuentan; latencia = mediana de esas notas. Se rechaza con < 8 notas en el grupo, dispersión > 30 ms o dispersión ≤ 2 ms (la entrada oye el propio clic: micro sin auriculares o *loopback*). El aviso dice cuántas notas cuadraron y si hubo detecciones de más.
- **Evaluación** ([lib/rhythm.ts](../lib/rhythm.ts)): contra una lista de **notas esperadas** (obligatorias u opcionales). Cada ataque, menos la latencia, va a la nota esperada más cercana si cae a menos de la mitad del hueco con sus vecinas (y de 150 ms); dos ataques en la misma nota = el más lejano es "nota de más"; ataques entre notas = de más; obligatorias sin ataque = **falladas**; opcionales sin ataque no cuentan. Se recortan los extremos: las notas antes del primer ataque y después del último no son falladas (puedes empezar un compás tarde o parar antes), los huecos en medio sí. Precisión = a tiempo / (notas puntuadas + de más). Exigencia relajada/estándar/estricta = ±45/35/25 ms (como mucho el 30 % de la separación) y pasada limpia desde 80/90/95 %.
- **Margen según el hueco entre notas:** la exigencia ya no es un número fijo de ms. Cada nota se juzga con base + 5 % del hueco hasta la nota vecina, con tope, y nunca más del 30 % de ese hueco (así en pasajes rápidos no se traga la nota siguiente). Normal: base 30, tope 60; relajada: 40/80; estricta: 20/45. Normal queda en ±19 ms en fusas a 120, ±36 en semicorcheas a 120, ±40 en corcheas a 150, ±55 en negras a 120 y ±60 en notas largas. Antes era ±35 fijo (25/45 en estricta/relajada) recortado al 30 % en lo rápido, lo que hacía igual de exigente una redonda que una corchea; la imprecisión humana crece con la duración que se mide. El panel lo explica con dos ejemplos de la exigencia elegida.
- **Dobles disparos:** un ataque de más que cae junto a otro ya emparejado (a menos del 35 % de la separación entre notas y nunca más de 90 ms) se toma como la misma nota oída dos veces (golpe de púa y nota con DI en trastes agudos, ruido de cuerda justo después) y no cuenta como nota de más; la barra lo dice ("N rebotes ignorados"). Visto en una prueba real (Echo etude por DI al 75 %): 14 notas de más en 44 notas, casi todas pegadas a una nota. El detector ya fundía los ataques a < 40 ms; esto cubre los que llegan algo después y depende del tempo, cosa que el detector no sabe. Precio: un ruido pegado a una nota tocada tampoco cuenta (en semicorcheas densas, la mayoría del tiempo está cerca de alguna nota); uno entre notas sí.
- **Tono (qué nota suena):** el worklet guarda la señal del canal en uso diezmada a ~12 kHz y, por cada ataque, pasa por **YIN** 45 ms a partir de 12 ms después (pasado el golpe de púa), cortando antes del siguiente ataque; si el mínimo más claro está en 2–6 periodos (cuerdas que siguen sonando, fundamental débil) se queda con el periodo más corto que tenga un mínimo claro. Va en un mensaje `pitch` aparte (el punto del medidor no se retrasa); buffers reservados de antemano, ~0,2–0,3 ms por bloque. Sintético (Karplus-Strong, Mi2–Mi6, con distorsión, cuerdas sonando, Echo etude): 47–49 de 49 notas bien, casi sin errores de octava. Cada ataque de la partitura lleva su nota MIDI (`realValue`) si es una nota suelta (o la misma en varias octavas); acordes, notas muertas, armónicos, pre-bends y slides de entrada no se juzgan. En la evaluación, una nota emparejada con otro tono pasa a **equivocada** (no suma, punto rojo en la tablatura con "sonó Do#5, era Re5"). Se pliegan las octavas (errores del detector) y se quita la desafinación de toda la pasada (unos cents) o una afinación distinta en semitonos enteros (≥ 8 notas y ≥ 60 % de acuerdo, hasta ±3: "guitarra ½ tono más baja (compensado)"). Si se pudo comprobar el tono en menos del 80 % de las notas, la barra lo dice. Simulado sobre el Echo etude: tocar siempre la misma nota a tempo baja del 100 % al 16 %; un 20 % de notas equivocadas da un 80 %.
- **Modelo de notas (Basic Pitch):** para que funcione plug and play con señal procesada (multiefectos por USB, sin DI; ver "Canales idénticos"), las pasadas con partitura se comprueban también con **Basic Pitch** (Spotify, Apache-2.0; modelo de ~900 KB en `public/models/basic-pitch/` con su LICENSE y NOTICE). Durante la pasada el worklet manda el audio del canal en uso (mensajes `audio`, solo mientras dura; hasta 6 min). Al parar se pasa a 22 050 Hz con un OfflineAudioContext y se analiza en un Web Worker ([pitchModel.worker.ts](../lib/pitchModel.worker.ts)) con TensorFlow.js 3.21 (solo core, converter y backends WASM SIMD + CPU, versiones fijadas porque los .wasm de `public/models/tfjs-wasm/` deben coincidir). El troceo en ventanas está portado del inference.ts de la librería (resultado idéntico al original); se hace a mano porque `tf.signal.frame` no funciona en WASM. WebGL se descartó: en un worker comparte la GPU con la página y en pruebas se quedó colgado y congeló la pestaña. Rendimiento medido en el navegador: 20 s de audio en ~2,5 s con WASM (~3 s la primera vez, con la carga del modelo); el respaldo por CPU es ~14 veces más lento. Para cada ataque ([pitchModel.ts](../lib/pitchModel.ts), `attackEvidence`): por cada una de las 88 notas, el máximo entre la probabilidad de ataque en torno al golpe y la media de "está sonando" justo después (sin pasar del siguiente ataque). Veredicto (`judgeWithModel` en rhythm.ts): nota suelta bien si ella o su octava llega a 0,25 (o a la mitad de la más fuerte), equivocada si otra nota pasa de 0,4; **acordes** por nombres de nota: la media de sus nombres debe superar en 0,1 a la de los nombres ajenos más fuertes (un rasgueo enciende armónicos, así que solo mirar si suenan las suyas no basta). Afinación en semitonos enteros, igual que con YIN. Mientras analiza, la barra dice "Comprobando notas… N %" y solo puntúa el ritmo; si el modelo no puede correr, se usa YIN. Las partituras llevan ahora todas las notas de cada ataque (`pitches`), así que los acordes también se juzgan; tooltip "Acorde incompleto: faltó Sol3". Sintético en Node (Karplus-Strong, notas del Echo etude y progresión de acordes, limpio, con overdrive, con delay de 300 ms y con ambos): 24/24 notas y 8/8 acordes bien juzgados, también con distorsión.
- **De dónde salen las notas esperadas** (lo que da sentido a la cifra):
  - **Rejilla del metrónomo** (PDF, ejercicios sin partitura; [useRhythmEval.ts](../hooks/useRhythmEval.ts)): cada clic de la subdivisión, todos opcionales. Mide "cuánto caes en la rejilla", no si tocas lo escrito; los silencios no cuentan y saltarse notas tampoco. Hay que poner la subdivisión del metrónomo en la figura que tocas.
  - **Tab de velocidad** ([SpeedPanel](../components/player/panels/SpeedPanel.tsx)): el selector "Toco en…" (negras … fusas, incluidos quintillos y seisillos) define N notas por pulso, todas obligatorias, sobre los pulsos que programó el metrónomo (el click log ahora marca `onBeat` y `beatDur`). Las notas que te saltes son falladas. La calculadora sigue al BPM del metrónomo hasta que escribes otro. Textos de la tab traducidos (estaban en inglés en `es.json`).
  - **Guitar Pro** ([lib/scoreRhythm.ts](../lib/scoreRhythm.ts) + [useScoreRhythm.ts](../hooks/useScoreRhythm.ts)): cada reproducción de alphaTab (play → pausa/stop, ≥ 3 s) con la entrada activa. Pista = la primera no percusión visible. Un ataque por beat con notas que no sean ligadura; acordes = un ataque; trémolo = un ataque por figura; hammer-on/pull-off, slide ligado, notas de adorno y notas fantasma = opcionales. Ticks desde `api.tickCache.masterBars` (una entrada por compás *tal como suena*: repeticiones desplegadas), con compases % (simile) y swing (triplet feel) resueltos igual que el generador MIDI de alphaTab. Validado en Node contra los note-on del MIDI que genera alphaTab (repeticiones, ligaduras, ligados, acordes, tresillos, swing, trémolo, adorno, simile, notas muertas, cambio de tempo).
- **Sincronía con alphaTab** (`ScoreClock`): alphaTab suena por su propio `AudioContext` y emite `playerPositionChanged` en cada bloque de audio (~340/s, siempre algo después de sonar: worklet → main → worker → main). Por cada posición se guarda `performance.now()`, ms y tick; el "ancla" de un tramo es el mínimo de `perf − ms` en ±1 s (el mensaje que casi no se retrasó), y el reloj de la entrada se liga a `performance.now()` con el máximo de `ctx.currentTime − perf`. Tick → ms se interpola entre posiciones (así entran solos tempo, velocidad de reproducción y cambios de tempo). Saltos, bucles y pausas abren tramo nuevo; los primeros 250 ms tras un salto no se usan para el ancla. Simulado con bloques de 128 muestras, callbacks de 10 ms con fase distinta en cada contexto y retrasos aleatorios: error 1–2,6 ms. Lo que quede de desfase constante (la salida de audio de alphaTab frente a la del metrónomo) lo cubre la **sincronía con Guitar Pro**, **automática por defecto**: en cada pasada se prueba cada desfase de 1 ms dentro de ±80 ms (limitado al 40 % de la separación típica entre notas, para no alinear cada ataque con la nota vecina) y se aplica el que deja más notas a tiempo; a igualdad, el que mejor las centra y luego el menor (`bestSync` en [lib/rhythm.ts](../lib/rhythm.ts), < 10 ms por pasada). Así no influye el retardo de la salida de audio de la partitura, y tampoco una desviación constante del propio usuario en esa pasada: el % mide lo regular que toca (decisión del usuario; antes era la mediana de las 5 últimas pasadas regulares, que se quedaba con valores viejos: en una prueba real tenía −21 ms cuando el mejor era ≈ −1). La barra de resultado muestra el valor aplicado; − / + (barra o panel) lo fija a mano (±80 ms en pasos de 5) partiendo de ese valor, y "Auto" vuelve al ajuste por pasada.
- **Partitura:** al parar, bajo cada nota evaluada de la tablatura ([ScoreRhythmOverlay](../components/player/ScoreRhythmOverlay.tsx), posiciones en [scoreRhythmLayout.ts](../lib/scoreRhythmLayout.ts)): su franja de tolerancia con una rayita en el tiempo exacto y un punto donde cayó el ataque (dentro de la franja = a tiempo, dorado; fuera = adelantada/retrasada, gris, como mucho a 1,6 tolerancias para no invadir la nota vecina); aro rojo = fallada; × roja = nota de más, dibujada donde sonó (interpolada entre las notas de alrededor). Los compases que suenan varias veces (repeticiones, bucles) apilan una fila por pasada; el trémolo reparte sus ataques dentro del beat. Al pasar el ratón: desviación en ms, pasada y si la nota era opcional. Posiciones desde `api.boundsLookup` (pentagrama de tablatura), recalculadas en cada `postRenderFinished`; no toca el modelo. Comprobado en Node con un render real de alphaTab (marcas bajo su beat, filas por pasada, notas de más entre sus vecinas).
- **Por compás:** el mismo cálculo (aciertos / (notas + notas de más)) compás a compás, sumando todas sus pasadas (repeticiones, bucles); cada nota de más cuenta en el compás de la nota más cercana (`barStats` en [scoreRhythm.ts](../lib/scoreRhythm.ts)). Bajo cada compás de la tablatura, una raya con su %: cada compás sombreado de su color: verde ≥ 80 %, naranja 60–79 %, rojo si es flojo (< 60 % con al menos 2 fallos). Empezó en 90/70, pero un compás tiene pocas notas: con 8, un solo fallo (87 %) ya salía naranja; ahora 1 fallo es verde, 2–3 naranja y 4 o más rojo. Clic en el % = selecciona ese compás como rango de reproducción (como arrastrar sobre la partitura) y lleva el cursor allí; L lo repite en bucle. En la barra de resultado, la tira de desvíos muestra las líneas de compás con cada compás teñido de su color, "N de M compases bien" en verde (solo si hay alguno), y "A repasar" lista los tramos de compases flojos seguidos (los 3 peores, `weakSections`), cada uno selecciona su tramo. Mientras se ven las marcas, el espacio entre sistemas (`systemPaddingBottom` de alphaTab) crece justo lo que ocupan (filas por pasada + el %), y vuelve a su valor al cerrar.
- **UI:** píldora "Entrada" junto a los ajustes del metrónomo, y con una partitura Guitar Pro (donde el metrónomo no se muestra) junto a los BPM ([LineInputControls](../components/player/LineInputControls.tsx)), con mini medidor y panel (dispositivo, canal, nivel con punto que se enciende en cada ataque, sensibilidad, calibración con progreso, exigencia, sincronía con Guitar Pro y un aviso según lo que se evalúa). Al parar, [RhythmResultBar](../components/player/RhythmResultBar.tsx): % de precisión, contra qué se evaluó (rejilla / patrón de N por pulso / partitura · pista), N de M a ±X ms y una tira con cada nota y nota de más en el orden en que se tocaron (altura = desviación en tolerancias de esa nota, así que un punto está en la franja justo cuando fue a tiempo; falladas = aro, de más = ×, línea discontinua = tendencia media; tooltip con los ms). Debajo: tendencia, dispersión, falladas, de más, la leyenda de las marcas de la tablatura y, con Guitar Pro, la **sincronía** ±5 ms ahí mismo. La pasada guarda ataques y notas esperadas y se **recalcula al momento** al cambiar la sincronía, la exigencia o la calibración (`scorePass` en [useRhythmEval.ts](../hooks/useRhythmEval.ts)). Sin calibrar o sin notas suficientes muestra el aviso con botón al panel.
- **Panel de Entrada (simplificado):** arriba, una línea con lo que falta ("Toca una nota para comprobar que se oye", "Falta calibrar") o "Listo…" en verde. Debajo, tres pasos numerados que se marcan al completarse: ① Entrada (dispositivo y canal), ② Nivel (medidor y sensibilidad; se marca al oír la primera nota en ese dispositivo), ③ Calibrar. Luego la exigencia, con una sola línea de explicación. La sincronía con Guitar Pro y "Cómo se evalúa" quedan plegados en "Más opciones". Todos los textos se recortaron a una frase.
- **Canales idénticos:** el worklet compara cada canal con el primero muestra a muestra y lo manda en cada aviso de nivel (`same`). Si todos coinciden durante ~0,35 s con algo de señal, el panel no ofrece selector de canal y dice que el dispositivo envía una sola señal, que una DI aparte no llega al navegador y que conviene practicar con un preset limpio; una sola diferencia lo deshace. Caso real: Line 6 POD Go Wireless con su driver (Driver2 v2.0) en Windows. El dispositivo de Windows ("Digital Audio Interface") está declarado mono por el driver (formato 1 canal, 48 kHz) y es la salida procesada; Chrome lo duplica en dos canales idénticos. La DI que el DAW ve en el canal 3 solo existe por ASIO, que el navegador no puede usar, y el panel del driver solo permite cambiar la frecuencia y los bits del dispositivo de Windows, no enrutar canales.
- **Barra de resultado (simplificada):** arriba el % y una barra apilada con lo que pasó con las notas, que suma el total: bien (dorado) · a destiempo (gris) · equivocadas (rojo) · no sonaron (rayado), más "N notas de más" aparte. Debajo, una sola frase con lo que más falla (el grupo de fallos más grande: ritmo —"vas algo tarde/adelantado" si la media pasa de 10 ms, si no "irregular"—, notas equivocadas, no oídas o de más; "¡Pasada limpia!" si llega al % de pasada limpia) y los compases a repasar. Todo lo técnico (tira de desvíos, tendencia, dispersión, coste de las notas de más, afinación, tono parcial, rebotes, leyenda de la tablatura, sincronía) queda plegado en "Detalles". En partituras, "Detalles" empieza con un **mapa compás a compás**: una celda por compás con su número, coloreada como en la tablatura (verde, naranja o rojo; gris si el compás no tiene notas, para que la numeración no tenga huecos). Salta de línea, así cabe un tema entero, y al pulsar una celda se selecciona ese compás. La tira de desvíos reserva al menos 7 px por nota y se desliza en horizontal si no cabe, con los números de compás encima de sus divisiones (en cada compás con 3 marcas o más, y si no en el 1, 5, 9…). Antes era una lista de cifras que el usuario tenía que interpretar.
- **Objetivos de tempo:** si la pasada fue al BPM del hito, al 100 % y sin entrenador, [TempoGoalBar](../components/goals/TempoGoalBar.tsx) muestra "Precisión 92 %: parece limpia" y resalta el botón sugerido; el usuario confirma (una vez por pasada).
- **Sin BD:** resultados solo en pantalla.
- **Pendiente:** probar con una interfaz real y ajustar los umbrales y la sincronía con Guitar Pro si hace falta; modo libre (archivo arrastrado) no muestra la entrada porque no tiene fila de BPM; ¿historial de pasadas en BD?; ¿colorear las notas en lugar de marcas?; fase 2 (afinador) reutilizando `useLineInput`.

**Idea (propia, no de la referencia):** tocar con la guitarra enchufada a una interfaz de audio, como en un DAW, para que la app evalúe ejercicios de rítmica sin depender del micrófono (que oye el metrónomo, la habitación y el acompañamiento).

**Clave técnica:** el navegador no distingue micrófono de interfaz; ambos llegan por `getUserMedia`. La interfaz es un dispositivo más (`enumerateDevices()` → `deviceId`). Implementar la entrada por línea es implementar entrada de audio en general; la interfaz solo aporta una señal limpia (DI). Por eso es la base común del afinador (punto 10) y de la puntuación / modo espera (punto 11).

**Adaptación:**
- **Capa de entrada común** (hook tipo `useAudioInput`): selector de dispositivo de entrada (recordado en `localStorage`), medidor de nivel, y constraints `echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`. Sin desactivarlas el navegador destroza la señal de guitarra y añade latencia.
- **Latencia:** en navegador no hay ASIO (en Windows va por WASAPI compartido, ~20–50 ms), pero para evaluar ritmo basta con que sea **constante**. Paso de **calibración**: el usuario toca al clic N veces, se mide la desviación media y se guarda por dispositivo. No hace falta baja latencia (eso solo importa para monitorizarse en directo, que no se hace).
- **Detección de ataques** en un `AudioWorklet` (energía o flujo espectral + umbral adaptativo), con marca de tiempo en el reloj de `AudioContext`.
- **Comparación** con los tiempos programados por el metrónomo ([useMetronome.ts](../hooks/useMetronome.ts) ya programa los clics sobre ese mismo reloj): desviación por nota (adelantado / retrasado en ms), % de notas dentro de tolerancia, notas que faltan o sobran según la subdivisión.
- **Sin interfaz:** mismo flujo con micrófono, avisando de usar auriculares para que no oiga el metrónomo.
- **Enlace con objetivos de tempo (punto 1):** una pasada podría marcarse como limpia automáticamente si supera un % de precisión, en lugar de los botones Limpia / Fallo.

**Alcance por fases:**
1. Capa de entrada + calibración + evaluación rítmica sobre el metrónomo (cuándo tocas). Viable.
2. Afinador (punto 10) reutilizando la capa: YIN monofónico; con señal DI es preciso.
3. ~~Tono monofónico contra la tablatura (qué nota tocas). Viable con YIN.~~ Hecho para partituras Guitar Pro (ver "Tono" arriba).
4. Polifonía / acordes contra la tablatura: difícil, fuera de alcance por ahora.

**Hecho cuando (fase 1):** se puede elegir la interfaz como entrada, calibrar la latencia una vez, tocar un ejercicio rítmico con el metrónomo y ver al terminar la precisión (% dentro de tolerancia y desviación media adelantado / retrasado), con resultados coherentes entre pasadas.

## 13. Catálogo + biblioteca sin copias (fase 1 ✅)

**Antes:** "Añadir a biblioteca" copiaba la fila del ejercicio de sistema (`forked_from`). Practicar desde Explorar no registraba nada (modo preview), las copias no recibían correcciones del catálogo y cada copia consumía el límite gratuito. Las herramientas se reconocían por el título (`sys_scales_title`) y los textos del catálogo vivían en `messages/*.json`.

**Ahora** — migración [20261130_catalog_library.sql](../supabase/migrations/20261130_catalog_library.sql), [lib/library.ts](../lib/library.ts):
- `exercises` con `user_id` nulo = catálogo. Columnas nuevas: `slug` (las herramientas usan el nombre del modo del player), `kind` (`score` | `tool`), `translations` (texto por idioma, leído con `useTranslatedExercise`) y `source_id` (copia propia hecha con "Duplicar para editar").
- `library_items`: catálogo guardado por el usuario, con su `bpm_goal`. La vista `library_exercises` junta lo propio y lo guardado (`is_catalog`, `added_at`).
- Practicar un ejercicio del catálogo registra la práctica sobre la fila del catálogo y lo guarda solo (trigger en `practice_logs`). El player se abre siempre por `?id=`.
- Guardar no consume el límite gratuito; duplicar sí. Quitar de la biblioteca conserva el historial.
- Las copias antiguas se convirtieron en guardados y su historial/rutinas/rotación/objetivos pasaron a la fila del catálogo.

**Fase 2 (siguiente):** colecciones o "sets" dentro de cada área (ver ideas sueltas) y rutinas plantilla en el catálogo (al usarlas se crea una rutina propia que apunta a los ejercicios del catálogo). Más adelante, gestionar el catálogo desde el panel de admin (ya no hace falta deploy para añadir textos).

## Otras ideas sueltas vistas en la referencia

- Reproductor de ejercicio: selector de afinación, pista de acompañamiento on/off, vista Tab/partitura, zoom, progreso por compases (0/13), panel de instrucciones + consejos + "por qué importa", dificultad y recompensa por ejercicio, aviso "si usas altavoces el micro oye el acompañamiento".
- Catálogo de ejercicios agrupado por sets dentro de familias (Púa alterna, Articulación, Independencia de dedos, Legato, Ritmo, Acordes, Diapasón y teoría, Armonía, Escalas, Oído, Improvisación…) con filtros por tipo (metrónomo, tablatura, rasgueo, diapasón, quiz de oído, práctica abierta, sin guitarra) y etiqueta "Nuevo".
- Cursos: ruta de aprendizaje lección a lección con examen al final de cada etapa, y "roadmaps" de semanas hacia un objetivo.
- Mapa de escalas por cajas; árbol de habilidades.
- Calendario, favoritos y "mis planes / mis ejercicios" agrupados en una sección "Mis cosas".
- Buscador global con `Ctrl+K`.

---

## Contexto del proyecto a tener en cuenta

- **Diseño:** tokens en `app/globals.css`. El dorado (`--gold`) es solo para datos (progreso, cifras en vivo, pulso del metrónomo); los botones nunca son dorados; un único primario por pantalla en crema (`--primary`). Sin sombras en reposo, degradados ni emojis en la app. Páginas públicas: capítulos de color con titulares Bebas.
- **i18n:** todo texto nuevo va en `messages/es.json` y `messages/en.json`.
- **Fotos de la landing:** de Wikimedia Commons en `public/landing/`, con su entrada en `public/landing/credits.json` (se renderiza en el pie). La portada usa `gibson-les-paul-classic-red.jpg`.
- **Reproductor:** `GuitarPlayer` solo pinta `PlayerHeader` tras cargar (cliente), así que leer `localStorage` en inicializadores es seguro. La cabecera del metrónomo se muestra si `has_bpm === false`, si es PDF o si no hay archivo.
- **Temporizador:** se arranca solo en modos distintos de `free` (`usePracticeSession`). Al abrir un ejercicio se inserta una fila en `practice_sessions`. Ojo al probar en dev: Fast Refresh de `GuitarPlayer` vuelve a ejecutar esos effects (reinicia el temporizador e inserta otra sesión). Salir con ≥ 5 s sin guardar pide confirmación.
- **Calidad:** `npx tsc --noEmit -p .` y `npx eslint <archivos>`; hay errores `no-explicit-any` previos en `PlayerHeader.tsx` y `usePlayerHeader.ts` que no son de estos cambios.
