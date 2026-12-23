# Improvisación: qué tocar sobre una base

El panel de improvisación (`components/player/panels/ImprovPanel.tsx`, lógica en `lib/improv.ts`) responde a «¿qué toco encima de esto?». La base puede ser:

- **Unos acordes escritos** (`Am F C G`): suenan en bucle con el sampler de guitarra.
- **Un vídeo de YouTube**, con sus acordes si el usuario los escribe. Las pistas oficiales traen además la forma (acordes contra el tiempo del vídeo, `lib/trackForm.ts`).
- **Solo una tonalidad**: escalas habituales en ella.

Se entra desde Backing Tracks («Nuevo track»), desde Composición («Improvisar encima») y desde el modo Progresión del diccionario de acordes («Improvisar encima»). Las dos últimas mandan la rueda por la URL (`?chords=C:major,A:m,F:/A`).

## Decisiones (dic. 2026)

- **No hay una herramienta aparte de «búsqueda inversa de escala».** Con los acordes, este panel ya da la respuesta; separarla habría duplicado `analyzeProgression` con otra interfaz.
- **No se presenta como buscador.** C–Am–F–G «encaja» en C jónica, A eólica, D dórica…, que son las mismas siete notas. Una lista de escalas parece un menú de opciones distintas, pero lo que cambia el sonido es el centro tonal. Por eso el panel elige una tónica, pone primero su pentatónica y, con la base sonando, marca en el mástil las notas del acorde que suena.
- **Los acordes se escriben, no se eligen.** Un cuadro de texto, como en un cancionero, en lugar de dos desplegables por acorde. `parseProgression` usa el lector de símbolos del diccionario (`lib/chordSymbols.ts`). Pasa a los nombres de la base de datos los que tienen las mismas notas (`C-7` → Cm7, `BbΔ7` → Bbmaj7) y conserva tal cual los que no están (`Bb7#11`). Las palabras que no entiende se señalan al salir del cuadro, no a mitad de palabra.
- **Sin vídeo, los acordes suenan.** Sin audio no hay nada sobre lo que practicar. `hooks/useChordLoop.ts` reutiliza el planificador de Armonización y Composición (`useProgressionLoop`):
  - un compás de 4/4 por acorde, rasgueo en negras;
  - el tempo sale del campo BPM de la pista (90 por defecto);
  - para alargar un acorde se repite (`Am Am F G`), sin otro control;
  - suena la primera digitación de la base de datos, y un voicing apilado mientras carga.
- **El mástil sigue al bucle igual que a una pista oficial:** las notas del acorde en dorado y las del siguiente justo antes del cambio. Con más de un acorde distinto aparece «Una escala / Por acorde», que sustituye a la lista «Escalas por acorde».
- **Una pista se puede guardar sin vídeo.** `youtube_url` se guarda vacío y, si no tiene título, la pista se llama como su rueda. En la biblioteca, su tarjeta muestra los acordes en lugar de la miniatura.

- **Las notas se escriben como la tonalidad.** Por dentro todo se compara con los nombres con sostenido (`CHROMATIC_NOTES`); al mostrarlas, `noteNamesFor` (`lib/harmony.ts`) da a cada nota su letra en la escala: C E♭ F G B♭ en Do menor, F♯ en Sol menor armónica. Lo usan también Escalas, la biblioteca de pistas y, con la armadura del compás, el mástil de la partitura.
- **El metrónomo de la cabecera arranca al tempo de la pista** (y cambia si se edita su BPM). Después se puede mover sin tocar la pista.

## Límites conocidos

- La tónica detectada es la raíz del primer acorde sobre la que encaja una escala de 7 notas. Falla en cadencias que no empiezan en la tónica: `Dm7 G7 Cmaj7` sale en D dórica en lugar de C. El usuario puede fijar la tonalidad a mano, y la tonalidad elegida manda si los acordes caben en ella. Mejora posible: preferir la resolución de un V7 (el acorde una quinta por debajo de un dominante) o el último acorde.
- El bucle no tiene compás ni rasgueo configurables: a propósito, para no llenar el panel.

## Siguientes pasos posibles

- Mejorar la detección de la tónica en cadencias (ver arriba).
- Clic de metrónomo opcional en el bucle.
