# Diccionario de acordes: modo Progresión

El diccionario tiene dos modos: **Un acorde** (todas las posiciones de un acorde) y **Progresión**. En Progresión el usuario escribe una rueda de hasta 8 acordes y el panel propone una posición para cada uno pensando en el cambio.

## Decisiones (dic. 2026)

- **Criterio:** primero la facilidad del cambio y después el sonido. El sonido solo desempata.
- **Guía:** por defecto se muestra un camino ya calculado. El usuario puede mover cualquier acorde (flechas «Opción n de N» o «Todas»). El acorde movido queda fijado («Tu elección») y el resto de la rueda se recoloca alrededor. Se pueden fijar varios acordes para montar un camino propio: cada chip fijado lleva un punto, la × de «Tu elección» suelta ese acorde para que vuelva a adaptarse y «Restablecer camino» quita todas las fijaciones.
- **Entrada:** de momento solo se escribe en el propio panel. No viene de Composición, Armonización ni de los ejercicios.
- **Sin controles extra:** nada de «sin cejillas», «zona» ni similares.
- **Escuchar:** un botón que toca la rueda una vez y vuelve al primer acorde, para oír también el cambio de cierre.
- **En pantalla:** una línea por acorde que explica el cambio desde el anterior («Desde C · se quedan 2 dedos») y un anillo dorado en los dedos que no se levantan. La explicación larga va en el ⓘ.

## Motor (`lib/voiceLeading.ts`)

La rueda se trata como un ciclo: el cambio del último acorde al primero también cuenta. Se prueba cada posición del primer acorde y se busca el camino más barato hasta el final (programación dinámica). Los costes de cada par de acordes seguidos se calculan una sola vez (`analyzeProgression`). Para ordenar las opciones de un acorde, se rota la rueda para que ese acorde quede primero, y una sola pasada da el coste de cada posición. Con 8 acordes de unas 40 posiciones tarda pocos milisegundos.

**Coste propio de una posición:**
- dedos usados
- cejilla (de 2 cuerdas, de 3–4 o completa)
- apertura de más de 3 trastes
- cuerdas apagadas entre cuerdas que suenan (muy penalizado, porque cuesta rasguearlas limpias)
- pocas notas
- posición muy aguda
- bajo que no es la fundamental

**Coste del cambio:**
- desplazamiento de la mano (crece con la distancia: uno o dos trastes casi no cuestan y un salto por el mástil sí)
- dedos que hay que colocar de nuevo
- dedos que deslizan por la cuerda (coste bajo)
- dedos que se quedan (restan coste)
- montar una cejilla
- salto de la nota aguda (criterio de sonido, peso pequeño)

La mano no se deduce de la digitación de la base de datos, porque varía demasiado (`x32000` viene con los dedos 2-1). Una forma con cuerdas al aire que no pasa del traste 3 cuenta como posición abierta. En el resto, la mano va en el traste más bajo pisado.

**Comprobaciones hechas al ajustar los pesos (deben seguir saliendo así):**

| Rueda | Camino |
|---|---|
| C Am F G | x32010 · x02210 · 10321x · 320003 |
| G D Em C | 320003 · xx0232 · 022000 · x32010 |
| Dm7 G7 Cmaj7 | xx0211 · 320001 · x32000 |
| Bm G D A | x24432 · 320003 · xx0232 · x02220 |
| Am7 D7 Gmaj7 Cmaj7 F#m7b5 B7 Em | todo en posición abierta, con B7 x21202 |

## Caja de texto y acordes fuera de la base de datos

`data/chords.json` trae 63 tipos por raíz y le faltan acordes habituales (7♯11, m7♭9, 13♭9, madd9, add11…). En lugar de añadir más menús, el panel tiene una caja «Escribir»:

- **Un acorde:** escribes «Bb7#11», «F#m7b5» o «D/F#» y se muestra.
- **Progresión:** escribes la rueda entera («C Am F G») y se añade de golpe.

**`lib/chordSymbols.ts`** lee el cifrado y devuelve sus notas, marcando cuáles son obligatorias y cuáles se pueden omitir en la guitarra (la quinta, la novena bajo una oncena…). Admite las grafías habituales: `maj7`/`M7`/`Δ7`, `m`/`-`/`mi`, `ø`, `°`, `+`, paréntesis, `6/9` y bajo con barra. Lee también los 63 sufijos de la base de datos.

**Se usa la base de datos si tiene esas notas**, aunque sea con otro nombre (7♯5 → `aug7`, maj7♯11 → `maj#11`). Si no, `getChordData` las calcula con **`lib/chordGenerator.ts`**:
- busca en ventanas de 4 trastes (cuerdas al aire solo cerca de la cejuela, o como bajo)
- exige todas las notas obligatorias, el bajo correcto y al menos 4 cuerdas
- admite como mucho una cuerda apagada entre las que suenan
- cabe con 4 dedos y una cejilla
- ordena con `positionCost` del motor de progresiones y se queda con las 24 mejores

El panel avisa de que son posiciones calculadas. Comprobado: los primeros resultados para C, Am, G7, E y F coinciden con las formas clásicas (`x32010`, `x02210`, `320001`, `022100`, `xx3211`).

Los sufijos de la base de datos con nombres poco claros se muestran como en un cifrado: `aug7` → 7♯5, `augmaj7` → maj7♯5, `aug9` → 9♯5, `majb5` → (♭5), `maj#11` → maj7♯11.

## Siguientes pasos posibles

- Botón «Posiciones cercanas» en Composición, que rellene `shapes` con el mismo motor.
- Abrir una progresión desde Armonización o Composición en este modo.
- Caminos alternativos por zona del mástil (cerca de la cejuela, hacia el traste 5, hacia el traste 8).
