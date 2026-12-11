# Diccionario de acordes: modo Progresión

El diccionario tiene dos modos: **Un acorde** (todas las posiciones de un acorde) y **Progresión**. En Progresión el usuario escribe una rueda de cualquier número de acordes y el panel propone una posición para cada uno pensando en el cambio.

## Decisiones (dic. 2026)

- **Criterio:** primero la facilidad del cambio y después el sonido. El sonido solo desempata.
- **Guía:** por defecto se muestra un camino ya calculado. El usuario puede mover cualquier acorde (flechas «Opción n de N» o «Todas»). Al mover un acorde, el resto de la rueda se queda congelada donde estaba: nada cambia sin que el usuario lo pida. Para recolocar hay tres acciones: «Adaptar este» (solo el acorde que se ve, contra sus vecinos tal y como están), «Adaptar los N siguientes» (los que van detrás en la lista; ese y los anteriores no se mueven) y «Recalcular todo» (el camino propuesto desde cero). Adaptar avanza paso a paso (`bestFollowing`): cada acorde toma el cambio más fácil desde el anterior tal y como está, sin mirar el siguiente, y paga 0,5 por cada traste que se aleja de la zona del acorde de referencia, a partir de un traste de margen. Para «Adaptar los N siguientes» la referencia es el acorde que se ve; para «Adaptar este», el último acorde movido. Primero se probó con el camino óptimo de toda la rueda, pero sacrificaba el primer cambio para mejorar los de más adelante (con B♭7♯11 en 6767xx, Amaj7 volvía a x02120 o subía al traste 10). El usuario valora que cada paso desde su acorde sea fácil. Los dos botones de adaptar solo aparecen cuando el usuario ya ha movido algo y cambiarían algo, así que también avisan de que un acorde no encaja. Se probó primero con acordes «fijados» que arrastraban a los demás; el usuario quería control explícito y se cambió (dic. 2026).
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
- apertura entre dedos vecinos: cada traste de más respecto a «un dedo por traste» suma 1,5, y 2 entre medio y anular (xx7699 —índice 6, medio 7, anular 9— cuesta más que la cejilla 577655)
- cejilla con un dedo que no es el índice, o dos cejillas a la vez
- cuerdas apagadas entre cuerdas que suenan (5 cada una, porque cuesta rasguearlas limpias)
- forma conocida (−1,2): los acordes abiertos de siempre y las cejillas de forma de Mi y de La en mayor, menor, 7, m7 y maj7 (`lib/commonShapes.ts`)
- pocas notas
- posición muy aguda
- bajo que no es la fundamental

**Coste del cambio:** lo principal es cuánto viaja cada dedo (dic. 2026, a petición del usuario: «siempre acordes cercanos, luego que no sean muy difíciles»).
- recorrido de cada dedo que toca en los dos acordes: 0,45 por traste y 0,35 por cuerda (en una cejilla cuenta el centro de las cuerdas que pisa); un dedo que no se mueve resta 0,4
- dedo que se coloca de nuevo: 0,9; pasar de cejilla a nota suelta, o al revés: 0,6
- todo el coste del cambio pesa ×1,5 frente al coste propio: primero la cercanía y después la facilidad (de 353434, Cmaj7 va a x35453 y no a x32000)
- desplazamiento de la mano, con menos peso que antes porque el recorrido de los dedos ya lo recoge (6767xx → xx7654 deja la mano quieta pero lleva el índice de la sexta cuerda a la primera)
- montar una cejilla
- salto de la nota aguda (criterio de sonido, peso pequeño)

La mano no se deduce de la digitación de la base de datos, porque varía demasiado (`x32000` viene con los dedos 2-1). Una forma con cuerdas al aire que no pasa del traste 3 cuenta como posición abierta. En el resto, la mano va en el traste más bajo pisado.

**Comprobaciones hechas al ajustar los pesos (deben seguir saliendo así):**

| Rueda | Camino |
|---|---|
| C Am F G | x32010 · x02210 · 133211 · 320003 |
| G D Em C | 320003 · xx0232 · 022000 · x32010 |
| Dm7 G7 Cmaj7 | xx0211 · 320001 · x32000 |
| Bm G D A | x24432 · 320003 · xx0232 · x02220 |
| Am7 D7 Gmaj7 Cmaj7 F#m7b5 B7 Em | todo en posición abierta, con B7 x21202 |

## Digitaciones (`lib/fingering.ts`)

Las digitaciones de `data/chords.json` no son fiables: unas 27 000 formas ponen un dedo en dos trastes distintos y unas 18 000 tienen cejillas sobre cuerdas al aire o más bajas. El motor puntúa con los dedos, así que una forma imposible parecía fácil (G7♭9 353464 con el meñique en los trastes 6 y 4).

`toPositionData` valida cada forma. Busca la digitación más natural entre todas las asignaciones posibles y se queda con la de la base de datos si es igual de buena. Si no existe ninguna, marca la forma `unplayable` y las listas la descartan: son unas 21 800 (13 %), con C, D y los acordes abiertos intactos.

Una digitación se puede tocar si cumple estas reglas:

- Cada dedo pisa un solo traste.
- Una cejilla no cruza cuerdas al aire, apagadas o más bajas.
- Solo el índice hace cejilla con otros dedos encima. Los demás dedos solo la hacen plana, como el anular en la forma de La.
- Los dedos no se cruzan. La excepción es el dedo siguiente un traste por detrás en una cuerda más aguda (353434: anular en la A, meñique en la mi aguda).
- Entre dos dedos consecutivos hay como mucho dos trastes.

La de la base de datos solo se mantiene si es tan natural como la mejor encontrada. Por ejemplo, 353434 viene con el meñique en la A y se usa la habitual, con el anular. Para elegir entre digitaciones válidas, cuentan más los dedos usados y las cejillas, y se prefiere un dedo por traste y el meñique del lado agudo respecto al anular. En el coste del motor, una cejilla con un dedo que no es el índice suma (0,5 con el anular, 1,5 con el medio o el meñique), y dos cejillas a la vez suman 1 más.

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
