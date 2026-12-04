import type { Level } from '../types';

/**
 * Nivel I — Fundamentos. Written for the app: notes on the neck, reading
 * (staff, tab, rhythm) and intervals, explained from the guitar.
 */
export const level1: Level = {
    number: 1,
    title: 'Fundamentos',
    summary: 'Las doce notas en el mástil, cómo se lee la música (partitura, tablatura y ritmo) y cómo se mide la distancia entre dos notas.',
    topics: ['Las doce notas', 'Partitura y tablatura', 'Ritmo', 'Intervalos'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '1-notes',
            title: 'Las doce notas',
            summary: 'Con doce sonidos se escribe casi toda la música que escuchas. Aquí los encuentras en el mástil.',
            minutes: 7,
            blocks: [
                {
                    type: 'text',
                    text: 'Si subes traste a traste por una cuerda, a los **doce trastes** vuelves a la nota de la que saliste, solo que más aguda. Eso es todo el material de la música occidental: doce sonidos que se repiten en ciclos. Cada ciclo se llama **octava**.',
                },
                { type: 'heading', text: 'Naturales y alteradas' },
                {
                    type: 'text',
                    text: 'Siete de esas notas tienen nombre propio: son las **naturales**. Las otras cinco caen entre medias y se nombran a partir de una vecina: con **sostenido (#)** si la miras desde abajo, con **bemol (b)** si la miras desde arriba. Do# y Reb son, por tanto, la misma tecla del piano y el mismo traste de la guitarra.',
                },
                {
                    type: 'table',
                    headers: ['Español', 'Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'],
                    rows: [['**Cifrado**', 'C', 'D', 'E', 'F', 'G', 'A', 'B']],
                    caption: 'En la app (y en casi todos los cancioneros) verás el cifrado americano: empieza en La = A.',
                },
                { type: 'heading', text: 'Semitono y tono' },
                {
                    type: 'text',
                    text: 'La distancia de un traste es un **semitono**: el paso más pequeño de nuestro sistema. Dos trastes forman un **tono**. Entre las notas naturales casi siempre hay un tono, con dos excepciones que conviene saberse de memoria: **Mi–Fa** y **Si–Do** están pegadas, a un semitono. Por eso no existen "Mi#" ni "Si#" como notas propias (en teoría sí se escriben, pero suenan como Fa y Do).',
                },
                {
                    type: 'noteRow',
                    notes: ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'],
                    steps: ['T', 'T', 'S', 'T', 'T', 'T', 'S'],
                    highlight: [2, 3, 6, 7],
                    caption: 'Los dos semitonos naturales, marcados.',
                },
                {
                    type: 'listen',
                    items: [
                        { label: 'Semitono (B–C)', pitches: ['B3', 'C4'] },
                        { label: 'Tono (C–D)', pitches: ['C4', 'D4'] },
                        { label: 'Octava (A–A)', pitches: ['A3', 'A4'] },
                    ],
                },
                { type: 'heading', text: 'Las notas en la 6ª y la 5ª cuerda' },
                {
                    type: 'text',
                    text: 'No hace falta memorizar todo el mástil de golpe. Con las notas naturales de las dos cuerdas graves ya puedes colocar cualquier acorde con cejilla, porque su nota más grave es la que le da nombre.',
                },
                {
                    type: 'table',
                    headers: ['Traste', '0', '1', '3', '5', '7', '8', '10', '12'],
                    rows: [
                        ['**6ª cuerda**', 'E', 'F', 'G', 'A', 'B', 'C', 'D', 'E'],
                        ['**5ª cuerda**', 'A', '—', 'C', 'D', 'E', 'F', 'G', 'A'],
                    ],
                    caption: 'En la 5ª cuerda falta B, que está en el traste 2. Los trastes vacíos son las notas alteradas.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Atajo',
                    text: 'Una nota en la 6ª cuerda vuelve a aparecer **dos cuerdas más arriba y dos trastes más allá** (la octava). Si conoces el traste 3 de la 6ª (G), sabes que el traste 5 de la 4ª también es G.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Mismo sonido, otro nombre',
                    text: 'A las notas que suenan igual y se escriben distinto (F#/Gb, C#/Db…) se las llama **enarmónicas**. Cuál se usa depende de la tonalidad: en Re mayor se escribe F#, y en Reb mayor, Gb. Lo verás claro al construir escalas en el Nivel III.',
                },
                {
                    type: 'practice',
                    text: 'Pasea por las notas naturales en el mapa de escalas (Do mayor) y dilas en voz alta mientras las tocas.',
                    href: '/practice?mode=scales',
                    cta: 'Abrir el mapa de escalas',
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '1-notation',
            title: 'Partitura y tablatura',
            summary: 'Dos maneras de escribir lo mismo: una dice qué suena, la otra dónde poner los dedos.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'La mayoría de guitarristas empieza con tablatura, y está bien: es rápida y concreta. Pero la partitura cuenta cosas que la tablatura calla (el ritmo exacto, la función de cada nota) y es el idioma común con cualquier otro músico. Merece la pena saber leer las dos, aunque sea despacio.',
                },
                { type: 'heading', text: 'El pentagrama' },
                {
                    type: 'text',
                    text: 'Son **cinco líneas**, contadas de abajo arriba, con cuatro espacios entre ellas. Cuanto más arriba está una nota, más aguda suena. Para lo que no cabe se dibujan pequeñas **líneas adicionales** por encima o por debajo.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['E4'], label: 'E' }, { pitches: ['G4'], label: 'G' }, { pitches: ['B4'], label: 'B' },
                        { pitches: ['D5'], label: 'D' }, { pitches: ['F5'], label: 'F' },
                        { pitches: ['F4'], label: 'F', bar: true }, { pitches: ['A4'], label: 'A' }, { pitches: ['C5'], label: 'C' }, { pitches: ['E5'], label: 'E' },
                    ],
                    caption: 'En clave de sol: notas en las líneas (E G B D F) y en los espacios (F A C E).',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Para recordarlo',
                    text: 'Los espacios forman la palabra inglesa **FACE**. Para las líneas, cualquier frase que empiece por E-G-B-D-F te vale; inventarte la tuya hace que se quede mejor.',
                },
                { type: 'heading', text: 'La clave' },
                {
                    type: 'text',
                    text: 'El símbolo del principio del pentagrama es la **clave**, y dice qué nota corresponde a cada línea. La guitarra usa la **clave de sol**, que se enrosca alrededor de la segunda línea: ahí está G. Los bajistas leen en **clave de fa**, que coloca F en la cuarta línea y sirve para registros más graves. Existen más claves (las de do, para viola o chelo), pero como guitarrista rara vez las verás.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'La guitarra suena más grave de lo que pone',
                    text: 'La música de guitarra se escribe **una octava por encima** de lo que suena. Si se escribiera a su altura real, las notas graves necesitarían montones de líneas adicionales. Por eso la 6ª cuerda al aire aparece escrita en la tercera línea adicional por debajo.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['E3'], label: '6ª' }, { pitches: ['A3'], label: '5ª' }, { pitches: ['D4'], label: '4ª' },
                        { pitches: ['G4'], label: '3ª' }, { pitches: ['B4'], label: '2ª' }, { pitches: ['E5'], label: '1ª' },
                    ],
                    caption: 'Las seis cuerdas al aire tal como se escriben en una partitura de guitarra.',
                    playable: true,
                },
                { type: 'heading', text: 'La tablatura' },
                {
                    type: 'text',
                    text: 'La tablatura dibuja **seis líneas, una por cuerda**, con la 1ª (la más aguda) arriba. Los números indican el traste; un 0 es la cuerda al aire. Es directa, pero tiene dos límites: no dice cuánto dura cada nota si no lleva ritmo encima, y no dice qué nota es, solo dónde tocarla. Por eso en la app la verás casi siempre junto a la partitura.',
                },
                { type: 'heading', text: 'Compases y barras' },
                {
                    type: 'text',
                    text: 'La música se divide en **compases**, cajas que contienen el mismo número de tiempos y se separan con una **barra vertical**. Hay otras barras que conviene reconocer:',
                },
                {
                    type: 'table',
                    headers: ['Signo', 'Qué indica'],
                    rows: [
                        ['**Doble barra**', 'Cambia algo: empieza otra sección, otra tonalidad u otro compás.'],
                        ['**Barra final**', 'Fin del tema (la segunda línea es más gruesa).'],
                        ['**Barras de repetición**', 'Dos puntos junto a la doble barra: se repite lo que hay entre ellas.'],
                        ['**Casillas 1 y 2**', 'La primera vez se toca la casilla 1; al repetir se salta a la 2.'],
                    ],
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '1-rhythm',
            title: 'Ritmo: pulso, compás y figuras',
            summary: 'Cuánto dura cada nota y cómo contarlo sin perderse.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'El **pulso** es lo que marcas con el pie sin pensar. El **compás** agrupa esos pulsos de forma regular: en el pop y el rock lo habitual es contar de cuatro en cuatro (**4/4**); en un vals, de tres en tres (**3/4**). El número de arriba es cuántos tiempos hay en cada compás; el de abajo, qué figura ocupa un tiempo (4 = la negra).',
                },
                { type: 'heading', text: 'Las figuras' },
                {
                    type: 'text',
                    text: 'Cada figura dura **la mitad que la anterior**. Para cada una existe un **silencio** con la misma duración, que se cuenta igual pero no se toca.',
                },
                {
                    type: 'table',
                    headers: ['Figura', 'Tiempos en 4/4', 'Cuántas caben en un compás'],
                    rows: [
                        ['Redonda', '4', '1'],
                        ['Blanca', '2', '2'],
                        ['Negra', '1', '4'],
                        ['Corchea', '½', '8'],
                        ['Semicorchea', '¼', '16'],
                    ],
                    caption: 'Siguen la fusa y la semifusa, cada vez más cortas, pero en la guitarra moderna casi nunca bajarás de la semicorchea.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'La única regla para leer ritmo',
                    text: 'Cuenta **en voz alta y sin parar**. Tocas al empezar cada figura y sigues contando mientras dura. Los silencios no detienen la cuenta: el tiempo pasa aunque no suene nada.',
                },
                { type: 'heading', text: 'Notas largas' },
                { type: 'rhythm', notes: 'q q q q | h h | w', bpm: 80, caption: 'Negras, blancas y una redonda: 4 golpes, 2 golpes, 1 golpe por compás.' },
                { type: 'rhythm', notes: 'q h q | h q q | q q h | w', bpm: 80 },
                { type: 'heading', text: 'Con silencios' },
                { type: 'rhythm', notes: 'q q rq q | rh h | q rq rq q | w', bpm: 80, caption: 'Donde hay silencio, la mano izquierda apaga las cuerdas.' },
                { type: 'heading', text: 'Corcheas' },
                {
                    type: 'text',
                    text: 'Dos corcheas llenan un tiempo. Se cuentan **"1 y 2 y 3 y 4 y"**. Con púa, el número va hacia abajo y la "y" hacia arriba: si mantienes la mano moviéndose así todo el rato, aunque no toques en todas, el ritmo sale solo.',
                },
                { type: 'rhythm', notes: 'e e e e e e e e | q q e e q | e e e e h', bpm: 72 },
                { type: 'rhythm', notes: 'q e e re e q | re e re e re e re e', bpm: 72, caption: 'Tocar solo en las "y" es el *contratiempo*: el rasgueo típico del ska y del reggae.' },
                { type: 'heading', text: 'En 3/4' },
                { type: 'rhythm', notes: 'h q | q q q | e e e e q | h.', time: '3/4', bpm: 96, caption: 'Termina con una blanca con puntillo (tres tiempos). El puntillo se explica en el Nivel II.' },
                {
                    type: 'practice',
                    text: 'El panel de ritmo genera ejercicios como estos y te dice si vas a tiempo.',
                    href: '/practice?mode=rhythm',
                    cta: 'Abrir el panel de ritmo',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '1-intervals',
            title: 'Intervalos',
            summary: 'Cómo se le pone nombre a la distancia entre dos notas.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Un **intervalo** es la distancia entre dos notas. Todo lo que viene después (escalas, acordes, armonía) se describe con intervalos, así que este es probablemente el tema más rentable del curso.',
                },
                { type: 'heading', text: 'Dos datos: número y tipo' },
                {
                    type: 'text',
                    text: 'El nombre de un intervalo tiene dos partes. El **número** sale de contar los nombres de nota desde la primera hasta la segunda, incluidas las dos: de C a E pasas por C, D, E, así que es una **tercera**. El **tipo** (mayor, menor, justo…) depende de cuántos semitonos hay exactamente, porque no todas las terceras miden lo mismo: C–E tiene 4 semitonos y D–F, solo 3.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4'], label: 'C–E · 4 st' },
                        { pitches: ['D4', 'F4'], label: 'D–F · 3 st', bar: true },
                    ],
                    caption: 'Las dos son terceras (tres nombres de nota), pero una es mayor y la otra menor.',
                    playable: true,
                },
                { type: 'heading', text: 'La tabla de semitonos' },
                {
                    type: 'text',
                    text: 'En la guitarra contar semitonos es contar trastes, así que esta tabla se puede comprobar en una sola cuerda:',
                },
                {
                    type: 'table',
                    headers: ['Semitonos', 'Intervalo', 'Desde C'],
                    rows: [
                        ['0', 'Unísono', 'C'],
                        ['1', '2ª menor', 'Db'],
                        ['2', '2ª mayor', 'D'],
                        ['3', '3ª menor', 'Eb'],
                        ['4', '3ª mayor', 'E'],
                        ['5', '4ª justa', 'F'],
                        ['6', '4ª aumentada / 5ª disminuida', 'F# / Gb'],
                        ['7', '5ª justa', 'G'],
                        ['8', '5ª aumentada / 6ª menor', 'G# / Ab'],
                        ['9', '6ª mayor', 'A'],
                        ['10', '7ª menor', 'Bb'],
                        ['11', '7ª mayor', 'B'],
                        ['12', '8ª justa', 'C'],
                    ],
                    caption: 'En el curso los abreviamos: 2m, 2, 3m, 3, 4, 4aum, 5dism, 5, 5aum, 6m, 6, 7m, 7, 8.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Justos y mayores',
                    text: 'Las **4ª, 5ª y 8ª** se llaman **justas** y nunca son mayores ni menores. Las **2ª, 3ª, 6ª y 7ª** sí pueden ser mayores o menores. Si a cualquiera le sumas un semitono pasa a ser **aumentado**; si a un justo o a un menor le quitas uno, **disminuido**.',
                },
                { type: 'heading', text: 'Un atajo: la escala mayor' },
                {
                    type: 'text',
                    text: 'Contar semitonos funciona, pero es lento. Hay una forma más rápida: piensa en la **escala mayor de la nota de abajo**. Cada nota de esa escala está a un intervalo mayor o justo de su tónica. Así que si la nota de arriba pertenece a la escala, ya sabes el tipo; si no, estará un semitono por encima o por debajo y solo tienes que ajustar.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G3', 'A3'], label: '2' }, { pitches: ['G3', 'B3'], label: '3' },
                        { pitches: ['G3', 'C4'], label: '4' }, { pitches: ['G3', 'D4'], label: '5' },
                        { pitches: ['G3', 'E4'], label: '6' }, { pitches: ['G3', 'F#4'], label: '7' },
                        { pitches: ['G3', 'G4'], label: '8' },
                    ],
                    caption: 'Desde G, cada nota de su escala mayor. G–F# es una 7ª mayor; por tanto G–F, un semitono menos, es una 7ª menor.',
                    playable: true,
                },
                {
                    type: 'text',
                    text: 'Esta escala aún no la has estudiado a fondo (llega en el Nivel III), pero el atajo se vuelve automático en cuanto te sabes unas cuantas tonalidades. Hasta entonces, la tabla de semitonos es tu red de seguridad.',
                },
                { type: 'heading', text: 'Primero el número, siempre' },
                {
                    type: 'text',
                    text: 'C–F# y C–Gb miden lo mismo (6 semitonos) y suenan igual, pero no son el mismo intervalo. De C a F hay cuatro nombres de nota, así que C–F# es una **4ª aumentada**; de C a G hay cinco, así que C–Gb es una **5ª disminuida**. Qué escritura usar lo decide el contexto: en un acorde disminuido de C la nota se llama Gb, porque es su quinta.',
                },
                {
                    type: 'listen',
                    items: [
                        { label: '4ª aumentada (C–F#)', pitches: ['C4', 'F#4'] },
                        { label: '5ª disminuida (C–Gb)', pitches: ['C4', 'Gb4'] },
                    ],
                    caption: 'El oído no distingue la diferencia: es una cuestión de escritura.',
                },
                { type: 'heading', text: 'Invertir un intervalo' },
                {
                    type: 'text',
                    text: 'Si subes la nota de abajo una octava, el intervalo se **invierte**. Los números suman siempre **9** (una 3ª se convierte en 6ª, una 2ª en 7ª) y el tipo cambia de mayor a menor y viceversa; los justos siguen siendo justos. Es útil en la guitarra: si C–E es una 3ª mayor, E–C (con C arriba) es una 6ª menor.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4'], label: '3' },
                        { pitches: ['E4', 'C5'], label: '6m' },
                        { pitches: ['D4', 'G4'], label: '4', bar: true },
                        { pitches: ['G4', 'D5'], label: '5' },
                    ],
                    playable: true,
                },
                { type: 'heading', text: 'Más allá de la octava' },
                {
                    type: 'text',
                    text: 'Los intervalos de más de una octava (9ª, 11ª, 13ª) se llaman **compuestos** y se clasifican quitando la octava: una 9ª es una 2ª más arriba. Los volverás a encontrar como **tensiones** de los acordes en el Nivel III.',
                },
            ],
        },

        // ── 5 ────────────────────────────────────────────────────────────────
        {
            id: '1-intervals-practice',
            title: 'Cómo suena cada intervalo',
            summary: 'Asociar cada intervalo a un sonido, a una canción y a una forma en el mástil.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Saber nombrar un intervalo sirve de poco si no lo reconoces al oírlo. Para eso ayudan tres cosas: escucharlo a menudo, asociarlo a una melodía que ya tengas en la cabeza y saber dónde cae en el mástil.',
                },
                { type: 'heading', text: 'Melódico y armónico' },
                {
                    type: 'text',
                    text: 'Un intervalo es **melódico** si sus notas suenan una detrás de otra (como en un solo) y **armónico** si suenan a la vez (como en un acorde). Al oírlos a la vez notarás que algunos se funden y descansan (**consonantes**: 3ª, 5ª, 6ª, 8ª) y otros rozan y piden moverse (**disonantes**: 2ª, 7ª, 4ª aumentada). Ninguno es mejor: la música vive de alternar tensión y reposo.',
                },
                {
                    type: 'listen',
                    both: true,
                    caption: 'Cada intervalo desde A, primero nota a nota y luego a la vez.',
                    items: [
                        { label: '2ª menor', pitches: ['A3', 'Bb3'] },
                        { label: '2ª mayor', pitches: ['A3', 'B3'] },
                        { label: '3ª menor', pitches: ['A3', 'C4'] },
                        { label: '3ª mayor', pitches: ['A3', 'C#4'] },
                        { label: '4ª justa', pitches: ['A3', 'D4'] },
                        { label: '4ª aumentada', pitches: ['A3', 'D#4'] },
                        { label: '5ª justa', pitches: ['A3', 'E4'] },
                        { label: '6ª menor', pitches: ['A3', 'F4'] },
                        { label: '6ª mayor', pitches: ['A3', 'F#4'] },
                        { label: '7ª menor', pitches: ['A3', 'G4'] },
                        { label: '7ª mayor', pitches: ['A3', 'G#4'] },
                        { label: '8ª justa', pitches: ['A3', 'A4'] },
                    ],
                },
                { type: 'heading', text: 'Canciones de referencia' },
                {
                    type: 'text',
                    text: 'El truco clásico es pensar en el **comienzo de una melodía** conocida. Si alguna no te dice nada, cámbiala por otra tuya: lo que importa es que la oigas por dentro al instante.',
                },
                {
                    type: 'table',
                    headers: ['Intervalo', 'Suena como…'],
                    rows: [
                        ['2ª menor', 'el tema de *Tiburón*'],
                        ['2ª mayor', '*Cumpleaños feliz* (de la 2ª a la 3ª nota)'],
                        ['3ª menor', 'el riff de *Smoke on the Water* (sus dos primeras notas)'],
                        ['3ª mayor', '*When the Saints Go Marching In*'],
                        ['4ª justa', 'la *Marcha nupcial* de Wagner'],
                        ['4ª aumentada', 'la intro de *Purple Haze*, o *Los Simpson*'],
                        ['5ª justa', 'el tema principal de *Star Wars*'],
                        ['6ª mayor', '*My Bonnie Lies Over the Ocean*'],
                        ['7ª menor', 'la fanfarria de *Star Trek* (la serie original)'],
                        ['8ª justa', '*Somewhere Over the Rainbow*'],
                    ],
                },
                { type: 'heading', text: 'Las formas en el mástil' },
                {
                    type: 'text',
                    text: 'En la guitarra cada intervalo tiene una **forma** que se repite en cualquier traste. Desde una nota en la 6ª, 5ª o 4ª cuerda:',
                },
                {
                    type: 'table',
                    headers: ['Intervalo', 'Dónde está la nota de arriba'],
                    rows: [
                        ['4ª justa', 'cuerda siguiente, mismo traste'],
                        ['5ª justa', 'cuerda siguiente, dos trastes más allá (el *power chord*)'],
                        ['3ª mayor', 'cuerda siguiente, un traste más atrás'],
                        ['3ª menor', 'cuerda siguiente, dos trastes más atrás'],
                        ['8ª justa', 'dos cuerdas más arriba, dos trastes más allá'],
                    ],
                    caption: 'Ojo: al cruzar de la 3ª a la 2ª cuerda (afinadas a una 3ª mayor, no a una 4ª) todas las formas se desplazan un traste hacia delante.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'El power chord',
                    text: 'El acorde de quinta del rock es solo **tónica + 5ª** (a menudo con la octava encima). Como no lleva tercera, no es ni mayor ni menor: por eso suena bien con distorsión, que ensucia mucho los intervalos más disonantes, y encaja en casi cualquier tonalidad.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Afinar con unísonos',
                    text: 'Dos notas iguales a la misma altura forman un **unísono**. El traste 5 de cada cuerda suena igual que la siguiente al aire (salvo de la 3ª a la 2ª, donde es el traste 4): así se afina de oído sin afinador.',
                },
                {
                    type: 'practice',
                    text: 'El entrenador de oído te pone intervalos al azar, del nivel más fácil (3ª, 5ª, 8ª) a todos.',
                    href: '/practice?mode=earTraining',
                    cta: 'Entrenar el oído',
                },
            ],
        },
    ],
};
