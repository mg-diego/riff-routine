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
