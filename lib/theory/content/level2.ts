import type { Level } from '../types';

/**
 * Nivel II — Acordes. Written for the app: triads, inversions, seventh chords,
 * two-voice melodies, pentatonics over chords, rhythm and the blues. Chord
 * diagrams use standard voicings (root on the 6th, 5th and 4th strings).
 */
export const level2: Level = {
    number: 2,
    title: 'Acordes',
    summary: 'De dónde salen los acordes que tocas, cómo moverlos por el mástil, cómo doblar una melodía y cómo sacarle más partido a la pentatónica. Con ritmo y blues para tocarlo todo.',
    topics: ['Tríadas', 'Inversiones', 'Acordes con séptima', 'Dos voces', 'Pentatónicas', 'Ritmo', 'Blues'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '2-triads',
            title: 'Tríadas',
            summary: 'Apilar dos terceras: así nacen los cuatro acordes básicos.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Casi todos los acordes que tocas se construyen igual: **una nota, otra una tercera por encima y otra una tercera más arriba**. Ese montón de tres notas se llama **tríada**, y sus notas reciben el nombre de su distancia a la de abajo: **tónica (T)**, **tercera (3)** y **quinta (5)**.',
                },
                { type: 'heading', text: 'Dos terceras, cuatro combinaciones' },
                {
                    type: 'text',
                    text: 'Cada una de las dos terceras puede ser mayor (4 semitonos) o menor (3). Con dos piezas y dos opciones salen exactamente cuatro tríadas:',
                },
                {
                    type: 'table',
                    headers: ['Abajo', 'Arriba', 'Resultado', 'Símbolo', 'Desde T'],
                    rows: [
                        ['3ª mayor', '3ª menor', '**Mayor**', 'A', 'T – 3 – 5'],
                        ['3ª menor', '3ª mayor', '**Menor**', 'Am', 'T – 3m – 5'],
                        ['3ª menor', '3ª menor', '**Disminuida**', 'A°', 'T – 3m – 5dism'],
                        ['3ª mayor', '3ª mayor', '**Aumentada**', 'A+', 'T – 3 – 5aum'],
                    ],
                    caption: 'Mayor y menor llevan las mismas dos terceras en distinto orden, por eso las dos tienen una 5ª justa (4 + 3 = 7 semitonos).',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['A3', 'C#4', 'E4'], label: 'A' },
                        { pitches: ['A3', 'C4', 'E4'], label: 'Am', bar: true },
                        { pitches: ['A3', 'C4', 'Eb4'], label: 'A°', bar: true },
                        { pitches: ['A3', 'C#4', 'E#4'], label: 'A+', bar: true },
                    ],
                    caption: 'Las cuatro sobre La. La aumentada se escribe con E# (no F) porque sigue siendo una quinta.',
                    playable: true,
                },
                {
                    type: 'listen',
                    caption: 'Mayor: abierta y estable. Menor: más oscura. Disminuida: tensa, con ganas de moverse. Aumentada: suspendida, como una pregunta sin respuesta.',
                    items: [
                        { label: 'Mayor', pitches: ['A3', 'C#4', 'E4'], harmonic: true },
                        { label: 'Menor', pitches: ['A3', 'C4', 'E4'], harmonic: true },
                        { label: 'Disminuida', pitches: ['A3', 'C4', 'Eb4'], harmonic: true },
                        { label: 'Aumentada', pitches: ['A3', 'C#4', 'F4'], harmonic: true },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'La tercera manda',
                    text: 'Entre mayor y menor solo cambia **una nota**: la tercera, un semitono arriba o abajo. Si conoces una forma de acorde mayor, bajando un traste su tercera tienes la menor.',
                },
                { type: 'heading', text: 'Tres notas, seis cuerdas' },
                {
                    type: 'text',
                    text: 'Un acorde abierto o con cejilla suele sonar con cinco o seis cuerdas, pero sigue siendo una tríada: **repite** sus tres notas en distintas octavas. El Mi mayor abierto, de grave a agudo, es E – B – E – G# – B – E: tres Mi, dos Si y un solo Sol#, la tercera.',
                },
                {
                    type: 'chords',
                    caption: 'Mi mayor y Mi menor abiertos: solo cambia la 3ª, en la 3ª cuerda.',
                    items: [
                        { name: 'E', root: 'E', chord: 'maj', frets: [0, 2, 2, 1, 0, 0] },
                        { name: 'Em', root: 'E', chord: 'm', frets: [0, 2, 2, 0, 0, 0] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Sin tercera',
                    text: 'Quita la tercera y queda el **power chord** (T + 5). Cámbiala por la **4ª** y tienes un acorde **sus4** (Asus4 = A D E); por la **2ª**, un **sus2** (A B E). Los acordes suspendidos no son ni mayores ni menores y suelen resolver en el acorde normal: escucha Asus4 → A.',
                },
                {
                    type: 'listen',
                    items: [
                        { label: 'Asus4 → A', pitches: ['A3', 'D4', 'E4'], harmonic: true },
                        { label: 'A', pitches: ['A3', 'C#4', 'E4'], harmonic: true },
                        { label: 'Asus2', pitches: ['A3', 'B3', 'E4'], harmonic: true },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '2-sevenths',
            title: 'Acordes con séptima',
            summary: 'Una tercera más encima de la tríada: los cinco acordes de cuatro notas que más vas a usar.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Si sobre una tríada apilas **otra tercera**, llegas a la **séptima** de la tónica y el acorde pasa a tener cuatro notas (por eso también se llaman **tétradas**). Es el sonido del jazz, el soul, la bossa y buena parte del pop: la séptima añade color sin ocultar si el acorde es mayor o menor.',
                },
                {
                    type: 'text',
                    text: 'Hay dos séptimas en juego: la **mayor**, a un semitono de la octava, y la **menor**, a un tono. En la guitarra es fácil verlas: desde la tónica en la 6ª o la 5ª cuerda, la octava está dos cuerdas más arriba y dos trastes más allá; la 7ª mayor, un traste antes, y la 7ª menor, dos trastes antes.',
                },
                { type: 'heading', text: 'Los cinco que importan' },
                {
                    type: 'table',
                    headers: ['Acorde', 'Símbolo', 'Se construye con', 'Desde T', 'En G'],
                    rows: [
                        ['**Mayor séptima**', 'Maj7', 'tríada mayor + 7ª mayor', 'T 3 5 7', 'G B D F#'],
                        ['**Dominante**', '7', 'tríada mayor + 7ª menor', 'T 3 5 7m', 'G B D F'],
                        ['**Menor séptima**', 'm7', 'tríada menor + 7ª menor', 'T 3m 5 7m', 'G Bb D F'],
                        ['**Semidisminuido**', 'm7(b5)', 'tríada disminuida + 7ª menor', 'T 3m 5dism 7m', 'G Bb Db F'],
                        ['**Disminuido**', '°7', 'tríada disminuida + 7ª disminuida', 'T 3m 5dism 7dism', 'G Bb Db Fb'],
                    ],
                    caption: 'La 7ª disminuida suena como una 6ª mayor, pero se escribe como séptima: por eso en G°7 aparece Fb y no E.',
                },
                {
                    type: 'listen',
                    caption: 'Maj7: suave, luminoso. 7: tenso, pide ir a otro sitio. m7: menor pero relajado. m7(b5): oscuro e inestable. °7: tensión máxima, de película de suspense.',
                    items: [
                        { label: 'GMaj7', pitches: ['G3', 'B3', 'D4', 'F#4'], harmonic: true },
                        { label: 'G7', pitches: ['G3', 'B3', 'D4', 'F4'], harmonic: true },
                        { label: 'Gm7', pitches: ['G3', 'Bb3', 'D4', 'F4'], harmonic: true },
                        { label: 'Gm7(b5)', pitches: ['G3', 'Bb3', 'Db4', 'F4'], harmonic: true },
                        { label: 'G°7', pitches: ['G3', 'Bb3', 'Db4', 'E4'], harmonic: true },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Y alguno más',
                    text: 'Existen otras combinaciones, menos habituales: el **menor con 7ª mayor** (mMaj7, el acorde de las películas de espías) o el **aumentado con 7ª mayor** (Maj7(#5)). Aparecen en el Nivel V, al armonizar las escalas menores.',
                },

                { type: 'heading', text: 'En el mástil' },
                {
                    type: 'text',
                    text: 'Aquí van en Do, con la tónica en la **6ª**, la **5ª** y la **4ª** cuerda. Cada punto lleva su función (T, 3, 5, 7): fíjate en que entre un tipo y otro solo se mueve una o dos notas un traste.',
                },
                {
                    type: 'chords',
                    caption: '**CMaj7** con tónica en 6ª, 5ª y 4ª cuerda.',
                    items: [
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [8, null, 9, 9, 8, null], rootString: 6, near: 8 },
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [null, 3, 5, 4, 5, null], rootString: 5, near: 3 },
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [null, null, 10, 12, 12, 12], rootString: 4, near: 10 },
                    ],
                },
                {
                    type: 'chords',
                    caption: '**Cm7**: baja la 3ª medio tono respecto a la dominante.',
                    items: [
                        { name: 'Cm7', root: 'C', chord: 'm7', frets: [8, null, 8, 8, 8, null], rootString: 6, near: 8 },
                        { name: 'Cm7', root: 'C', chord: 'm7', frets: [null, 3, 5, 3, 4, null], rootString: 5, near: 3 },
                        { name: 'Cm7', root: 'C', chord: 'm7', frets: [null, null, 10, 12, 11, 11], rootString: 4, near: 10 },
                    ],
                },
                {
                    type: 'chords',
                    caption: '**C7**: como el Maj7, pero con la 7ª un semitono más abajo.',
                    items: [
                        { name: 'C7', root: 'C', chord: '7', frets: [8, null, 8, 9, 8, null], rootString: 6, near: 8 },
                        { name: 'C7', root: 'C', chord: '7', frets: [null, 3, 5, 3, 5, null], rootString: 5, near: 3 },
                        { name: 'C7', root: 'C', chord: '7', frets: [null, null, 10, 12, 11, 12], rootString: 4, near: 10 },
                    ],
                },
                {
                    type: 'chords',
                    caption: '**Cm7(b5)**: como el m7, con la 5ª bajada medio tono.',
                    items: [
                        { name: 'Cm7(b5)', root: 'C', chord: 'm7b5', frets: [8, null, 8, 8, 7, null] },
                        { name: 'Cm7(b5)', root: 'C', chord: 'm7b5', frets: [null, 3, 4, 3, 4, null] },
                        { name: 'Cm7(b5)', root: 'C', chord: 'm7b5', frets: [null, null, 10, 11, 11, 11] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Un juego para memorizarlas',
                    text: 'Coge la forma de CMaj7 con tónica en la 5ª cuerda y conviértela en C7, Cm7 y Cm7(b5) moviendo solo lo necesario. Después haz lo mismo desde la 6ª cuerda. Cuando lo hagas sin mirar, sabrás qué dedo es la 3ª y cuál la 7ª en cada forma, y eso vale más que memorizar cien diagramas.',
                },
                {
                    type: 'practice',
                    text: 'En el entrenador de oído, el modo de acordes empieza con mayor y menor y va añadiendo las séptimas.',
                    href: '/practice?mode=earTraining',
                    cta: 'Entrenar el oído',
                },
            ],
        },


        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '2-inversions',
            title: 'Inversiones y tríadas por cuerdas',
            summary: 'El mismo acorde con otra nota en el bajo, en tres grupos de cuerdas.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Un acorde está en **estado fundamental** cuando la nota más grave es la tónica. Si el bajo es la **3ª**, está en **primera inversión**; si es la **5ª**, en **segunda inversión** (y con tétradas, si es la 7ª, en **tercera**). Las notas son las mismas: cambia el orden y, con él, el color y la forma de enlazar con otros acordes.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4', 'G4'], label: 'Fundamental' },
                        { pitches: ['E4', 'G4', 'C5'], label: '1ª inversión' },
                        { pitches: ['G4', 'C5', 'E5'], label: '2ª inversión' },
                    ],
                    caption: 'Do mayor y sus inversiones. Se cifran con barra: C, C/E, C/G.',
                    playable: true,
                },
                {
                    type: 'text',
                    text: 'En la guitarra, las tríadas en **tres cuerdas contiguas** son una de las herramientas más útiles: suenan limpias, se mueven rápido y permiten tocar el mismo acorde en todo el mástil. Apréndelas en tres grupos de cuerdas:',
                },
                {
                    type: 'chords',
                    caption: '**Cuerdas 1-2-3**: C, C/E y C/G.',
                    items: [
                        { name: 'C', root: 'C', chord: 'maj', frets: [null, null, null, 5, 5, 3] },
                        { name: 'C/E', root: 'C', chord: 'maj', frets: [null, null, null, 9, 8, 8] },
                        { name: 'C/G', root: 'C', chord: 'maj', frets: [null, null, null, 12, 13, 12] },
                    ],
                },
                {
                    type: 'chords',
                    caption: '**Cuerdas 2-3-4**.',
                    items: [
                        { name: 'C/E', root: 'C', chord: 'maj', frets: [null, null, 2, 0, 1, null] },
                        { name: 'C/G', root: 'C', chord: 'maj', frets: [null, null, 5, 5, 5, null] },
                        { name: 'C', root: 'C', chord: 'maj', frets: [null, null, 10, 9, 8, null] },
                    ],
                },
                {
                    type: 'chords',
                    caption: '**Cuerdas 3-4-5**.',
                    items: [
                        { name: 'C', root: 'C', chord: 'maj', frets: [null, 3, 2, 0, null, null] },
                        { name: 'C/E', root: 'C', chord: 'maj', frets: [null, 7, 5, 5, null, null] },
                        { name: 'C/G', root: 'C', chord: 'maj', frets: [null, 10, 10, 9, null, null] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Cómo practicarlas',
                    text: 'Sube y baja por el mástil tocando las tres inversiones de un grupo de cuerdas, diciendo qué nota está en el bajo. Después haz lo mismo con **Do menor**: baja la 3ª (Mi → Mib) un traste en cada forma.',
                },
                { type: 'heading', text: 'Inversiones para enlazar acordes' },
                {
                    type: 'text',
                    text: 'Elegir la inversión adecuada permite pasar de un acorde a otro **moviendo lo mínimo**: las notas comunes se quedan y las demás se mueven por grado conjunto. Es lo que hace que una progresión suene "conectada".',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4', 'G4'], label: 'C' },
                        { pitches: ['C4', 'F4', 'A4'], label: 'F/C' },
                        { pitches: ['B3', 'D4', 'G4'], label: 'G/B' },
                        { pitches: ['C4', 'E4', 'G4'], label: 'C' },
                    ],
                    caption: 'I – IV – V – I con inversiones: el Do se mantiene, las otras voces se mueven un tono o medio.',
                    playable: true,
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '2-harmonized',
            title: 'Melodías a dos voces',
            summary: 'Doblar una melodía en terceras, sextas o cuartas sin salirte de la tonalidad.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'Las guitarras gemelas de Thin Lizzy o Iron Maiden, las dobles cuerdas del soul y del country… todo es lo mismo: una melodía acompañada por **otra voz a distancia fija**. El truco está en que la segunda voz no se mueve siempre el mismo número de semitonos, sino el mismo número de **notas de la escala**. Así nunca se sale de la tonalidad.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Por qué cambia el tipo de intervalo',
                    text: 'La escala mayor no es simétrica: tiene tonos y semitonos repartidos de forma irregular. Al subir "una tercera dentro de la escala" desde cada nota, unas veces abarcas un semitono y otras no, así que unas terceras salen **mayores** y otras **menores**. Lo mismo pasa con las sextas, las cuartas y las quintas.',
                },

                { type: 'heading', text: 'Terceras' },
                {
                    type: 'text',
                    text: 'Es la armonización más dulce y la más usada. En cualquier tonalidad mayor, las terceras son **mayores sobre los grados 1, 4 y 5** y **menores sobre el 2, 3, 6 y 7**.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G3', 'B3'], label: '3' }, { pitches: ['A3', 'C4'], label: '3m' }, { pitches: ['B3', 'D4'], label: '3m' },
                        { pitches: ['C4', 'E4'], label: '3' }, { pitches: ['D4', 'F#4'], label: '3' }, { pitches: ['E4', 'G4'], label: '3m' },
                        { pitches: ['F#4', 'A4'], label: '3m' }, { pitches: ['G4', 'B4'], label: '3' },
                    ],
                    caption: 'Sol mayor en terceras.',
                    playable: true,
                },

                { type: 'heading', text: 'Sextas' },
                {
                    type: 'text',
                    text: 'Una sexta es una tercera invertida (recuerda: los números suman 9 y mayor pasa a menor). Suena más abierta y, en la guitarra, cae muy cómoda **saltándose una cuerda** (3ª y 1ª, o 4ª y 2ª): es el sonido de las dobles cuerdas del soul y del R&B.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'A4'], label: '6' }, { pitches: ['D4', 'B4'], label: '6' }, { pitches: ['E4', 'C5'], label: '6m' },
                        { pitches: ['F4', 'D5'], label: '6' }, { pitches: ['G4', 'E5'], label: '6' }, { pitches: ['A4', 'F5'], label: '6m' },
                        { pitches: ['B4', 'G5'], label: '6m' }, { pitches: ['C5', 'A5'], label: '6' },
                    ],
                    caption: 'Do mayor en sextas.',
                    playable: true,
                },

                { type: 'heading', text: 'Cuartas y quintas' },
                {
                    type: 'text',
                    text: 'Suenan huecas y modernas, muy de rock instrumental y fusión. Casi todas son justas, pero en cada tonalidad aparece **una que no lo es**: el **tritono** entre el 4º y el 7º grado (en Do, F–B como 4ª aumentada y B–F como 5ª disminuida). Al tocar en cuartas o quintas, esa nota "rara" es la que más se oye.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'F4'], label: '4' }, { pitches: ['D4', 'G4'], label: '4' }, { pitches: ['E4', 'A4'], label: '4' },
                        { pitches: ['F4', 'B4'], label: '4aum' }, { pitches: ['G4', 'C5'], label: '4' }, { pitches: ['A4', 'D5'], label: '4' },
                        { pitches: ['B4', 'E5'], label: '4' }, { pitches: ['C5', 'F5'], label: '4' },
                    ],
                    caption: 'Do mayor en cuartas: todas justas menos la del 4º grado.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Cómo practicarlo',
                    text: 'Elige un par de cuerdas y sube la escala con las dos voces, nota a nota. Verás que la forma de la mano cambia según el intervalo sea mayor, menor o justo; cuando la tengas, pasa a otro par de cuerdas. Luego coge una melodía sencilla que sepas (cualquier estribillo) y dóblala en terceras: es la forma más rápida de oír para qué sirve todo esto.',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '2-pentatonic-chords',
            title: 'Una pentatónica, muchos acordes',
            summary: 'Mover la caja que ya conoces para que suene a cosas nuevas sobre cada acorde.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'La primera escala que aprende casi todo guitarrista es la **pentatónica menor**, y casi siempre se usa igual: Am pentatónica sobre un acorde de La. Pero esas cinco notas no tienen por qué ir con el acorde de su mismo nombre. Si colocas la caja en otro traste, las mismas formas pasan a significar otra cosa respecto al acorde que suena.',
                },
                { type: 'heading', text: 'El primer desplazamiento: menor y mayor' },
                {
                    type: 'text',
                    text: 'La pentatónica menor de A (A C D E G) tiene exactamente las mismas notas que la pentatónica **mayor** de C. Son relativas: misma caja, distinto centro. Por eso, sobre un acorde mayor, basta con tocar la pentatónica menor **tres trastes por debajo** de su tónica para obtener su pentatónica mayor.',
                },
                {
                    type: 'fretboard',
                    caption: 'La misma caja: pentatónica menor de A y pentatónica mayor de C (cambia qué nota es la tónica).',
                    items: [
                        { title: 'A menor', root: 'A', scale: 'pentatonicMinor', from: 5 },
                        { title: 'C mayor', root: 'C', scale: 'pentatonicMajor', from: 5 },
                    ],
                },
                { type: 'heading', text: 'Cómo saber qué aporta cada caja' },
                {
                    type: 'text',
                    text: 'El método siempre es el mismo: escribe las cinco notas de la pentatónica y mira qué intervalo forma cada una con la **tónica del acorde**. Las que son T, 3, 5 o 7 suenan "dentro"; las demás son **tensiones** (9, 11, 13), notas que añaden color sin chocar. Por ejemplo, Em pentatónica (E G A B D) sobre un CMaj7 da **3, 5, 13, 7 y 9**: ninguna nota choca y todas suenan sofisticadas.',
                },
                {
                    type: 'text',
                    text: 'Aplicándolo a la progresión **Dm7 – G7 – CMaj7** salen estas opciones:',
                },
                {
                    type: 'table',
                    headers: ['Acorde', 'Pentatónica menor', 'Intervalos sobre el acorde', 'Cómo suena'],
                    rows: [
                        ['**Dm7**', 'Dm', 'T – 3m – 11 – 5 – 7m', 'Directa, la de siempre'],
                        ['', 'Am', '5 – 7m – T – 9 – 11', 'Más abierta'],
                        ['', 'Em', '9 – 11 – 5 – 13 – T', 'Moderna, sin la 3ª'],
                        ['**G7**', 'Em', '13 – T – 9 – 3 – 5', 'Alegre (es la pentatónica mayor de G)'],
                        ['', 'Am', '9 – 11 – 5 – 13 – T', 'Suspendida'],
                        ['', 'Dm', '5 – 7m – T – 9 – 11', 'Suena a 7sus4'],
                        ['', 'Gm', 'T – 3m – 11 – 5 – 7m', 'Blues: 3m contra la 3 del acorde'],
                        ['**CMaj7**', 'Am', '13 – T – 9 – 3 – 5', 'Dulce (pentatónica mayor de C)'],
                        ['', 'Em', '3 – 5 – 13 – 7 – 9', 'Muy "jazz", subraya la 7'],
                        ['', 'Bm', '7 – 9 – 3 – #11 – 13', 'La #11: sonido lidio, etéreo'],
                    ],
                    caption: 'Fíjate en Am: funciona sobre los tres acordes. Una sola caja te lleva por toda la progresión.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'La nota que roza',
                    text: 'Sobre un acorde mayor o dominante, la **11** (4ª justa) está a un semitono de la 3ª y roza con ella: de paso suena bien, pero si te paras ahí el acorde se oye suspendido. Por eso Am y Dm sobre G7 suenan "sus". Y la pentatónica menor de la propia tónica (Cm sobre CMaj7) choca de lleno, con su 3m y su 7m contra la 3 y la 7 del acorde. Solo el blues convierte ese choque en estilo (Gm sobre G7).',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Pruébalo así',
                    text: 'Pon un acorde fijo (por ejemplo, CMaj7) y toca la caja de Am en el traste 5 durante un minuto. Luego muévela a Em (traste 12) y después a Bm (traste 7). El dibujo de los dedos no cambia; el sonido sí, y mucho.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa sobre una base en Do mayor y alterna entre las cajas de la tabla.',
                    href: '/practice?mode=improvisation&trackId=new&key=C&tonality=major',
                    cta: 'Abrir improvisación',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '2-rhythm',
            title: 'Ritmo: semicorcheas, puntillo, síncopa y tresillos',
            summary: 'Las figuras y recursos rítmicos que más se usan en la guitarra moderna.',
            minutes: 12,
            blocks: [
                { type: 'heading', text: 'Semicorcheas' },
                {
                    type: 'text',
                    text: 'Cuatro semicorcheas ocupan un tiempo. Se cuentan **"1 e y a, 2 e y a…"**. Es la subdivisión del funk, del rock rápido y de muchos rasgueos.',
                },
                { type: 'rhythm', notes: 's s s s s s s s q q | e s s s s e q q', bpm: 66 },
                { type: 'rhythm', notes: 'e s s s s e e s s q', bpm: 66, caption: 'Combinaciones de corchea y semicorcheas: las más habituales en rasgueos.' },
                { type: 'heading', text: 'El puntillo' },
                {
                    type: 'text',
                    text: 'Un **puntillo** a la derecha de una figura le suma **la mitad de su valor**: blanca con puntillo = 3 tiempos; negra con puntillo = 1 y medio; corchea con puntillo = ¾ de tiempo (suele ir seguida de una semicorchea).',
                },
                { type: 'rhythm', notes: 'h. q | q. e q q | e. s e. s q q', bpm: 72 },
                { type: 'heading', text: 'La ligadura' },
                {
                    type: 'text',
                    text: 'La **ligadura** une dos figuras de la **misma nota**: se toca la primera y se sostiene la duración de las dos. Sirve para duraciones que cruzan el tiempo fuerte o la barra de compás.',
                },
                { type: 'rhythm', notes: 'q q q q_ | q q h', bpm: 72, caption: 'La última negra del primer compás se liga a la primera del segundo: no se vuelve a tocar.' },
                { type: 'heading', text: 'La síncopa' },
                {
                    type: 'text',
                    text: 'Hay **síncopa** cuando una nota empieza en una parte débil (una "y") y se prolonga sobre la parte fuerte siguiente. Desplaza el acento y da "empuje": está en casi todo el pop, el rock y el funk.',
                },
                { type: 'rhythm', notes: 'e q e q q | e q e_ e q e', bpm: 80, caption: 'Corchea – negra – corchea: la negra empieza en la "y" y se come el tiempo 2.' },
                { type: 'heading', text: 'Tresillos' },
                {
                    type: 'text',
                    text: 'Un **tresillo** mete **tres figuras en el espacio de dos**. El de corcheas divide el tiempo en tres partes iguales y se marca con un 3 encima. Cuéntalo "1 – – 2 – –" o con una palabra de tres sílabas por tiempo (*tre-si-llo*).',
                },
                { type: 'rhythm', notes: 'te te te te te te q q | e e te te te q q', bpm: 72 },
                { type: 'heading', text: 'Swing y shuffle' },
                {
                    type: 'text',
                    text: 'En el blues y el jazz las corcheas no se tocan iguales: la primera dura más que la segunda, como un tresillo con las dos primeras notas ligadas. Se escriben como corcheas normales con la indicación **swing** o **shuffle**.',
                },
                { type: 'rhythm', notes: 'e e e e e e e e', bpm: 100, swing: true, caption: 'Las mismas corcheas, tocadas con swing.' },
                { type: 'heading', text: 'Compás de 6/8' },
                {
                    type: 'text',
                    text: 'En **6/8** hay seis corcheas por compás agrupadas de tres en tres: se sienten **dos pulsos**, cada uno dividido en tres. Es el compás de muchas baladas y de la música celta.',
                },
                { type: 'rhythm', notes: 'e e e e e e | q e q e | q. q.', time: '6/8', bpm: 60 },
                {
                    type: 'practice',
                    text: 'Practica estos ritmos con el entrenador de ritmo de la app.',
                    href: '/practice?mode=rhythm',
                    cta: 'Abrir ritmo',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '2-blues',
            title: 'El blues',
            summary: 'La forma de 12 compases, los acordes dominantes y la escala de blues.',
            minutes: 14,
            blocks: [
                {
                    type: 'text',
                    text: 'El **blues** es la base del rock, del jazz y de buena parte de la música moderna, y una de las primeras cosas que se toca en grupo. Su forma más común tiene **12 compases** y usa solo tres acordes: los de los grados **I, IV y V**, todos tocados como **dominantes** (con 7ª menor), aunque no lo sean en la tonalidad.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Blues de 12 compases en La. Los dos últimos compases (el **turnaround**) devuelven al principio.',
                    sections: [
                        { label: 'Blues en La', bars: [
                            { c: 'A7', d: 'I7' }, { c: 'A7', d: 'I7' }, { c: 'A7', d: 'I7' }, { c: 'A7', d: 'I7' },
                            { c: 'D7', d: 'IV7' }, { c: 'D7', d: 'IV7' }, { c: 'A7', d: 'I7' }, { c: 'A7', d: 'I7' },
                            { c: 'E7', d: 'V7' }, { c: 'D7', d: 'IV7' }, { c: 'A7', d: 'I7' }, { c: 'E7', d: 'V7' },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**Quick change**: una variante muy común pone el IV7 en el compás 2 (I – IV – I – I…).',
                        'Los tres acordes son dominantes, así que ninguno es del todo estable: esa tensión constante es parte del sonido del blues. El **IV7** es el mismo "IV melódico" que verás en el Nivel V.',
                        'Se toca casi siempre con **swing** o **shuffle** (lección de ritmo).',
                    ],
                },
                {
                    type: 'chords',
                    caption: 'Los tres acordes del blues en La, en posiciones cercanas.',
                    items: [
                        { name: 'A7', root: 'A', chord: '7', frets: [5, 7, 5, 6, 5, 5], rootString: 6, near: 5 },
                        { name: 'D7', root: 'D', chord: '7', frets: [null, 5, 7, 5, 7, 5], rootString: 5, near: 5 },
                        { name: 'E7', root: 'E', chord: '7', frets: [null, 7, 9, 7, 9, 7], rootString: 5, near: 7 },
                    ],
                },
                { type: 'heading', text: 'La escala de blues' },
                {
                    type: 'text',
                    text: 'Es la **pentatónica menor con una nota más**: la **b5**, la "blue note", que se usa de paso entre la 4ª y la 5ª. Fórmula: **T – b3 – 4 – b5 – 5 – b7**. En La: La, Do, Re, Mib, Mi, Sol.',
                },
                {
                    type: 'fretboard',
                    caption: 'La blues en la posición más usada (traste V) y en la siguiente.',
                    items: [
                        { root: 'A', scale: 'blues', from: 5 },
                        { root: 'A', scale: 'blues', from: 7 },
                    ],
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Compara la pentatónica menor, la escala de blues y la de blues mayor.',
                    items: [{ scale: 'pentatonicMinor' }, { scale: 'blues' }, { scale: 'majorBlues' }],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Mayor y menor a la vez',
                    text: 'Sobre un blues en La, la pentatónica **menor** de La (con su b3, Do) suena "bluesera" contra el A7, que tiene la 3ª mayor (Do#). Mezclarla con la pentatónica **mayor** (o la **blues mayor**: T – 2 – b3 – 3 – 5 – 6) y resolver la b3 en la 3 con un bend o un ligado es el sonido clásico del blues.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa con la escala de blues sobre un blues en La.',
                    href: '/practice?mode=improvisation&trackId=new&key=A&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },
    ],
};
