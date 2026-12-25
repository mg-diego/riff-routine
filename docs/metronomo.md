# Metrónomo

Motor, controles y entrenador de tempo del metrónomo del reproductor. Estado y siguientes pasos en [roadmap-funcionalidades.md](roadmap-funcionalidades.md).

## 0. Motor de metrónomo ✅

**Problema que había:** `setInterval` en el hilo principal (clics irregulares con carga de alphaTab/timer), cada cambio de BPM reiniciaba el pulso (al teclear "120" pasaba por 1 → intervalo de 60 s), acento casi inaudible y sin referencia visual.

**Cómo está ahora** — [hooks/useMetronome.ts](../hooks/useMetronome.ts):
- Patrón "two clocks": un ticker cada 25 ms (en un Web Worker para que no lo frene una pestaña en segundo plano; con *fallback* a `setInterval`) programa los clics con 120 ms de antelación sobre el reloj de `AudioContext`.
- Cambios de BPM/compás/subdivisión se aplican al vuelo sin reiniciar. BPM fuera de 30–300 se ignora (valores intermedios al teclear).
- Cada ejecución usa su propio `GainNode` de salida: al parar se desconecta y se silencian los clics ya programados.
- Indicador visual: cola de tiempos de pulso leída con `requestAnimationFrame`, compensando `outputLatency` para que el punto se ilumine cuando el clic suena de verdad.
- Sonidos (`CLICKS`): acento 1760 Hz, pulso 880 Hz (una octava), subdivisión 1320 Hz muy suave, entrada 1175 Hz senoidal más larga.

## 2. Controles del metrónomo ✅

UI en [components/player/MetronomeControls.tsx](../components/player/MetronomeControls.tsx) (+ `.module.css`), montada en [PlayerHeader.tsx](../components/player/PlayerHeader.tsx). Con partitura se maneja desde el panel lateral («Qué suena» → «Solo clic», más el botón de ajustes, sin velocidad ni compás de entrada, que ya tienen su control allí); sin ella, en la cabecera. Ver [ui-sala-practica](ui-sala-practica.md#una-cabecera-un-reproducir). Lógica de BPM por teclado en [hooks/usePlayerHeader.ts](../hooks/usePlayerHeader.ts) (`nudgeMetronomeBpm`, `resetMetronomeTempo`). Textos en `PlayerHeader.metronome.*` de `messages/{es,en}.json`.

- Compás 2/4–7/4, subdivisión (negras, corcheas, tresillos, semicorcheas), velocidad 100/75/50/25 % (no cambia el BPM registrado; el chip muestra el BPM real), compás de entrada.
- Persisten en `localStorage` (`riff-routine:metronome`): compás, subdivisión y entrada. La velocidad vuelve a 100 % al cambiar de ejercicio.
- Atajos: ↑/↓ ±1 BPM, Shift ±5, Espacio iniciar/parar, Enter → 100 % y BPM sugerido. Espacio/Enter solo si **no** está el panel lateral, porque `SidebarControls` ya usa Espacio, Esc, M, L, +/−. `SmartFretboard` usa ←/→.
- ↑/↓ editan "BPM Actual" si es editable; si el ejercicio no tiene BPM (`has_bpm === false`) editan el BPM propio del metrónomo; si el BPM está deshabilitado (preview) no hacen nada y la tecla sigue su curso normal.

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

