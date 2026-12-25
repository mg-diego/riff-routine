# Roadmap de funcionalidades

Estado de cada funcionalidad y lo siguiente que toca. El detalle de cómo está hecha cada una vive en su documento (columna «Doc»); el análisis de la app de referencia y del mercado, en [analisis-mercado.md](analisis-mercado.md).

**Cómo mantenerlo** (personas y agentes):
- Al terminar o avanzar una funcionalidad: actualizar **su fila** (estado + lo siguiente, una o dos líneas) y escribir el detalle en su doc, no aquí.
- Funcionalidad nueva visible para el usuario: fila nueva, y doc propio si tiene decisiones o diseño que contar.
- Migración nueva en `supabase/migrations/`: añadirla a «Migraciones por aplicar». Al aplicarla en Supabase, quitarla.
- Nada de historial aquí (fechas de cada cambio, cifras de pruebas): eso va en el doc de la funcionalidad o en git.
- La app de referencia nunca se nombra en el repo (ni URL, ni usuarios, ni autores).

Usuario objetivo: guitarrista intermedio o avanzado, web, global; sin gamificación ni funciones sociales.

## Estado

| # | Funcionalidad | Prioridad | Estado | Doc |
|---|---|---|---|---|
| 0 | Motor de metrónomo + indicador de pulso | — | ✅ | [metronomo](metronomo.md) |
| 2 | Controles del metrónomo (compás, subdivisión, % velocidad, entrada, atajos) | Alta | ✅ | [metronomo](metronomo.md) |
| 5 | Entrenador de tempo (rampa / lento-rápido) | Media | ✅ | [metronomo](metronomo.md) |
| 1 | Objetivos de tempo por hitos | Alta | ✅ (editar y borrar objetivos, 2026-12-17; un solo objetivo de BPM por ejercicio en toda la app). Ideas: tener en cuenta la velocidad de la partitura, mostrar `tempo_goal_runs`, ofrecer subir `bpm_goal` al completar | [objetivos-rotacion-plan](objetivos-rotacion-plan.md) |
| 3 | Rotación | Alta | ✅. Ideas: «añadir a rotación» desde cada fila y desde el reproductor | [objetivos-rotacion-plan](objetivos-rotacion-plan.md) |
| 4 | Plan automático por tiempo disponible | Alta | ✅ | [objetivos-rotacion-plan](objetivos-rotacion-plan.md) |
| 6 | Registro manual de práctica | Media | ✅ (desde el historial del ejercicio). Falta: registro rápido desde la home | [objetivos-rotacion-plan](objetivos-rotacion-plan.md) |
| T | Taxonomía de ejercicios (área · técnicas · formato) | Alta | Fases 1–4 ✅, también al importar una lista; siguiente: fase 5 (pack de ejercicios de sistema) | [taxonomia-ejercicios](taxonomia-ejercicios.md) |
| 7 | Reparto por áreas en Estadísticas | Media | ✅ (fase 3 de la taxonomía) | [taxonomia-ejercicios](taxonomia-ejercicios.md) |
| TM | Curso de teoría por niveles (`/theory`) | Alta | ✅ Niveles I–IX, contenido propio (reescrito 2026-12-04), solo en español | [teoria-musical](teoria-musical.md) |
| 10 | Afinador | Media | ✅. Falta: probar con guitarra y micro; modo bajo | [evaluacion-toque](evaluacion-toque.md) |
| 12 | Evaluación del toque (interfaz o micro): ritmo, notas y acordes contra la partitura | Media | Fases 1–3 ✅, probado con POD Go. Falta: que las pasadas con metrónomo (rejilla, velocidad) usen el modelo de notas; rediseño para micro de portátil (latencia por retorno del clic) | [evaluacion-toque](evaluacion-toque.md) |
| 15 | Historial de pasadas evaluadas | Alta | ✅ (con nombre de sección si la pasada cubre una). Ideas: marcar en la tab los compases que fallan siempre | [evaluacion-toque](evaluacion-toque.md) |
| 16 | Grabarte y escucharte | Alta | En curso: escuchar la última pasada con su clic (solo en memoria, `lib/take.ts`). Falta: guardarla y comparar con semanas atrás | [evaluacion-toque](evaluacion-toque.md) |
| 13 | Catálogo en la biblioteca + Entrenamiento | Alta | ✅ 11 colecciones (46 partituras + presets de Oído e Improvisación), rutinas plantilla que se tocan sin guardarlas, subida automática tras deploy. Siguiente: presets de Escalas y Armonización; más contenido | [catalogo-biblioteca](catalogo-biblioteca.md), [content/catalog](../content/catalog/README.md) |
| 14 | Practicar sobre la grabación (MP3: velocidad, tono, bucle A-B) | Alta | ✅. Falta: probar el motor en navegador con archivos reales | [practicar-grabacion](practicar-grabacion.md) |
| 23 | Canción con audio: tab + MP3/YouTube sincronizados, transporte único | Alta | ✅ Fases 1–5 (2026-12-16/17); ver el doc para lo que falta probar | [cancion-con-audio](cancion-con-audio.md) |
| 24 | Secciones de la partitura (marcadores de Guitar Pro) | Media | ✅ Barra de secciones: clic = ir, doble clic = seleccionar; salta también la grabación | `lib/scoreSections.ts` |
| 25 | Diccionario de acordes: modo Progresión | Media | ✅ | [progresiones-acordes](progresiones-acordes.md) |
| 27 | Improvisación: qué tocar sobre una base (vídeo, acordes escritos o tonalidad) | Media | ✅ Acordes escritos en texto, que suenan en bucle con el mástil siguiéndolos; se guardan sin vídeo; entrada desde el diccionario; notas escritas según la tonalidad y metrónomo al tempo de la pista. Siguiente: detectar la tónica en cadencias (ii–V–I) | [improvisacion](improvisacion.md) |
| 21 | Landing: vender la evaluación del toque | Alta | ✅ Se puede probar sin cuenta y hay tabla Gratis / Pro con los límites; rediseñada con una tablatura animada y capturas reales | [primera-experiencia](primera-experiencia.md) |
| 22 | Primera sesión guiada en lugar del tour | Alta | Fases 1, 2 y 4 ✅ (el plan de hoy no cambia entre visitas y la primera sesión siempre cuenta su día); la 3 (email) solo si se decide. Durante la guía solo se ven reproducir, tempo y la guía; la bienvenida pregunta el nivel y el plan lo respeta. Falta la prueba manual de abajo | [primera-experiencia](primera-experiencia.md) |
| 29 | Modo invitado: sesión propia y aislada, que se convierte en cuenta sin perder lo practicado | Alta | ✅ Falta aplicar la migración y activar las altas anónimas en Supabase; hasta entonces entra en la demo compartida. Después: retirar la cuenta demo | [primera-experiencia](primera-experiencia.md#modo-invitado) |
| 30 | Rediseño visual de la app: que se vea música fuera del reproductor | Media | ✅ Inicio, ficha del ejercicio, Biblioteca, Estadísticas, Mis Rutinas, rutina abierta y Nuevo ejercicio (portada, si no tablatura, si no icono) | [primera-experiencia](primera-experiencia.md), [catalogo-biblioteca](catalogo-biblioteca.md#ficha-del-ejercicio-y-vista-previa-de-la-tablatura), [objetivos-rotacion-plan](objetivos-rotacion-plan.md#5-mis-rutinas-plantillas-y-rutina-abierta-), [estadisticas](estadisticas.md) |
| UI | Sala de práctica con menos información en pantalla | Alta | ✅ Cabecera en una fila, un solo Reproducir (tablatura, audio o solo clic) y menú plegado en tablet; sin partitura, metrónomo en grande y notas. Falta: probarlo con guitarra real | [ui-sala-practica](ui-sala-practica.md) |
| 28 | Práctica real: el tiempo empieza al tocar en cada ejercicio y se pausa tras un minuto sin actividad, resumen al terminar y vuelta a la pantalla de origen; bucle por defecto en partituras cortas de una rutina | Alta | ✅ Con un PDF el cronómetro arranca solo al abrirlo | [ui-sala-practica](ui-sala-practica.md) |
| 26 | Centro de ayuda público (`/help`), enlazado desde donde surge el problema | Media | ✅ Conectar la guitarra y Entender la evaluación (2026-12-18). Siguiente: ampliar según lo que pregunte la gente (atajos, cuenta y Pro) | [ayuda](ayuda.md) |
| 17 | Importar MusicXML (y tabs en texto → alphaTex) | Media | Pendiente | — |
| 18 | Uso en tablet: pantalla encendida (Wake Lock), reproductor en horizontal | Media | Pendiente | — |
| 9 | Retos diarios | Baja | Pendiente; decidir antes si se quiere algo de gamificación | — |
| 19 | Notas por sesión o por pasada | Baja | Pendiente | — |
| 20 | Notas del mástil con la guitarra (la app pide una nota y te escucha) | Baja | Pendiente | — |
| 8 | Exportar CSV | Baja | Descartado por ahora | — |
| 11 | Apuestas grandes: modo espera, social, economía, asistente IA | Exploratorio | — | [abajo](#11-apuestas-grandes) |

## Migraciones por aplicar

Se aplican a mano en el SQL editor de Supabase. Todas aplicadas hasta `20261216_pass_section_name.sql` (confirmado 2026-12-18). Pendientes:

- `20261225_practice_level.sql`: el nivel del perfil (`profiles.practice_level`). Sin ella, el nivel solo se guarda en el navegador.
- `20261225_guest_accounts.sql`: modo invitado. Después de aplicarla, activar «Allow anonymous sign-ins» en Authentication → Sign In / Providers (y «Allow manual linking» si se usa Google).

## Pruebas manuales pendientes (con la guitarra)

- Recorrido completo de un usuario nuevo: landing → registro → bienvenida → sesión guiada con pasadas evaluadas → cierre.
- «Evaluar» con el micrófono del portátil, sin interfaz (caso medio: altavoces, sin auriculares).
- Canción con audio (MP3 y YouTube) y la herramienta de grabación en el navegador con archivos reales.
- Improvisación con acordes escritos: bucle sonando, mástil siguiéndolo y guardar una pista sin vídeo.

## 11. Apuestas grandes

Exploratorio, sin decidir:
- **Modo espera:** la tablatura se detiene hasta que tocas la nota correcta (la detección de tono ya existe).
- **Puntuación en vivo** con combo mientras tocas (hoy se evalúa al terminar la pasada).
- **Social y economía** (duelos, clasificaciones, puntos, cosméticos): fuera del usuario objetivo.
- **Asistente IA** que lee el historial y propone planes y objetivos de tempo, con permiso explícito para modificar. Podría ser una ventaja Pro.
