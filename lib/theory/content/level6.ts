import type { Level } from '../types';

/**
 * Nivel VI — Modos. Written for the app: the seven modes ordered by
 * brightness, how each one sounds, the mode of every chord in a key and a
 * modal standard analysed (chords only).
 */
export const level6: Level = {
    number: 6,
    title: 'Modos',
    summary: 'Siete escalas con una sola nota de diferencia entre vecinas, cómo suena cada una, qué modo corresponde a cada acorde de la tonalidad y cómo se toca un tema modal.',
    topics: ['Los siete modos', 'Sonido de cada modo', 'Un modo por acorde', 'Jazz modal'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '6-modes',
            title: 'Siete modos, una escala',
            summary: 'Del más brillante al más oscuro, bajando una nota cada vez.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Ya conoces dos modos sin saberlo. La escala mayor es el modo **jónico**, y la menor natural, que viste como "la mayor empezando en su 6º grado", es el modo **eólico**. Si empiezas la escala mayor en cada uno de sus siete grados salen siete escalas con las mismas notas y distinto centro: los **modos**. Sus nombres (jónico, dórico, frigio…) vienen de regiones de la antigua Grecia.',
                },
                { type: 'heading', text: 'Ordenados por brillo' },
                {
                    type: 'text',
                    text: 'La forma más útil de aprenderlos es compararlos **sobre la misma tónica**. Si los ordenas bien, de cada modo al siguiente **solo baja una nota medio tono**, y el sonido se va oscureciendo paso a paso:',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Fórmula', 'Qué cambia respecto al anterior', 'Acorde'],
                    rows: [
                        ['**Lidio**', 'T 2 3 **#4** 5 6 7', '— (el más brillante)', 'Maj7'],
                        ['**Jónico**', 'T 2 3 4 5 6 7', 'el #4 baja a 4', 'Maj7'],
                        ['**Mixolidio**', 'T 2 3 4 5 6 **b7**', 'la 7 baja a b7', '7'],
                        ['**Dórico**', 'T 2 **b3** 4 5 6 b7', 'la 3 baja a b3: ya es menor', 'm7'],
                        ['**Eólico**', 'T 2 b3 4 5 **b6** b7', 'la 6 baja a b6', 'm7'],
                        ['**Frigio**', 'T **b2** b3 4 5 b6 b7', 'la 2 baja a b2', 'm7'],
                        ['**Locrio**', 'T b2 b3 4 **b5** b6 b7', 'la 5 baja a b5 (el más oscuro)', 'm7(b5)'],
                    ],
                    caption: 'En negrita, la **nota característica** de cada modo: la que lo distingue del jónico o del eólico, los dos modos de referencia.',
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Los siete sobre un bordón en La, en el mismo orden. Escucha cómo cada uno es un poco más oscuro que el anterior.',
                    items: [
                        { scale: 'lydian', label: 'Lidio' }, { scale: 'major', label: 'Jónico' }, { scale: 'mixolydian', label: 'Mixolidio' },
                        { scale: 'dorian', label: 'Dórico' }, { scale: 'aeolian', label: 'Eólico' }, { scale: 'phrygian', label: 'Frigio' },
                        { scale: 'locrian', label: 'Locrio' },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Mayores y menores',
                    text: 'Los tres primeros tienen **3ª mayor** (lidio, jónico, mixolidio) y los cuatro últimos **3ª menor** (dórico, eólico, frigio, locrio). Así, ante un acorde mayor o dominante piensas en los primeros, y ante uno menor, en los segundos. Dentro de cada grupo, la nota característica decide.',
                },
                {
                    type: 'fretboard',
                    caption: 'Cuatro modos con tónica en La, en la misma zona del mástil: compara qué casillas cambian.',
                    items: [
                        { title: 'La mixolidio', root: 'A', scale: 'mixolydian', from: 4 },
                        { title: 'La dórico', root: 'A', scale: 'dorian', from: 4 },
                        { title: 'La eólico', root: 'A', scale: 'aeolian', from: 4 },
                        { title: 'La frigio', root: 'A', scale: 'phrygian', from: 4 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Partir de lo que ya tocas',
                    text: 'Si sabes la pentatónica menor, ya tienes la base de los modos menores: añade 2 y 6 para el **dórico**, 2 y b6 para el **eólico**, b2 y b6 para el **frigio**. Con la pentatónica mayor, añade 4 y 7 para el **jónico**, #4 y 7 para el **lidio**, 4 y b7 para el **mixolidio**.',
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '6-mode-sound',
            title: 'Cómo suena cada modo',
            summary: 'El carácter de cada modo y dónde lo has oído ya.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Describir un sonido con palabras siempre es un poco subjetivo, pero cada modo tiene un carácter bastante reconocible y unos estilos donde aparece una y otra vez. Escúchalos con estas pistas en la cabeza y busca luego las canciones.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Carácter', 'Dónde se oye'],
                    rows: [
                        ['**Lidio**', 'Flotante, de ensueño, como si no tocara el suelo.', 'Bandas sonoras de cine fantástico; *Dreams* (Fleetwood Mac).'],
                        ['**Jónico**', 'Luminoso y resuelto.', 'Casi todo el pop, los himnos y las canciones infantiles.'],
                        ['**Mixolidio**', 'Mayor pero con desparpajo: sin la sensible, nada suena "cursi".', 'Rock clásico y sureño: *Sweet Home Alabama*, *Norwegian Wood*.'],
                        ['**Dórico**', 'Menor pero con luz; elegante, algo nostálgico.', 'Funk, jazz modal, folk celta, Santana: *Oye cómo va*, *Scarborough Fair*.'],
                        ['**Eólico**', 'Triste, melancólico.', 'Baladas y rock en menor: *Losing My Religion*.'],
                        ['**Frigio**', 'Oscuro, tenso, con aire español.', 'Flamenco y metal: el semitono E–F es puro riff.'],
                        ['**Locrio**', 'Inestable: su tónica no se sostiene sola.', 'Muy raro como centro; algún tema de metal o de Björk (*Army of Me*).'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Oír la nota característica',
                    text: 'Graba un acorde de Am en bucle (o usa un backing track en La menor) y toca La dórico y La eólico alternándolos. Solo cambia una nota: F# frente a F. Haz lo mismo sobre un A mayor con La jónico, La lidio (D#) y La mixolidio (G). A los pocos minutos distinguirás cada modo sin mirar el mástil.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Un modo necesita un fondo que no cambie',
                    text: 'Un modo solo se oye como tal si la armonía insiste en su tónica: un bordón, un vamp de uno o dos acordes, un riff que vuelve siempre a la misma nota. Si la progresión se mueve mucho, el oído busca la tonalidad mayor o menor y el "color" del modo se pierde.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa sobre una base en La menor con el modo dórico y apoya las frases en el F#.',
                    href: '/practice?mode=improvisation&trackId=new&key=A&tonality=minor',
                    cta: 'Abrir improvisación',
                },
                {
                    type: 'practice',
                    text: 'Y sobre una base en Do mayor, prueba el lidio (F#) frente al jónico (F).',
                    href: '/practice?mode=improvisation&trackId=new&key=C&tonality=major',
                    cta: 'Abrir improvisación',
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '6-chord-scale',
            title: 'Un modo para cada acorde',
            summary: 'En una progresión tonal, cada acorde de la tonalidad tiene "su" modo.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'Hasta ahora has usado los modos sobre un fondo fijo. Pero también sirven para pensar una progresión normal **acorde por acorde**. Cada acorde de la tonalidad está construido sobre un grado, y el modo que empieza en ese grado es el que mejor describe qué notas encajan sobre él.',
                },
                {
                    type: 'table',
                    headers: ['Grado', 'Acorde (en C)', 'Modo', 'Notas a evitar'],
                    rows: [
                        ['I', 'CMaj7', 'C jónico', 'F (11)'],
                        ['II', 'Dm7', 'D dórico', 'B (13), por el tritono'],
                        ['III', 'Em7', 'E frigio', 'F (b9), C (b13)'],
                        ['IV', 'FMaj7', 'F lidio', '—'],
                        ['V', 'G7', 'G mixolidio', 'C (11)'],
                        ['VI', 'Am7', 'A eólico', 'F (b13)'],
                        ['VII', 'Bm7(b5)', 'B locrio', 'C (b9)'],
                    ],
                    caption: 'Es la tabla de tensiones del Nivel III con nombre propio: las notas a evitar de cada acorde son justo las que su modo tiene a un semitono de una nota del acorde.',
                },
                {
                    type: 'text',
                    text: 'Fíjate en lo que implica: en un **Dm7 – G7 – CMaj7** las tres escalas tienen las mismas notas (las de Do mayor). No cambias de escala; cambias de **centro**. Sobre Dm7 piensas en D y apoyas sus notas del acorde; sobre G7, en G; sobre CMaj7, en C. Las notas son las mismas, pero las frases cambian de destino.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [{ label: 'II – V – I en Do', bars: [{ c: 'Dm7', d: 'D dórico' }, { c: 'G7', d: 'G mixolidio' }, { c: 'CMaj7', d: 'C jónico' }, { c: 'CMaj7', d: 'C jónico' }] }],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cuando el acorde no es de la tonalidad',
                    text: 'Si aparece un acorde de fuera (un dominante secundario, un préstamo), no sirve la escala de la tonalidad: busca el modo que contenga las notas de ese acorde y se parezca lo más posible a la tonalidad. Sobre E7 en Do, por ejemplo, el mixolidio de E chocaría con casi todo; lo que suena bien es Do mayor con G#, un modo de la menor armónica que verás en el Nivel IX.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'El IV lidio',
                    text: 'Sobre el **IVMaj7** de cualquier tonalidad, el modo lidio sale gratis: es la propia escala de la tonalidad. Por eso tantos solos hacen sonar el #11 justo cuando llega el IV (en Do, la nota B sobre FMaj7). Pruébalo sobre un I – IV en bucle.',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '6-analysis-so-what',
            title: 'Análisis: So What',
            summary: 'El tema que llevó los modos al jazz: dos acordes y mucho espacio.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: '*So What* (Miles Davis, del disco *Kind of Blue*, 1959) es el ejemplo clásico de **jazz modal**. En lugar de una progresión que cambia cada compás, tiene **dos acordes** que duran ocho o dieciséis compases cada uno. La idea era dar al improvisador espacio para explorar un modo en lugar de perseguir cambios de acorde.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Forma AABA de 32 compases. Cada casilla es un compás.',
                    sections: [
                        { label: 'A · D dórico', bars: Array.from({ length: 8 }, () => ({ c: 'Dm7', d: 'Im7' })) },
                        { label: 'A · D dórico', bars: Array.from({ length: 8 }, () => ({ c: 'Dm7', d: 'Im7' })) },
                        { label: 'B · Eb dórico', bars: Array.from({ length: 8 }, () => ({ c: 'Ebm7', d: 'Im7' })) },
                        { label: 'A · D dórico', bars: Array.from({ length: 8 }, () => ({ c: 'Dm7', d: 'Im7' })) },
                    ],
                },
                { type: 'heading', text: 'Qué está pasando' },
                {
                    type: 'list',
                    items: [
                        'Sin progresión que marque una tonalidad, el centro lo da el bajo, que insiste en D. Encima, el modo es **D dórico**: las notas de Do mayor con D como tónica.',
                        'El puente sube **medio tono**, a **Eb dórico** (las notas de Reb mayor). Es un cambio brusco de color que se nota al instante y que obliga a cambiar cinco de las siete notas.',
                        'La nota característica del dórico, la **6ª mayor** (B en D dórico), es la que diferencia el tema de un simple "Re menor". Escucha cuánto la usan los solistas.',
                        'El acompañamiento usa los famosos acordes *So What*: tres cuartas apiladas y una tercera mayor encima (E – A – D – G – B sobre Dm). Al no tener una estructura de terceras, flotan sin empujar hacia ningún sitio.',
                    ],
                },
                {
                    type: 'fretboard',
                    caption: 'D dórico en dos posiciones. La 6ª (B) es la nota que hay que hacer sonar.',
                    items: [
                        { root: 'D', scale: 'dorian', from: 3 },
                        { root: 'D', scale: 'dorian', from: 10 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Para improvisar',
                    text: 'Con tanto tiempo sobre un acorde, el reto es no repetirse. Trabaja con motivos cortos y desarróllalos (cámbiales el ritmo, súbelos de octava, alárgalos), y juega con la tensión: tocar fuera del modo unos segundos y volver hace que el regreso suene mejor. En el puente, prepara el cambio: termina tu frase en una nota que exista en Eb dórico.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa sobre una base en Re menor con el modo dórico.',
                    href: '/practice?mode=improvisation&trackId=new&key=D&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },
    ],
};
