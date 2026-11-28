import type { Level } from '../types';

/**
 * Nivel VI — Modos e intercambio modal. Adapted (with permission) from "Modos
 * de la Escala Mayor", the "Intercambio Modal" exercise sheet and the melodic
 * analysis of "Look to the Sky" (reduced to chords and degrees).
 */
export const level6: Level = {
    number: 6,
    title: 'Modos',
    summary: 'Los siete modos de la escala mayor, su nota característica y su sonoridad, y cómo tomar acordes prestados de ellos con el intercambio modal.',
    topics: ['Modos de la escala mayor', 'Notas características', 'Sonoridad de cada modo', 'Intercambio modal'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '6-modes',
            title: 'Los modos de la escala mayor',
            summary: 'Siete escalas con las mismas notas y siete centros distintos.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Para entender los modos de forma sencilla, piensa en la **menor natural**: nace de la escala mayor, pero relaciona sus siete notas con el **VI grado** en lugar del I. Eso da una sonoridad más triste y melancólica. Es decir, la menor natural no es otra cosa que un **modo** de la escala mayor: el **eólico**.',
                },
                {
                    type: 'text',
                    text: 'Los intervalos de la escala mayor (1, 2, 3, 4, 5, 6, 7) contados desde el VI dan otra fórmula: 1, 2, b3, 4, 5, b6, b7. Del mismo modo, **cada grado puede convertirse en centro tonal**, y salen siete fórmulas distintas, todas con el mismo conjunto de notas pero con una sonoridad diferente. Son los **modos griegos**.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Grado', 'Acorde', 'Fórmula', 'Nota característica'],
                    rows: [
                        ['**Jónico**', 'I', 'Maj7', 'T – 2 – 3 – 4 – 5 – 6 – 7', '7'],
                        ['**Dórico**', 'II', 'm7', 'T – 2 – b3 – 4 – 5 – 6 – b7', '6'],
                        ['**Frigio**', 'III', 'm7', 'T – b2 – b3 – 4 – 5 – b6 – b7', 'b2'],
                        ['**Lidio**', 'IV', 'Maj7', 'T – 2 – 3 – #4 – 5 – 6 – 7', '#4'],
                        ['**Mixolidio**', 'V', '7', 'T – 2 – 3 – 4 – 5 – 6 – b7', 'b7'],
                        ['**Eólico**', 'VI', 'm7', 'T – 2 – b3 – 4 – 5 – b6 – b7', 'b6'],
                        ['**Locrio**', 'VII', 'm7(b5)', 'T – b2 – b3 – 4 – b5 – b6 – b7', 'b5'],
                    ],
                    caption: 'La nota característica es la que diferencia a cada modo del modo mayor o menor más parecido.',
                },
                { type: 'heading', text: 'Acordes sobre los que se usa cada modo' },
                {
                    type: 'text',
                    text: 'Como cada modo nace sobre un grado y cada grado tiene un tipo de acorde, hay una relación directa entre acorde y modo:',
                },
                {
                    type: 'table',
                    headers: ['Acorde', 'Modos'],
                    rows: [
                        ['Mayor (Maj) o mayor con séptima mayor (Maj7)', 'Jónico, lidio'],
                        ['Menor (m) o menor séptima (m7)', 'Dórico, frigio, eólico'],
                        ['Mayor (Maj) o dominante (7)', 'Mixolidio'],
                        ['Disminuido (°) o semidisminuido (m7(b5))', 'Locrio'],
                    ],
                },
                {
                    type: 'fretboard',
                    caption: 'Los siete modos con la **misma tónica** (La), para comparar: fíjate en qué nota cambia respecto al modo vecino.',
                    items: [
                        { title: 'La jónico', root: 'A', scale: 'major', from: 4 },
                        { title: 'La dórico', root: 'A', scale: 'dorian', from: 4 },
                        { title: 'La frigio', root: 'A', scale: 'phrygian', from: 4 },
                        { title: 'La lidio', root: 'A', scale: 'lydian', from: 4 },
                        { title: 'La mixolidio', root: 'A', scale: 'mixolydian', from: 4 },
                        { title: 'La eólico', root: 'A', scale: 'aeolian', from: 4 },
                        { title: 'La locrio', root: 'A', scale: 'locrian', from: 4 },
                    ],
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Escúchalos del más brillante al más oscuro.',
                    items: [
                        { scale: 'lydian', label: 'Lidio' }, { scale: 'major', label: 'Jónico' }, { scale: 'mixolydian', label: 'Mixolidio' },
                        { scale: 'dorian', label: 'Dórico' }, { scale: 'aeolian', label: 'Eólico' }, { scale: 'phrygian', label: 'Frigio' },
                        { scale: 'locrian', label: 'Locrio' },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada modo',
                    items: [
                        { root: 'D', scale: 'dorian' }, { root: 'E', scale: 'phrygian' }, { root: 'F', scale: 'lydian' },
                        { root: 'G', scale: 'mixolydian' }, { root: 'A', scale: 'dorian' }, { root: 'B', scale: 'locrian' },
                        { root: 'C', scale: 'lydian' }, { root: 'A', scale: 'phrygian' },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '6-mode-sound',
            title: 'Sonoridad de cada modo',
            summary: 'Qué transmite cada modo y dónde se escucha.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'La sonoridad de cada modo es en parte subjetiva: cada persona percibe la música de una forma y siente cosas distintas. Aun así, hay descripciones en las que casi todo el mundo coincide.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Sonoridad', 'Ejemplos'],
                    rows: [
                        ['**Jónico**', 'Alegre y brillante; fuerza y determinación. Pop, música infantil, himnos.', 'Let It Be (The Beatles) · La Bamba'],
                        ['**Dórico**', 'Melancólico y suave, entre feliz y triste. Jazz, música celta, folk.', 'Oye como va (Santana) · So What (Miles Davis)'],
                        ['**Frigio**', 'Oscuro, más malévolo que triste; misterio. Metal y flamenco.', 'Symphony of Destruction (Megadeth) · War (Joe Satriani)'],
                        ['**Lidio**', 'Espacial, fantástico, esperanzador. Bandas sonoras.', 'Flying in a Blue Dream (Joe Satriani) · tema de Los Simpson'],
                        ['**Mixolidio**', 'Alegre como el jónico, pero rebelde. Rock.', 'Sweet Child O\' Mine (Guns N\' Roses) · Sweet Home Alabama'],
                        ['**Eólico**', 'Triste y melancólico: la menor natural.', 'Black Magic Woman (Santana) · All Along the Watchtower'],
                        ['**Locrio**', 'El más inestable (tónica semidisminuida). Casi nunca como centro tonal.', '—'],
                    ],
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Los siete modos sobre un bordón en La: escucha cómo cambia el carácter con una sola nota.',
                    items: [
                        { scale: 'major', label: 'Jónico' }, { scale: 'lydian', label: 'Lidio' }, { scale: 'mixolydian', label: 'Mixolidio' },
                        { scale: 'dorian', label: 'Dórico' }, { scale: 'aeolian', label: 'Eólico' }, { scale: 'phrygian', label: 'Frigio' },
                        { scale: 'locrian', label: 'Locrio' },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Escucha la nota característica',
                    text: 'Toca un acorde de La menor (o grábalo en bucle) y sobre él alterna La dórico y La eólico: solo cambia una nota (Fa# frente a Fa). Haz lo mismo con La mayor alternando jónico, lidio (Re#) y mixolidio (Sol). Así aprendes a oír qué aporta cada modo.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa sobre un backing track con un modo y apoya las frases en su nota característica.',
                    href: '/practice?mode=improvisation&trackId=new&key=A&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '6-modal-interchange',
            title: 'Intercambio modal',
            summary: 'Tomar acordes prestados de otros modos con la misma tónica.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Cada modo tiene su propio campo armónico. Si los construimos todos sobre **la misma tónica**, obtenemos siete versiones de cada grado. El **intercambio modal** consiste en **tomar prestado** un acorde de otro modo con la misma tónica sin cambiar de tonalidad: el acorde trae consigo la nota característica de su modo y cambia el color de la progresión.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'],
                    rows: [
                        ['**Jónico**', 'AMaj7', 'Bm7', 'C#m7', 'DMaj7', 'E7', 'F#m7', 'G#m7(b5)'],
                        ['**Dórico**', 'Am7', 'Bm7', 'CMaj7', 'D7', 'Em7', 'F#m7(b5)', 'GMaj7'],
                        ['**Frigio**', 'Am7', 'BbMaj7', 'C7', 'Dm7', 'Em7(b5)', 'FMaj7', 'Gm7'],
                        ['**Lidio**', 'AMaj7', 'B7', 'C#m7', 'D#m7(b5)', 'EMaj7', 'F#m7', 'G#m7'],
                        ['**Mixolidio**', 'A7', 'Bm7', 'C#m7(b5)', 'DMaj7', 'Em7', 'F#m7', 'GMaj7'],
                        ['**Eólico**', 'Am7', 'Bm7(b5)', 'CMaj7', 'Dm7', 'Em7', 'FMaj7', 'G7'],
                        ['**Locrio**', 'Am7(b5)', 'BbMaj7', 'Cm7', 'Dm7', 'EbMaj7', 'F7', 'Gm7'],
                    ],
                    caption: 'Los siete modos sobre La. Cualquier acorde de esta tabla se puede usar en La mayor o La menor como préstamo.',
                },
                {
                    type: 'table',
                    headers: ['Escala', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'],
                    rows: [
                        ['**Menor armónica**', 'AmMaj7', 'Bm7(b5)', 'CMaj7(#5)', 'Dm7', 'E7', 'FMaj7', 'G#°7'],
                        ['**Menor melódica**', 'AmMaj7', 'Bm7', 'CMaj7(#5)', 'D7', 'E7', 'F#m7(b5)', 'G#m7(b5)'],
                    ],
                    caption: 'Y las otras dos menores, que también prestan acordes.',
                },
                {
                    type: 'table',
                    headers: ['La mayor', 'I', 'II', 'III', 'IV', 'V', 'VI'],
                    rows: [
                        ['**Dominantes secundarios**', '—', 'F#7', 'G#7', 'A7', 'B7', 'C#7'],
                        ['**Sustitutos tritonales**', 'Bb7', 'C7', 'D7', 'Eb7', 'F7', 'G7'],
                    ],
                    caption: 'Para completar el mapa de La mayor: el dominante secundario que lleva a cada grado y su sustituto tritonal. El I no tiene dominante secundario: es el V7 principal (E7), con su sustituto Bb7.',
                },
                { type: 'heading', text: 'Los préstamos más usados' },
                {
                    type: 'list',
                    items: [
                        'Del **eólico** (menor natural) a una tonalidad mayor: **IVm7**, **bVIMaj7**, **bVII7**, **bIIIMaj7** y **IIm7(b5)**. Son los más comunes; dan un color melancólico.',
                        'Del **mixolidio**: el **bVIIMaj7** y el **Vm7** (rock y pop).',
                        'Del **frigio**: el **bIIMaj7**, muy usado como sustituto del V.',
                        'Del **dórico** a una tonalidad menor: el **IV7** (el IV melódico que ya conoces).',
                        'Del **jónico** a una tonalidad menor: el **IVMaj7** o el **I mayor** al final de un tema (la "tercera de picardía").',
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'El acorde prestado lleva la nota característica de su modo: Fm trae el Lab (b6 del eólico) y Bb el Sib (b7 del mixolidio).',
                    sections: [
                        { label: 'IVm prestado del eólico · Do mayor', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'FMaj7', d: 'IV' }, { c: 'Fm7', d: 'IVm7 (eólico)' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'bVII prestado del mixolidio', bars: [{ c: 'C', d: 'I' }, { c: 'Bb', d: 'bVII (mixolidio)' }, { c: 'F', d: 'IV' }, { c: 'C', d: 'I' }] },
                        { label: 'bVI – bVII – I del eólico', bars: [{ c: 'C', d: 'I' }, { c: 'AbMaj7', d: 'bVIMaj7' }, { c: 'Bb7', d: 'bVII7' }, { c: 'CMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'degreeChord',
                    title: 'Escribe la tétrada de cada grado en el modo indicado (todos sobre La)',
                    items: [
                        { key: 'A', scale: 'dorian', degree: 4 }, { key: 'A', scale: 'phrygian', degree: 2 },
                        { key: 'A', scale: 'lydian', degree: 2 }, { key: 'A', scale: 'mixolydian', degree: 7 },
                        { key: 'A', scale: 'aeolian', degree: 6 }, { key: 'A', scale: 'locrian', degree: 5 },
                        { key: 'A', scale: 'phrygian', degree: 3 }, { key: 'A', scale: 'mixolydian', degree: 1 },
                    ],
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '6-analysis-look-to-the-sky',
            title: 'Análisis: Look to the Sky',
            summary: 'Intercambio modal y análisis melódico en una bossa.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: '*Look to the Sky* (Antônio Carlos Jobim) es una bossa en **Mi bemol mayor**. Combina IIm7 relativos, dominantes secundarios y acordes de **intercambio modal**, y su melodía se apoya mucho en **tensiones**.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Campo armónico de Mi bemol mayor',
                    text: 'EbMaj7 (I) · Fm7 (II) · Gm7 (III) · AbMaj7 (IV) · Bb7 (V) · Cm7 (VI) · D° (VII).',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'A', bars: [
                            { c: 'EbMaj7', d: 'I' }, { c: 'EbMaj7', d: 'I' }, { c: 'Ebm7', d: 'IIm7 rel.' }, { c: 'Ab7', d: 'V/bVII' },
                            { c: 'EbMaj7', d: 'I' }, { c: 'EbMaj7', d: 'I' }, { c: 'Gm7', d: 'IIIm7' }, { c: 'C7(b9)', d: 'V/II' },
                            { c: 'Fm7', d: 'IIm7' }, { c: 'Fm7', d: 'IIm7' }, { c: 'Abm7', d: 'IIm7 rel.' }, { c: 'Db7', d: 'susV/VI' },
                            { c: 'Gm7', d: 'IIIm7' }, { c: 'Gb°7', d: 'dism. de paso' }, { c: 'Fm7', d: 'IIm7' }, { c: 'Bb7alt', d: 'V7' },
                        ] },
                        { label: 'B', bars: [
                            { c: 'EbMaj7', d: 'I' }, { c: 'EbMaj7', d: 'I' }, { c: 'Ebm7', d: 'IIm7 rel.' }, { c: 'Ab7', d: 'V/bVII' },
                            { c: 'EbMaj7', d: 'I' }, { c: 'EbMaj7', d: 'I' }, { c: 'Gm7', d: 'IIIm7' }, { c: 'C7(b9)', d: 'V/II' },
                            { c: 'Fm7', d: 'IIm7' }, { c: 'Fm7', d: 'IIm7' }, { c: 'Abm7', d: 'IIm7 rel.' }, { c: 'Db7', d: 'susV/VI' },
                            { c: 'GbMaj7', d: 'bIIIMaj7' }, { c: 'EMaj7(#11)', d: 'bIIMaj7' }, { c: 'EbMaj7', d: 'I' }, { c: 'EbMaj7', d: 'I' },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**Ebm7 – Ab7**: el I se vuelve menor y se convierte en IIm7 relativo de Ab7, que apunta a Db (el bVII, un acorde del eólico). En lugar de resolver allí, vuelve al EbMaj7: una resolución **deceptiva**. También se puede entender como un préstamo del modo menor sobre la misma tónica: Ebm7 es el Im7 del eólico (o del dórico, que tiene el IV7).',
                        '**Gm7 – C7(b9) – Fm7**: III diatónico que hace de IIm7 relativo del V/II.',
                        '**Abm7 – Db7**: Abm7 es el IVm7 prestado del eólico y a la vez IIm7 relativo de Db7, sustituto tritonal del VI (o bVII7 del eólico).',
                        '**Gb°7**: disminuido de paso entre Gm7 y Fm7.',
                        '**GbMaj7 – EMaj7(#11) – EbMaj7**: el final es puro intercambio modal: **bIIIMaj7** del eólico y **bIIMaj7** del frigio, bajando por semitonos hasta la tónica. El EMaj7 lleva la **#11**, la nota característica del lidio.',
                    ],
                },
                { type: 'heading', text: 'Análisis melódico' },
                {
                    type: 'list',
                    items: [
                        'Sobre **EbMaj7** la melodía gira alrededor de la **7ª** y la **5ª**, con la 6ª como nota de paso: la séptima mayor es la nota que da el color de bossa.',
                        'Sobre **Ebm7** aparece la **b7** y la **13ª**; sobre **Gm7**, la **b3** larga.',
                        'Sobre **Fm7** la melodía se apoya en la **9ª** y la tónica, y sobre **Abm7** repite la tónica.',
                        'En el final, sobre **GbMaj7** insiste en la **3ª**, y sobre **EMaj7** en la **#11**: la melodía confirma el color de cada préstamo.',
                    ],
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '6-ear',
            title: 'Entrena el oído: los modos',
            summary: 'Reconocer cada modo por su nota característica.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Cada pregunta toca un modo sobre un bordón en su tónica. Primero decide si es **mayor o menor** (la 3ª) y después busca la **nota característica**: el #4 del lidio, la b7 del mixolidio, la 6ª mayor del dórico, la b2 del frigio.',
                },
                { type: 'earQuiz', mode: 'scale', title: '¿Qué modo suena?', options: ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian'], rounds: 12 },
            ],
        },
    ],
};
