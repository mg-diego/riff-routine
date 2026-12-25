# Sala de práctica: menos información en pantalla

Guía para ordenar la UI de la sala de práctica (cabecera, resultado de la pasada, paneles de cada herramienta, partitura y panel lateral) con una solución común a todos los paneles.

## Diagnóstico (diciembre 2026)

Cinco capas apiladas que pesan lo mismo, y lo que se toca queda abajo: título de página → cabecera (3 filas) → resultado de la pasada → panel de la herramienta → partitura (que además repetía el título). A la derecha, el panel lateral (reproducción, herramientas, pistas, sonido, zoom, hoja). En el entrenador de velocidad, la tablatura quedaba por debajo del pliegue a 1080p.

Patrones repetidos en los 9 paneles:

- Cada panel resuelve su cabecera a su manera (7 `.title` / `.description` / `.subtitle` / `.hint` distintos).
- Explicaciones largas siempre visibles: velocidad `evalHint` (296 car.), armonía `practice.hint` (201) y `modalHint` (174), audio `dropText` (199) y `shortcuts` (151), composición `intro` (147) y un texto de ayuda en cada tarjeta, ritmo `playHint` (102).
- La misma instrucción en dos sitios ("Dale al Play del panel lateral…" en ritmo y velocidad).
- Información de consulta tratada como principal: equivalencias de figuras, descripciones de niveles, avisos por canal.
- Selectores en fichas grandes de dos líneas.
- Duplicados entre zonas: "Click de la pista" (lateral) y el metrónomo de la cabecera.

## Dos familias de panel

- **A. Generador + partitura** (velocidad, ritmo, escalas): el panel configura; lo principal es la partitura. Sobra altura → barra de controles compacta encima de la partitura.
- **B. Herramienta a pantalla completa** (oído, acordes, armonía, improvisación, composición, audio): el panel es lo principal. Sobran textos → quitar ruido, no espacio.

## Reglas

1. **Una línea de título por herramienta**: nombre + ⓘ. Dentro del ⓘ, la descripción, el "cómo se usa" y los atajos. Se abre sola la primera vez; al cerrarla queda tras el ⓘ (por herramienta y navegador).
2. **Ningún texto de ayuda visible de más de una línea** (~90 car.). Lo largo va al ⓘ; lo contextual solo aparece cuando aplica. Los estados vacíos (sin archivo, sin vídeo) sí pueden explicar.
3. **Controles en una barra horizontal**: grupos con etiqueta y controles segmentados compactos; el nombre largo solo en la opción elegida.
4. **La información de consulta, plegada** ("Ver más", recuerda su estado por herramienta).
5. **Modo foco al tocar** (familia A): con Play o el metrónomo en marcha, la barra de controles se reduce a una línea resumen; al parar vuelve.
6. **El resultado de la pasada, plegado en una línea**; análisis, exigencia y sincronía bajo demanda.

Objetivo medible: familia A, la partitura empieza a menos de ~350 px del borde superior a 1080p; familia B, ningún párrafo de ayuda visible por defecto.

## Piezas comunes

| Pieza | Dónde | Sustituye a |
|---|---|---|
| `ToolHeader`, `useToolInfo`, `ToolInfoButton`, `ToolInfoPanel` | [components/player/panels/ToolHeader.tsx](../components/player/panels/ToolHeader.tsx) | cabeceras propias de cada panel, descripciones y ayudas largas |
| `ControlBar`, `ControlGroup`, `Segmented`, `ControlHint`, `ControlFoot` | [components/player/panels/PanelControls.tsx](../components/player/panels/PanelControls.tsx) | filas de fichas de cada panel |
| `useReference`, `ReferenceToggle`, `ReferencePanel` (plegable con estado guardado) | ídem | equivalencias, compases del patrón, teoría de la escala |
| `useFocusMode` + `FocusLine` | [PanelControls.tsx](../components/player/panels/PanelControls.tsx) | panel completo visible mientras se toca |

## Panel a panel

| Panel | Barra de controles | Al ⓘ | Plegado |
|---|---|---|---|
| Velocidad | notas por pulso · lick · notas/s · otro lick | descripción, `evalHint` | equivalencias |
| Ritmo | modo · nivel · regenerar | descripción, `playHint` | explicaciones de nivel (una línea con la elegida) |
| Escalas | tónica · escala · ver notas/intervalos/acordes/colores | — | — (además usa colores fijos en vez de tokens) |
| Oído | modo · nivel · dirección | descripción del modo, atajos | — (el aviso de confusiones se queda: es un resultado) |
| Acordes | buscador | subtítulo | — |
| Armonía | tonalidad · modo | subtítulo, `practice.hint`, `modalHint` | siguientes pasos |
| Improvisación | tonalidad · BPM | — (la descripción es estado vacío) | escalas por acorde (ya plegadas) |
| Composición | título · tonalidad | introducción, ayudas de las tarjetas | plantillas, melodía, letra |
| Audio | transporte · velocidad · tono | ayuda de la onda, atajos, privacidad, avisos de tono y canal | nube, canales |

## Decisiones

- **Explicaciones**: abiertas la primera vez, luego tras el ⓘ.
- **Guardar progreso + Cerrar ejercicio → una sola acción**: "Terminar" guarda y cierra; lo hecho sin cerrar se guarda solo cada minuto mientras corre el tiempo.

## Fases

1. ✅ **Lo básico**: fuera el título de página (queda para lectores de pantalla) y el `\title` de las partituras generadas (velocidad, ritmo); resultado plegado en una línea (%, diferencia con la anterior, qué mejorar, Escuchar, Análisis); el desglose, la comparación completa, la exigencia y la sincronía dentro del análisis; `ToolHeader` + ⓘ en velocidad, ritmo, oído, acordes y armonía, y el ⓘ suelto en audio y composición.
2. ✅ **`ControlBar` + `Segmented` + `Reference`** en velocidad, ritmo, escalas y oído. Velocidad y ritmo pasan a una columna (barra de controles · ayuda de una línea · consulta plegada: equivalencias, compases generados); escalas, el selector en una barra (la escala B solo al comparar, sin las notas exclusivas repetidas bajo cada selector), la teoría plegable y tokens en lugar de colores fijos; oído, nivel y dirección segmentados con la ayuda del nivel en una línea. Fuera el CSS que quedó sin usar en los paneles.
3. ✅ **Cabecera en una fila**: tipo de sesión y nivel en una línea pequeña sobre el título (fuera la pastilla y el separador); tempo y metrónomo; entrada + afinador (solo icono); tiempo en pequeño (el estado va en el tooltip); **Terminar** (guarda y cierra). Fuera "Guardar progreso": mientras corre el tiempo se guarda solo cada minuto (fuera de rutinas), actualizando el mismo registro de la sesión, y el aviso al salir cuenta solo lo no guardado desde el último guardado. En rutinas desaparece la barra de progreso (el contador «2 / 5» ya lo dice).
4. ✅ **Modo foco** en velocidad y ritmo: con la partitura o el metrónomo sonando, el panel se reduce a una línea resumen ("Semicorcheas · Cromático · 6,7 notas/s") con "Cambiar"; al parar vuelve. La cabecera avisa del metrónomo con `onMetronomePlaying`.
5. ✅ **Editores grandes**: composición (paleta, insertar y plantillas al ⓘ; se quedan las sugerencias de "después de X suele sonar"), audio (ayuda de tono al ⓘ; velocidad y canal se quedan: cortas o sobre la opción elegida), armonía ("primero en bucle, después compón" al ⓘ; se quedan la nota de los modos, que es contenido, y el aviso de por qué no hay "componer").

Además: el título de cada panel repetía el nombre que ya da la cabecera ("Velocidad" / "Entrenador de velocidad"). `ToolHeader` lo deja solo para lectores de pantalla y el ⓘ pasa a pastilla "Cómo funciona"; en velocidad va en la fila de la ayuda y desaparece la fila de título.

## Una cabecera, un Reproducir

Aprobado con un boceto antes de programarlo (diciembre 2026). La cabecera ocupaba 3 o 4 filas en una rutina, había tres clics (pista, metrónomo de la cabecera, compás de entrada) y la barra espaciadora hacía cosas distintas según la pantalla.

- **Cabecera en una fila** ([PlayerHeader.tsx](../components/player/PlayerHeader.tsx)): título, posición en la rutina, tempo, tiempo y «Terminar» (mismo texto y sitio siempre, sin relleno: el botón crema es Reproducir). El tempo es un solo bloque ([TempoControl.tsx](../components/player/TempoControl.tsx)); su panel tiene −/+, el % de la partitura, el objetivo y el BPM sugerido. La fila se mide a sí misma (container queries): si falta sitio, «Siguiente» se queda en la flecha.
- **Un solo Reproducir** ([SidebarControls.tsx](../components/player/SidebarControls.tsx)), también con Espacio. «Qué suena» decide qué reproduce: tablatura, audio o **solo clic**, que es el antiguo metrónomo de la cabecera. Al lado, Clic, Cuenta atrás (vale para las tres opciones) y los ajustes del clic (compás, subdivisión y entrenador, que solo afectan a «Solo clic»: con la partitura, el clic sigue sus compases).
- **Un hueco para la guitarra**: «Conectar guitarra» y, una vez conectada, «Evaluar»; los ajustes de la entrada pasan a un botón redondo junto al afinador. Sus paneles se abren al lado del lateral, sobre la partitura (`hooks/useSidePanel.ts`).
- El metrónomo y la entrada siguen viviendo en `PlayerHeader` (de ellos dependen la evaluación y los objetivos); se dibujan en el lateral con un portal (`SidebarSlots`).
- **Sin partitura** no hay columna derecha: en un PDF y en escalas, el metrónomo y la entrada van en la cabecera. Entrenamiento auditivo no lleva metrónomo ni afinador: Espacio es su «Escuchar».
- **Un ejercicio sin archivo ni grabación** ([NoScoreRoom.tsx](../components/player/NoScoreRoom.tsx)) tiene el metrónomo en grande en el centro y las notas al lado, con los botones para añadir tablatura o grabación sin salir ni perder el tiempo contado. El metrónomo sigue siendo el de `PlayerHeader`, dibujado con un portal (`stageSlot`); la cabecera quita entonces su tempo y su clic para no repetirlos. El tiempo empieza al sonar el metrónomo, no con cualquier clic.
- **Menú de la app plegado** en la sala con pantallas de menos de 1366 px (`lib/sidebar.ts`); desplegarlo dura lo que la visita y no cambia lo guardado para el resto de la app.

## Tiempo, cierre y resumen

- **Abrir no es practicar.** El cronómetro espera a la primera acción real: reproducir la partitura o la grabación, el metrónomo, usar una herramienta sin partitura (un clic o una tecla en su panel) o el propio botón del cronómetro. La fila de `practice_sessions` se crea entonces, no al abrir (`hooks/usePracticeSession.ts`). Un PDF es la excepción: no hay nada que reproducir, así que el tiempo arranca solo cuando el documento ya se ve (si no carga, no arranca). A cambio, dejarlo abierto sin tocar también suma; se puede pausar con el botón del cronómetro y se pausa solo al cambiar de pestaña.
- **En una rutina, cada ejercicio espera a tocar**, aunque el anterior estuviera contando (los PDF arrancan solos).
- **Pausa tras un minuto sin actividad** (`lib/practiceIdle.ts`): si no suena nada, nadie toca la pantalla ni el teclado y la guitarra conectada no da ninguna nota, el tiempo se para y lo dice bajo la cabecera. Vuelve al reproducir, al oír la guitarra o con «Sigo practicando», que además quita la pausa en ese ejercicio. No se aplica a los PDF ni si el tiempo se puso en marcha a mano. Cada reproductor avisa de que suena en `lib/sounding.ts` (`useSounding`): uno nuevo tiene que hacerlo también.
- **Umbrales** (`lib/practiceDay.ts`): menos de 5 s no se guarda; un día cuenta para la racha, los días activos y el objetivo semanal desde 2 min, salvo el de la primera sesión de la cuenta, que cuenta siempre (la app acaba de darla por hecha); «Retoma donde lo dejaste» ignora sesiones de menos de 2 min. Un registro manual sin tiempo cuenta su día. Se aplica también al historial anterior, así que una racha hecha de visitas cortas puede bajar.
- **El tiempo guardado es el del cronómetro**, sin redondear a 1 min y sin contar la página abierta en pausa. Los totales en minutos se redondean igual en todas las pantallas y nunca muestran 0 si hay tiempo guardado (`wholeMinutes`). En una rutina, volver a un ejercicio no suma dos veces lo ya practicado.
- **Bucle por defecto en partituras cortas** (`lib/scoreLoop.ts`): en una rutina y en el paso «Toca encima» de la primera sesión, una partitura de hasta 60 s a su tempo empieza con el bucle puesto; si no, había que pulsar Reproducir en cada vuelta (4 compases duran 11 s). Se decide una vez por partitura: si se quita, sigue quitado hasta el siguiente ejercicio. Un ejercicio suelto empieza sin bucle.
- **Finalizar rutina** enseña solo lo practicado. Corregir tiempos o BPM (de cualquier ejercicio) queda tras un enlace.
- **Terminar** muestra un resumen (`components/player/SessionSummary.tsx`): tiempo, BPM frente a la última vez, progreso al objetivo y un siguiente paso. El botón principal vuelve a la pantalla desde la que se abrió (`lib/practiceOrigin.ts`, por pestaña). El resumen sustituye al reproductor, y así para todo lo que suena. La primera sesión guiada conserva su propio cierre.
- **Pasar de ejercicio en una rutina:** el botón dice «Siguiente»; el nombre del ejercicio, al pasar el ratón.
