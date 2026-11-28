import type { Level } from '../types';

/**
 * Nivel II — Acordes. Adapted (with permission) from the course "Armonía y
 * composición — Nivel II": tríadas, tétradas (acordes con séptima), escalas
 * armonizadas y uso de la pentatónica sobre acordes. Chord diagrams use
 * standard voicings (root on the 6th, 5th and 4th strings); every voicing is
 * checked against the chord formula by the engine.
 */
export const level2: Level = {
    number: 2,
    title: 'Acordes',
    summary: 'Cómo se construyen los acordes de tres y cuatro notas, cómo se armoniza una escala por intervalos y qué pentatónica usar sobre cada acorde.',
    topics: ['Tríadas', 'Acordes con séptima', 'Escalas armonizadas', 'Pentatónicas sobre acordes'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '2-triads',
            title: 'Tríadas',
            summary: 'Los cuatro acordes de tres notas y su estructura de intervalos.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Una **tríada** es un acorde de tres notas separadas por **terceras**: la tónica, la tercera y la quinta. La **estructura interválica** es la combinación de intervalos que forma cada tipo de tríada, y con ella puedes construir cualquier acorde sobre cualquier nota.',
                },
                {
                    type: 'table',
                    headers: ['Tríada', 'Símbolo', 'Estructura'],
                    rows: [
                        ['**Mayor**', 'Maj (C)', 'T – 3ª mayor – 5ª justa'],
                        ['**Menor**', 'm (Cm)', 'T – 3ª menor – 5ª justa'],
                        ['**Aumentada**', '+ (C+)', 'T – 3ª mayor – 5ª aumentada'],
                        ['**Disminuida**', '° (C°)', 'T – 3ª menor – 5ª disminuida'],
                    ],
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4', 'G4'], label: 'C' },
                        { pitches: ['C4', 'Eb4', 'G4'], label: 'Cm', bar: true },
                        { pitches: ['C4', 'E4', 'G#4'], label: 'C+', bar: true },
                        { pitches: ['C4', 'Eb4', 'Gb4'], label: 'C°', bar: true },
                    ],
                    caption: 'Las cuatro tríadas sobre Do: solo cambian la tercera y la quinta.',
                    playable: true,
                },
                {
                    type: 'text',
                    text: '**Ejemplo:** La menor = T – 3ª menor – 5ª justa = **A – C – E**. Para construir cualquier tríada aplica lo que ya sabes de intervalos: busca la 3ª y la 5ª sobre la tónica (con el truco de la escala mayor) y ajústalas según el tipo.',
                },
                {
                    type: 'listen',
                    caption: 'Escucha cómo cambia el color: la tercera decide mayor o menor; la quinta alterada da la tensión de los aumentados y disminuidos.',
                    items: [
                        { label: 'Mayor', pitches: ['C4', 'E4', 'G4'], harmonic: true },
                        { label: 'Menor', pitches: ['C4', 'Eb4', 'G4'], harmonic: true },
                        { label: 'Aumentada', pitches: ['C4', 'E4', 'G#4'], harmonic: true },
                        { label: 'Disminuida', pitches: ['C4', 'Eb4', 'Gb4'], harmonic: true },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la guitarra',
                    text: 'Un acorde abierto o con cejilla repite notas de la tríada en varias octavas (un Mi mayor abierto tiene tres Mi, dos Si y un Sol#), pero sigue siendo una tríada: **solo tres notas distintas**. Si quitas la tercera te queda un power chord.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildChord',
                    title: 'Escribe las notas de cada tríada',
                    items: [
                        { root: 'B', chord: 'maj' }, { root: 'D', chord: 'maj' }, { root: 'E', chord: 'm' }, { root: 'A', chord: 'dim' },
                        { root: 'G#', chord: 'm' }, { root: 'F', chord: 'aug' }, { root: 'C', chord: 'aug' }, { root: 'Eb', chord: 'maj' },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '2-sevenths',
            title: 'Acordes con séptima',
            summary: 'Las tétradas: tríada más séptima, sus combinaciones y cómo se tocan en la guitarra.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Los acordes con séptima, o **tétradas**, son acordes de **cuatro notas** separadas por terceras, igual que la tríada: la base es el acorde de tres notas más la **séptima** de la tónica. La séptima puede ser mayor, menor o disminuida, y por sonoridad lo más común es combinarlas así:',
                },
                {
                    type: 'list',
                    items: [
                        'Tríadas **menores** con séptima **menor**.',
                        'Tríadas **mayores o aumentadas** con séptima **mayor o menor**.',
                        'Tríadas **disminuidas** con séptima **menor o disminuida**.',
                    ],
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4', 'G4', 'B4'], label: 'may · 7M' },
                        { pitches: ['C4', 'E4', 'G4', 'Bb4'], label: 'may · 7m', bar: true },
                        { pitches: ['C4', 'E4', 'G#4', 'B4'], label: 'aum · 7M', bar: true },
                        { pitches: ['C4', 'E4', 'G#4', 'Bb4'], label: 'aum · 7m', bar: true },
                        { pitches: ['C4', 'Eb4', 'G4', 'Bb4'], label: 'men · 7m', bar: true },
                        { pitches: ['C4', 'Eb4', 'Gb4', 'Bb4'], label: 'dism · 7m', bar: true },
                        { pitches: ['C4', 'Eb4', 'Gb4', 'Bbb4'], label: 'dism · 7dism', bar: true },
                    ],
                    caption: 'Las combinaciones habituales sobre Do.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo encontrar la séptima',
                    text: 'Igual que con intervalos y tríadas: piensa en la escala mayor de la tónica. Si la séptima está en esa escala, es **mayor**. Si no, recuerda que la **7ª mayor** está **medio tono por debajo de la octava** y la **7ª menor**, **un tono por debajo**.',
                },

                { type: 'heading', text: 'Las cuatro tétradas principales' },
                {
                    type: 'table',
                    headers: ['Acorde', 'Símbolo', 'Estructura', 'En Do'],
                    rows: [
                        ['**Mayor séptima**', 'Maj7', 'T – 3ª mayor – 5ª justa – 7ª mayor', 'C E G B'],
                        ['**Menor séptima**', 'm7', 'T – 3ª menor – 5ª justa – 7ª menor', 'C Eb G Bb'],
                        ['**Dominante**', '7', 'T – 3ª mayor – 5ª justa – 7ª menor', 'C E G Bb'],
                        ['**Semidisminuido**', 'm7(b5)', 'T – 3ª menor – 5ª disminuida – 7ª menor', 'C Eb Gb Bb'],
                    ],
                    caption: 'Ejemplo: La m7 = T – 3m – 5 – 7m = A C E G.',
                },
                {
                    type: 'listen',
                    items: [
                        { label: 'CMaj7', pitches: ['C4', 'E4', 'G4', 'B4'], harmonic: true },
                        { label: 'Cm7', pitches: ['C4', 'Eb4', 'G4', 'Bb4'], harmonic: true },
                        { label: 'C7', pitches: ['C4', 'E4', 'G4', 'Bb4'], harmonic: true },
                        { label: 'Cm7(b5)', pitches: ['C4', 'Eb4', 'Gb4', 'Bb4'], harmonic: true },
                    ],
                },

                { type: 'heading', text: 'En el mástil' },
                {
                    type: 'text',
                    text: 'Cada tétrada tiene posiciones con la tónica en la **6ª**, la **5ª** y la **4ª** cuerda. Fíjate en qué intervalo cae en cada dedo: si sabes dónde está la tónica y dónde la 3ª y la 7ª, puedes convertir un acorde en otro moviendo una sola nota.',
                },
                {
                    type: 'chords',
                    caption: '**CMaj7** con tónica en 6ª, 5ª y 4ª cuerda.',
                    items: [
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [8, null, 9, 9, 8, null] },
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [null, 3, 5, 4, 5, null] },
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [null, null, 10, 12, 12, 12] },
                    ],
                },
                {
                    type: 'chords',
                    caption: '**Cm7**: baja la 3ª medio tono respecto a la dominante.',
                    items: [
                        { name: 'Cm7', root: 'C', chord: 'm7', frets: [8, null, 8, 8, 8, null] },
                        { name: 'Cm7', root: 'C', chord: 'm7', frets: [null, 3, 5, 3, 4, null] },
                        { name: 'Cm7', root: 'C', chord: 'm7', frets: [null, null, 10, 12, 11, 11] },
                    ],
                },
                {
                    type: 'chords',
                    caption: '**C7**: como el Maj7, pero con la 7ª un semitono más abajo.',
                    items: [
                        { name: 'C7', root: 'C', chord: '7', frets: [8, null, 8, 9, 8, null] },
                        { name: 'C7', root: 'C', chord: '7', frets: [null, 3, 5, 3, 5, null] },
                        { name: 'C7', root: 'C', chord: '7', frets: [null, null, 10, 12, 11, 12] },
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
                    title: 'Con la guitarra',
                    text: 'Arma **al menos dos posiciones más** de cada acorde, distintas de estas. Empieza desde la tónica que ya conoces y busca la 3ª, la 5ª y la 7ª en las cuerdas vecinas: no hace falta tocar las cuatro notas en orden, solo que estén todas.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildChord',
                    title: 'Escribe las notas de cada acorde',
                    items: [
                        { root: 'B', chord: 'maj7' }, { root: 'G', chord: 'maj7' }, { root: 'F', chord: 'm7' }, { root: 'A#', chord: 'm7' },
                        { root: 'D#', chord: 'm7b5' }, { root: 'C#', chord: 'm7b5' }, { root: 'C', chord: '7' }, { root: 'E', chord: '7' },
                    ],
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '2-harmonized',
            title: 'Escalas armonizadas',
            summary: 'Tocar una escala a dos voces en terceras, cuartas y quintas.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Dentro de la escala mayor, cada nota puede armonizarse con otra nota **de la misma escala**. Al hacerlo con el mismo número de intervalo en todos los grados, la cualidad cambia según el grado, porque la escala tiene tonos y semitonos en sitios distintos.',
                },

                { type: 'heading', text: 'En terceras' },
                {
                    type: 'text',
                    text: 'En Do mayor armonizada en **terceras** salen **terceras mayores** sobre Do, Fa y Sol (tónica, 4º y 5º grados) y **terceras menores** sobre Re, Mi, La y Si (2º, 3º, 6º y 7º).',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4'], label: '3M' }, { pitches: ['D4', 'F4'], label: '3m' }, { pitches: ['E4', 'G4'], label: '3m' },
                        { pitches: ['F4', 'A4'], label: '3M' }, { pitches: ['G4', 'B4'], label: '3M' }, { pitches: ['A4', 'C5'], label: '3m' },
                        { pitches: ['B4', 'D5'], label: '3m' }, { pitches: ['C5', 'E5'], label: '3M' },
                    ],
                    caption: 'Do mayor en terceras.',
                    playable: true,
                },

                { type: 'heading', text: 'En cuartas y quintas' },
                {
                    type: 'text',
                    text: 'Con el mismo método, en **Sol mayor**: casi todas las cuartas son justas y casi todas las quintas también, pero en cada caso aparece **un tritono** (4ª aumentada o 5ª disminuida), el intervalo más tenso de la escala.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G4', 'C5'], label: '4J' }, { pitches: ['A4', 'D5'], label: '4J' }, { pitches: ['B4', 'E5'], label: '4J' },
                        { pitches: ['C5', 'F#5'], label: '4aum' }, { pitches: ['D5', 'G5'], label: '4J' }, { pitches: ['E5', 'A5'], label: '4J' },
                        { pitches: ['F#5', 'B5'], label: '4J' },
                    ],
                    caption: 'Sol mayor en cuartas: el tritono cae sobre el 4º grado (Do–Fa#).',
                    playable: true,
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G4', 'D5'], label: '5J' }, { pitches: ['A4', 'E5'], label: '5J' }, { pitches: ['B4', 'F#5'], label: '5J' },
                        { pitches: ['C5', 'G5'], label: '5J' }, { pitches: ['D5', 'A5'], label: '5J' }, { pitches: ['E5', 'B5'], label: '5J' },
                        { pitches: ['F#5', 'C6'], label: '5dism' },
                    ],
                    caption: 'Sol mayor en quintas: el tritono cae sobre el 7º grado (Fa#–Do).',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Escucha el color',
                    text: 'Cada intervalo tiene su propio sonido: las terceras suenan dulces, las cuartas y quintas abiertas y "modernas". Toca los ejercicios **lentamente** y presta atención a ese color. Para oírlo en contexto: *The Attitude Song* (Steve Vai) y *Circles* (Joe Satriani).',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la guitarra',
                    text: 'Practica cada armonización sobre un **par de cuerdas** (por ejemplo, 3ª y 2ª), subiendo la escala nota a nota: la forma que hacen los dedos cambia según el intervalo sea mayor, menor o justo. Luego repítelo en otros pares de cuerdas para cubrir varias octavas.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'diatonic',
                    title: 'Escribe la nota que armoniza dentro de la tonalidad',
                    items: [
                        { key: 'C', note: 'D', number: 3 }, { key: 'C', note: 'A', number: 3 }, { key: 'C', note: 'B', number: 3 },
                        { key: 'D', note: 'B', number: 3 }, { key: 'F', note: 'Bb', number: 3 }, { key: 'A', note: 'C#', number: 3 },
                        { key: 'G', note: 'C', number: 4 }, { key: 'G', note: 'F#', number: 4 }, { key: 'E', note: 'B', number: 4 },
                        { key: 'G', note: 'A', number: 5 }, { key: 'G', note: 'F#', number: 5 }, { key: 'Bb', note: 'Eb', number: 5 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Para componer',
                    text: 'Construye una **melodía de 4 compases** en la tonalidad que quieras y armonízala en terceras, cuartas y quintas. Escucha cómo cambia el carácter de la misma melodía con cada intervalo.',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '2-pentatonic-chords',
            title: 'Pentatónicas sobre acordes',
            summary: 'Qué pentatónicas menores usar sobre acordes Maj7, m7 y 7, y qué notas aportan.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'La pentatónica menor no solo sirve sobre el acorde de su misma tónica. Tocada desde otros grados de la escala, sus cinco notas se convierten en **notas del acorde y tensiones** (9ª, 11ª, 13ª), y el mismo dibujo que ya conoces suena con colores nuevos. Estas son las opciones para cada tipo de acorde, con los intervalos que forman respecto al acorde:',
                },
                {
                    type: 'table',
                    caption: '**Acordes Maj7** (ejemplo en CMaj7).',
                    headers: ['Pentatónica (grado)', 'Intervalos respecto al acorde'],
                    rows: [
                        ['La menor (VI)', '13 – T – 9 – 3 – 5'],
                        ['Mi menor (III)', '3 – 5 – 13 – 7 – 9'],
                        ['Si menor (VII)', '7 – 9 – 3 – #11 – 13'],
                    ],
                },
                {
                    type: 'table',
                    caption: '**Acordes m7** (ejemplo en Cm7).',
                    headers: ['Pentatónica (grado)', 'Intervalos respecto al acorde'],
                    rows: [
                        ['Do menor (I)', 'T – 3m – 4 – 5 – 7m'],
                        ['Sol menor (V)', '5 – 7m – T – 9 – 11'],
                        ['Re menor (II)', '9 – 11 – 5 – 13 – T'],
                    ],
                },
                {
                    type: 'table',
                    caption: '**Acordes 7** (ejemplo en C7).',
                    headers: ['Pentatónica (grado)', 'Intervalos respecto al acorde'],
                    rows: [
                        ['La menor (VI)', '13 – T – 9 – 3 – 5'],
                        ['Re menor (II)', '9 – 11 – 5 – 13 – T'],
                        ['Sol menor (V)', '5 – 7m – T – 9 – 11'],
                        ['Do menor (I)', 'T – 3m – 4 – 5 – 7m'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo leer las tablas',
                    text: 'Cuantas más **notas del acorde** (T, 3, 5, 7) tenga la pentatónica, más "dentro" sonará; cuantas más **tensiones** (9, 11, 13, #11), más color. Por ejemplo, Si menor sobre CMaj7 trae la **#11**, el sonido característico del modo lidio. Sobre C7, Do menor añade la **3ª menor** contra la mayor del acorde: el sonido del blues.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la guitarra',
                    text: 'Usa la **misma caja** de pentatónica menor que ya conoces y muévela a la tónica indicada: sobre un CMaj7, prueba la caja de La menor (traste 5), luego la de Mi menor (traste 12) y la de Si menor (traste 7). El dibujo es el mismo; lo que cambia es la relación con el acorde.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa sobre un backing track con un acorde fijo y alterna entre las pentatónicas de su tabla.',
                    href: '/practice?mode=improvisation',
                    cta: 'Abrir improvisación',
                },
            ],
        },
    ],
};
