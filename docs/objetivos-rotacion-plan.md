# Objetivos de tempo, rotación, plan automático y registro manual

Lo que decide qué practicar y cómo se mide el progreso. Estado y siguientes pasos en [roadmap-funcionalidades.md](roadmap-funcionalidades.md).

## 1. Objetivos de tempo por hitos ✅

**Implementado (2026-11-27):**
- **BD:** [supabase/migrations/20261127_tempo_goals.sql](../supabase/migrations/20261127_tempo_goals.sql) → `tempo_goals` (un objetivo activo por ejercicio y usuario vía índice único parcial, `on delete cascade` con el ejercicio) y `tempo_goal_runs` (cada pasada marcada), con RLS por `user_id`. El repo no tenía migraciones: se aplica a mano en el SQL editor de Supabase. Sin la migración la app no rompe: el reproductor actúa como si no hubiera objetivo y la UI muestra "falta aplicar la migración" (`isMissingTableError`).
- **Lógica pura** en [lib/tempoGoals.ts](../lib/tempoGoals.ts): `buildMilestones` (siempre termina en el objetivo exacto), `applyRun` (limpia suma; al llegar a `runs_required` sube un hito o completa; fallo en modo `streak` reinicia y en `total` no resta), `goalProgress`, más el acceso a datos (`fetchActiveGoal`, `fetchGoals`, `createGoal`, `recordRun`, `deleteGoal`).
- **Biblioteca:** pestañas Ejercicios / Objetivos de tempo ([TempoGoalsTab](../components/goals/TempoGoalsTab.tsx)): en curso (hito N de M, BPM actual → objetivo, pasadas ●●○, barra de progreso, Practicar, borrar) y conseguidos (fecha).
- **Modal de creación** ([TempoGoalModal](../components/goals/TempoGoalModal.tsx)): selector de ejercicio (propios con BPM, muestra la mejor marca de `practice_logs`), tempo inicial/objetivo, salto (+5/10/15/20), pasadas por hito (2/3/5), seguidas/en total y vista previa del camino.
- **Reproductor** ([TempoGoalBar](../components/goals/TempoGoalBar.tsx) + [useTempoGoal](../hooks/useTempoGoal.ts)): si el ejercicio tiene objetivo activo, "BPM Actual" se fija al hito (y el último BPM registrado no lo pisa), franja con un segmento por hito que se rellena con las pasadas, botones **Fallo (X)** / **Limpia (V)** y aviso al superar un hito; al completarse el hito el BPM sube solo y el metrónomo sigue sin cortes. Solo cuenta a tempo del hito y al 100 % de velocidad; si no, ofrece "Ir a N BPM". Sin objetivo (y fuera de rutinas) muestra el enlace "Crear objetivo de tempo para este ejercicio".
- **Pendiente / ideas:** la velocidad de reproducción de la partitura alphaTab (sidebar) no se tiene en cuenta al validar una pasada; historial de pasadas (`tempo_goal_runs`) aún no se muestra; ofrecer actualizar `bpm_goal` del ejercicio al completar; ¿limitar objetivos activos en plan gratuito?

**Un solo objetivo por ejercicio** ([lib/bpmGoal.ts](../lib/bpmGoal.ts), 2026-12-25): la meta del objetivo de tempo activo; si no hay, el `bpm_goal` del ejercicio en la biblioteca del usuario; y solo si tampoco, el `target_bpm` de la rutina. Antes la rutina mandaba dentro de la rutina y un mismo ejercicio podía decir 155 en un sitio y 170 en otro. El campo de BPM de una rutina edita ese objetivo único (`setExerciseGoal`), y si hay un objetivo de tempo le mueve la meta, salvo que quede en su tempo inicial o por debajo (entonces manda el objetivo de tempo). En la cabecera, «Sugerido» solo sale si no repite el tempo actual o el de la partitura.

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

## 4. Plan automático ✅

**Implementado (2026-12-01)** — [lib/autoPlan.ts](../lib/autoPlan.ts), página [/routines/plan](../app/[locale]/(dashboard)/routines/plan/page.tsx):
- **BD:** [20261204_auto_plan.sql](../supabase/migrations/20261204_auto_plan.sql) → `routines.kind` (`custom` | `plan`) con índice único parcial: una sola rutina "Plan de hoy" por usuario, que cada plan nuevo sobrescribe (se borran y se vuelven a insertar sus `routine_exercises`). Se practica con el flujo normal de rutinas (`/practice?routine=<id>`). No cuenta para el límite gratuito de rutinas. Sin la migración el plan se genera pero "Empezar" avisa de que falta.
- **Ajustes:** minutos (15/30/45/60/90/120), áreas (todas = equilibrado), calentamiento al principio, incluir actividades de Entrenamiento. Se recuerdan en `localStorage` (`riff-routine:auto-plan`).
- **Candidatos** (`loadPlanCandidates`): la biblioteca (`library_exercises`) + las herramientas, con sus señales: última práctica y último BPM (`practice_logs`), minutos de los últimos 30 días, rotación, objetivo de tempo activo, precisión reciente (cómo terminó sus 3 últimos días, pasadas completas) y compases que fallan una y otra vez (`rhythm_passes`, punto 15). Las tablas opcionales sin migración cuentan como vacías.
- **Puntuación** (`scoreCandidate`, sin IA): objetivo de tempo +50; precisión por debajo del 85 % +1 por punto; compases que fallan +10 +2 por compás (hasta 5); rotación hasta +30 (nunca tocado = 30, si no 6 + días); olvidado (≥ 7 días) hasta +15; nunca practicado +6 (propio) / +2 (catálogo); área por debajo de su parte del mes hasta +15; tocado hoy −20; un poco de azar (0–8) para que "Generar otro" varíe. Lo que estás trabajando pasa por delante del equilibrio: en la primera versión el área pesaba 25 y en 30 minutos dejaba fuera un objetivo de tempo y un ejercicio con precisión del 62 %.
- **Nivel** ([lib/playerLevel.ts](../lib/playerLevel.ts)): del catálogo solo entra hasta el nivel 2 (empezando), 3 (intermedio) o cualquiera (avanzado). Lo propio, lo ya tocado, lo que tiene objetivo de tempo y las herramientas entran siempre. Se elige en la bienvenida y se cambia en los ajustes del plan; sin respuesta no limita aquí, pero el «Plan de hoy» de la primera semana usa los niveles 1 y 2.
- **Construcción** (`buildPlan`): calentamiento (formato `warmup`) primero si se pidió; después el mejor candidato penalizando cada elegido ya del mismo área (−18) y repetir área seguida (−10; el calentamiento no cuenta). Minutos por elemento según formato (5; objetivo de tempo 6; estudio/solo 8; canción 10; improvisación/composición 10; otras herramientas 6), ×1–2 en planes largos; los restos de menos de 3 minutos se absorben y si la biblioteca no llega se reparten. Orden de sesión: calentamiento, técnica, ritmo, teoría, oído, creatividad, repertorio. BPM objetivo: el hito del objetivo de tempo o el último tocado. Probado en Node con una biblioteca simulada: 15/30/60/120 minutos suman exacto y equilibran áreas.
- **Pantalla:** cada elemento con su motivo ("Objetivo de tempo: hito a 120 BPM", "Precisión reciente 62 %", "3 compases fallan una y otra vez", "En rotación: hace 15 días", "Ritmo: poco practicada este mes"…), minutos ±1, subir/bajar, cambiar por otro (el mejor libre del mismo área) y quitar. "Empezar" guarda y abre el reproductor; "Guardar como rutina" hace una copia con nombre (respeta el límite gratuito).
- **Entradas:** Inicio y la tarjeta de arriba en Mis Rutinas ([PlanCard](../components/routines/PlanCard.tsx)) enseñan el mismo plan del día ([useTodayPlan](../hooks/useTodayPlan.ts)), con «Empezar plan» y «Otro plan» en el sitio y «Ajustar» para ir a esta página. Lo que se ajusta aquí pasa a ser el plan del día en las dos.
- **Ideas:** recordar planes anteriores para no repetir el mismo dos días; tener en cuenta la duración real de las sesiones recientes.

**Referencia:** slider de minutos disponibles (pasos de 15, por defecto 30) + matriz Categoría × Dificultad (Técnica / Teoría / Creatividad / Oído × Principiante / Fácil / Medio / Difícil), contador "N ejercicios coinciden". "Generar" crea una lista con duración por ejercicio, categoría, dificultad y miniatura de la partitura; se puede reordenar arrastrando, regenerar y cambiar ejercicios uno a uno; luego "Empezar".

**Adaptación:** generar una rutina temporal (o guardable como rutina) a partir de la biblioteca del usuario + ejercicios del sistema. Requisito previo: que los ejercicios tengan **categoría** (hoy hay `technique` texto libre y `difficulty` numérica) → definir un mapeo `technique → categoría` o añadir columna.

**Hecho cuando:** se genera una rutina que suma el tiempo pedido respetando filtros, editable antes de empezar, y se practica con el flujo normal de rutinas.

## 5. Mis Rutinas, plantillas y rutina abierta ✅

- **Plantillas sin guardar** ([RoutineTemplates](../components/routines/RoutineTemplates.tsx), [lib/routineTemplates.ts](../lib/routineTemplates.ts)): «Empezar» abre `/practice?template=<slug>` y la rutina vive solo en memoria: no crea fila en `routines`, así que no gasta una de las 3 gratuitas; lo practicado se guarda igual, con `routine_id` nulo. «Guardar» la copia a tus rutinas. Antes solo se podía guardar, y repetirlo dejaba duplicados.
- **Plantilla ya guardada:** se reconoce por el título en cualquiera de los dos idiomas (`savedTemplate`), sin columna nueva. Entonces dice «En tus rutinas» y «Empezar» abre la propia, con sus cambios. Si se le cambió el nombre, se puede volver a guardar. Si está bloqueada por el límite gratuito, «Empezar» toca la plantilla.
- **Tarjetas de rutina:** los ejercicios con su imagen, minutos y cuándo se tocó por última vez ([lib/routineList.ts](../lib/routineList.ts)). Historial y eliminar van en el menú «…».
- **Rutina abierta** (`/routines/[id]`): se guarda sola ([lib/routineEdit.ts](../lib/routineEdit.ts) decide qué filas cambian). Los números se guardan al salir del campo o con Intro; quitar un ejercicio tiene «Deshacer» en lugar de confirmación; un fallo al guardar ofrece «Reintentar». Se reordena arrastrando o con las flechas del teclado. La barra de arriba reparte el tiempo de la sesión.

## 6. Registro manual ✅

**Implementado:** en el historial de cada ejercicio (`/library/<id>/history`), «Añadir registro» abre [LogFormModal](../components/history/LogFormModal.tsx): fecha y hora, minutos, BPM (opcional en las herramientas de tempo) y, en velocidad y ritmo, notas por pulso o nivel (`per_beat`, `rhythm_level`, migración [20261206_practice_log_detail.sql](../supabase/migrations/20261206_practice_log_detail.sql)). Cada registro se puede editar o borrar. Inserta en `practice_logs`, así que cuenta en Estadísticas y en el plan automático. Pendiente: un registro rápido desde la home sin entrar en un ejercicio.

**Referencia:** apuntar una sesión a posteriori (fecha, duración, ejercicio, BPM) sin usar el temporizador.

**Adaptación:** formulario que inserta en `practice_logs` (mismo formato que `usePracticeSession.saveExerciseLog`).

