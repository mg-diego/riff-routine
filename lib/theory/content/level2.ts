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
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada escala de blues',
                    items: [{ root: 'A', scale: 'blues' }, { root: 'E', scale: 'blues' }, { root: 'G', scale: 'blues' }, { root: 'D', scale: 'blues' }],
                },
                {
                    type: 'practice',
                    text: 'Improvisa con la escala de blues sobre un blues en La.',
                    href: '/practice?mode=improvisation&trackId=new&key=A&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '2-ear',
            title: 'Entrena el oído: acordes',
            summary: 'Distinguir de oído tríadas y tétradas.',
            minutes: 8,
            blocks: [
                {
                    type: 'list',
                    items: [
                        '**Mayor**: brillante, estable. **Menor**: más oscuro.',
                        '**Aumentado**: suspendido, "de misterio". **Disminuido**: tenso, inestable.',
                        '**Maj7**: suave y abierto. **7**: tenso, pide resolver. **m7**: menor pero relajado. **m7(b5)**: oscuro e inestable. **°7**: muy tenso, simétrico.',
                    ],
                },
                { type: 'earQuiz', mode: 'chord', title: 'Tríadas: ¿qué tipo de acorde suena?', options: ['maj', 'm', 'aug', 'dim'], rounds: 8 },
                { type: 'earQuiz', mode: 'chord', title: 'Tétradas: ¿qué tipo de acorde suena?', options: ['maj7', '7', 'm7', 'm7b5', 'dim7'], rounds: 10 },
            ],
        },
    ],
};
