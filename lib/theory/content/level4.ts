import type { Level } from '../types';

/**
 * Nivel IV — Escalas menores, arpegios y dominantes. Adapted (with permission)
 * from "Escala Menor Natural", "Escala Menor Armónica", "Arpegios con Séptima",
 * "Arpegio Disminuido", "Dominantes Secundarios" (+ ejercicios) and "IIm7
 * Relativos". Lead sheets are reduced to chords and degrees.
 */
export const level4: Level = {
    number: 4,
    title: 'Menores, arpegios y dominantes',
    summary: 'Las escalas menores natural y armónica, los arpegios con séptima y los recursos que enriquecen la armonía: dominantes secundarios, sustitutos tritonales y IIm7 relativos.',
    topics: ['Menor natural', 'Menor armónica', 'Arpegios', 'Dominantes secundarios', 'IIm7 relativos'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '4-natural-minor',
            title: 'Escalas menores: la menor natural',
            summary: 'Los tres tipos de escala menor, la menor natural y su campo armónico.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Hay tres tipos de escalas menores: **natural** (o antigua), **armónica** y **melódica**. Se construyen igual que las mayores: se escriben las ocho notas y se corrigen tonos y semitonos según el patrón de cada una, alterando la nota de la derecha de la distancia incorrecta. Hay un solo tipo de escala mayor, pero tres menores, porque no hay una sola que dé equilibrio sonoro y armónico.',
                },
                {
                    type: 'text',
                    text: 'La armónica y la melódica son escalas **artificiales**: siempre llevan alguna alteración accidental, así que solo la menor natural tiene armadura de clave propia. Es más fácil estudiarlas como **relativas** de las mayores: la **relativa menor** empieza en el **6º grado** de la escala mayor y usa sus mismas alteraciones (La menor es la relativa de Do mayor).',
                },
                { type: 'heading', text: 'La escala menor natural' },
                {
                    type: 'noteRow',
                    notes: ['La', 'Si', 'Do', 'Re', 'Mi', 'Fa', 'Sol', 'La'],
                    steps: ['T', 'S', 'T', 'T', 'S', 'T', 'T'],
                    highlight: [1, 2, 4, 5],
                    caption: 'La menor es la única escala menor sin alteraciones: tono – semitono – tono – tono – semitono – tono – tono.',
                },
                {
                    type: 'staff',
                    groups: ['E4', 'F#4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5'].map(p => ({ pitches: [p] })),
                    caption: 'Mi menor natural (relativa de Sol mayor): un sostenido. Fórmula: T – 2 – b3 – 4 – 5 – b6 – b7.',
                    playable: true,
                },
                {
                    type: 'fretboard',
                    caption: 'La menor natural en el mástil (son las mismas notas que Do mayor, con la tónica en La).',
                    items: [
                        { root: 'A', scale: 'naturalMinor', from: 3 },
                        { root: 'A', scale: 'naturalMinor', from: 5 },
                        { root: 'A', scale: 'naturalMinor', from: 7 },
                        { root: 'A', scale: 'naturalMinor', from: 10 },
                        { root: 'A', scale: 'naturalMinor', from: 12 },
                    ],
                },
                { type: 'heading', text: 'Campo armónico menor natural' },
                {
                    type: 'table',
                    headers: ['', 'I', 'II', 'bIII', 'IV', 'V', 'bVI', 'bVII'],
                    rows: [
                        ['**Tríadas**', 'Am', 'B°', 'C', 'Dm', 'Em', 'F', 'G'],
                        ['**Tétradas**', 'Am7', 'Bm7(b5)', 'CMaj7', 'Dm7', 'Em7', 'FMaj7', 'G7'],
                    ],
                    caption: 'Los grados se cifran respecto a la tónica menor: por eso el III, el VI y el VII llevan bemol.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Mismos acordes, otra tónica',
                    text: 'Son los mismos siete acordes que el campo de Do mayor, empezando por Am. Lo que cambia es el centro: aquí el reposo está en Am, y el V es **menor** (Em7), así que no tiene tritono ni la fuerza de un dominante. Eso lo resuelve la escala menor armónica.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada escala menor natural',
                    items: [
                        { root: 'E', scale: 'naturalMinor' }, { root: 'B', scale: 'naturalMinor' }, { root: 'D', scale: 'naturalMinor' },
                        { root: 'G', scale: 'naturalMinor' }, { root: 'C', scale: 'naturalMinor' }, { root: 'F#', scale: 'naturalMinor' },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'degreeChord',
                    title: 'Escribe el acorde (tétrada) de cada grado en menor natural',
                    items: [
                        { key: 'E', scale: 'naturalMinor', degree: 3 }, { key: 'E', scale: 'naturalMinor', degree: 7 },
                        { key: 'D', scale: 'naturalMinor', degree: 2 }, { key: 'D', scale: 'naturalMinor', degree: 6 },
                        { key: 'B', scale: 'naturalMinor', degree: 4 }, { key: 'G', scale: 'naturalMinor', degree: 5 },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '4-harmonic-minor',
            title: 'La menor armónica',
            summary: 'El séptimo grado ascendido, su sonido "árabe" y el dominante en menor.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Es una escala artificial: no existe una menor armónica sin alteraciones accidentales. La diferencia con la natural es el **séptimo grado ascendido medio tono**, que crea entre el 6º y el 7º grado una distancia de **tono y medio**. Esa distancia le da su sonido característico, de estilo "árabe".',
                },
                {
                    type: 'noteRow',
                    notes: ['Mi', 'Fa#', 'Sol', 'La', 'Si', 'Do', 'Re#', 'Mi'],
                    steps: ['T', 'S', 'T', 'T', 'S', 'T½', 'S'],
                    highlight: [5, 6],
                    caption: 'Tono – semitono – tono – tono – semitono – tono y medio – semitono. Fórmula: T – 2 – b3 – 4 – 5 – b6 – 7.',
                },
                {
                    type: 'staff',
                    groups: ['E4', 'F#4', 'G4', 'A4', 'B4', 'C5', 'D#5', 'E5'].map(p => ({ pitches: [p] })),
                    caption: 'Mi menor armónica.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo armarla',
                    text: 'Escribe la menor natural y sube medio tono el 7º grado con la alteración que corresponda. En estas escalas puede haber **alteraciones mezcladas**: sostenidos y dobles sostenidos (Sol# menor armónica lleva Fa𝄪), o bemoles y sostenidos.',
                },
                {
                    type: 'fretboard',
                    caption: 'La menor armónica: fíjate en el salto de tono y medio entre el b6 y el 7.',
                    items: [
                        { root: 'A', scale: 'harmonicMinor', from: 4 },
                        { root: 'A', scale: 'harmonicMinor', from: 7 },
                        { root: 'A', scale: 'harmonicMinor', from: 9 },
                        { root: 'A', scale: 'harmonicMinor', from: 12 },
                    ],
                },
                { type: 'heading', text: 'Campo armónico menor armónico' },
                {
                    type: 'table',
                    headers: ['', 'I', 'II', 'bIII', 'IV', 'V', 'bVI', 'VII'],
                    rows: [
                        ['**Tríadas**', 'Am', 'B°', 'C+', 'Dm', 'E', 'F', 'G#°'],
                        ['**Tétradas**', 'AmMaj7', 'Bm7(b5)', 'CMaj7(#5)', 'Dm7', 'E7', 'FMaj7', 'G#°7'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Por qué existe',
                    text: 'Al subir el 7º grado, el **V se convierte en dominante** (E7, con el tritono Sol#–Re) y el VII en un disminuido con séptima disminuida. Así la tonalidad menor gana una cadencia **V7 – Im** tan fuerte como la del modo mayor.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'V menor (natural) frente a V7 (armónica)', bars: [{ c: 'Em7', d: 'Vm7' }, { c: 'Am7', d: 'Im7' }, { c: 'E7', d: 'V7' }, { c: 'Am7', d: 'Im7' }] },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada escala menor armónica',
                    items: [
                        { root: 'A', scale: 'harmonicMinor' }, { root: 'E', scale: 'harmonicMinor' }, { root: 'D', scale: 'harmonicMinor' },
                        { root: 'C', scale: 'harmonicMinor' }, { root: 'B', scale: 'harmonicMinor' }, { root: 'G#', scale: 'harmonicMinor' },
                    ],
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '4-arpeggios',
            title: 'Arpegios con séptima',
            summary: 'Los arpegios Maj7, 7, m7 y disminuido en el mástil.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Un **arpegio** son las notas de un acorde tocadas una a una. Con los arpegios de las tétradas puedes improvisar "sobre el acorde": cada nota que tocas es una nota del acorde. Aprende sus posiciones igual que las de las escalas, diciendo el grado de cada nota.',
                },
                {
                    type: 'fretboard',
                    caption: '**Mayor séptima** (CMaj7): T – 3 – 5 – 7.',
                    items: [
                        { root: 'C', chord: 'maj7', from: 2 }, { root: 'C', chord: 'maj7', from: 5 }, { root: 'C', chord: 'maj7', from: 7 },
                        { root: 'C', chord: 'maj7', from: 9 }, { root: 'C', chord: 'maj7', from: 12 },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: '**Dominante** (C7): T – 3 – 5 – b7.',
                    items: [
                        { root: 'C', chord: '7', from: 2 }, { root: 'C', chord: '7', from: 5 }, { root: 'C', chord: '7', from: 7 },
                        { root: 'C', chord: '7', from: 9 }, { root: 'C', chord: '7', from: 12 },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: '**Menor séptima** (Cm7): T – b3 – 5 – b7.',
                    items: [
                        { root: 'C', chord: 'm7', from: 1 }, { root: 'C', chord: 'm7', from: 3 }, { root: 'C', chord: 'm7', from: 6 },
                        { root: 'C', chord: 'm7', from: 8 }, { root: 'C', chord: 'm7', from: 10 },
                    ],
                },
                { type: 'heading', text: 'El arpegio disminuido' },
                {
                    type: 'text',
                    text: 'Su fórmula es **T – b3 – b5 – bb7**: todas sus notas están a una tercera menor de la siguiente, así que el dibujo **se repite cada tres trastes**. Por eso basta con dos patrones, uno en una posición y otro que recorre el mástil en diagonal.',
                },
                {
                    type: 'fretboard',
                    caption: 'C°7 (Do, Mib, Solb, Sibb): el mismo dibujo vuelve a aparecer tres trastes más arriba.',
                    items: [
                        { root: 'C', chord: 'dim7', from: 1, span: 6 },
                        { root: 'C', chord: 'dim7', from: 7, span: 6 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Dónde usarlo',
                    text: 'Sobre acordes **disminuidos** y **semidisminuidos**, y sobre **dominantes** empezando **medio tono por encima** de la tónica: sobre G7, un Ab°7 da la 3, la 5, la b7 y la b9 del acorde.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa sobre un backing track usando solo las notas del arpegio de cada acorde.',
                    href: '/practice?mode=improvisation&trackId=new&key=C&tonality=major',
                    cta: 'Abrir improvisación',
                },
            ],
        },


        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '4-drop2',
            title: 'Voicings drop 2',
            summary: 'Tétradas de cuatro notas en cuerdas contiguas, en todas sus inversiones.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Una tétrada "cerrada" (C – E – G – B, todas seguidas) es casi imposible de tocar en la guitarra. Si a esa posición le **bajas una octava la segunda nota empezando por arriba**, obtienes un **drop 2**: cuatro notas en cuatro cuerdas seguidas, cómodo y con un sonido equilibrado. Es el voicing más usado en el jazz y el pop sofisticado.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4', 'G4', 'B4'], label: 'Cerrado' },
                        { pitches: ['G3', 'C4', 'E4', 'B4'], label: 'Drop 2', bar: true },
                    ],
                    caption: 'El Sol (segunda nota desde arriba) baja una octava.',
                    playable: true,
                },
                {
                    type: 'chords',
                    caption: '**Cuerdas 1-4**: los cinco tipos de tétrada sobre Do con la tónica en el bajo. Cada uno cambia solo una o dos notas respecto al anterior.',
                    items: [
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [null, null, 10, 12, 12, 12] },
                        { name: 'C7', root: 'C', chord: '7', frets: [null, null, 10, 12, 11, 12] },
                        { name: 'Cm7', root: 'C', chord: 'm7', frets: [null, null, 10, 12, 11, 11] },
                        { name: 'Cm7(b5)', root: 'C', chord: 'm7b5', frets: [null, null, 10, 11, 11, 11] },
                    ],
                },
                {
                    type: 'chords',
                    caption: '**Cuerdas 2-5**: el mismo orden. Los conoces de los acordes con séptima del Nivel II.',
                    items: [
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [null, 3, 5, 4, 5, null] },
                        { name: 'C7', root: 'C', chord: '7', frets: [null, 3, 5, 3, 5, null] },
                        { name: 'Cm7', root: 'C', chord: 'm7', frets: [null, 3, 5, 3, 4, null] },
                        { name: 'Cm7(b5)', root: 'C', chord: 'm7b5', frets: [null, 3, 4, 3, 4, null] },
                        { name: 'C°7', root: 'C', chord: 'dim7', frets: [null, 3, 4, 2, 4, null] },
                    ],
                },
                { type: 'heading', text: 'Las cuatro inversiones' },
                {
                    type: 'chords',
                    caption: 'CMaj7 drop 2 en las cuerdas 1-4, con la 3ª, la 5ª, la 7ª y la tónica en el bajo. Sube por el mástil enlazándolas.',
                    items: [
                        { name: 'CMaj7/E', root: 'C', chord: 'maj7', frets: [null, null, 2, 4, 1, 3] },
                        { name: 'CMaj7/G', root: 'C', chord: 'maj7', frets: [null, null, 5, 5, 5, 7] },
                        { name: 'CMaj7/B', root: 'C', chord: 'maj7', frets: [null, null, 9, 9, 8, 8] },
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [null, null, 10, 12, 12, 12] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Cómo usarlos',
                    text: 'Toca un II – V – I (Dm7 – G7 – CMaj7) en drop 2 sin mover la mano más de dos trastes: elige para cada acorde la inversión más cercana a la anterior. Es la conducción de voces del Nivel III llevada a cuatro notas.',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '4-secondary-dominants',
            title: 'Dominantes secundarios y sustitutos tritonales',
            summary: 'Dominantes que apuntan a otros grados del campo armónico, y sus sustitutos.',
            minutes: 14,
            blocks: [
                {
                    type: 'text',
                    text: 'Dos ideas de partida: los dominantes son siempre **mayores con séptima menor** y empujan a resolver en el acorde que está una **quinta justa abajo** (o cuarta justa arriba) por la fuerza de su tritono. Y si generan una tensión que necesita resolverse, podemos usarlos para potenciar la llegada a **cualquier grado** del campo armónico, no solo a la tónica.',
                },
                {
                    type: 'text',
                    text: 'Un **dominante secundario** se cifra como "V del grado de resolución": por ejemplo **V/II**. En Do mayor, A7 es el V/II porque resuelve en Dm7.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['A4', 'C#5', 'E5', 'G5'], label: 'A7 · V/II' },
                        { pitches: ['D4', 'F4', 'A4', 'C5'], label: 'Dm7 · IIm7', bar: true },
                    ],
                    playable: true,
                },
                {
                    type: 'list',
                    items: [
                        'No es **diatónico**: tiene notas que no pertenecen al campo armónico (el Do# en Do mayor).',
                        'Se reconoce porque está una **quinta justa por encima** del acorde al que resuelve. En el análisis se le pone una **flecha** hacia ese acorde.',
                        'El dominante principal mueve la cadencia hacia la tónica; los secundarios generan movimientos "cadenciales" hacia otros grados que se oyen, pero **no se analizan como cadencias**: cadencias son solo las combinaciones de las tres funciones principales o de sus sustitutas.',
                        'El único acorde sin dominante secundario es el **disminuido con séptima disminuida**: el tritono del dominante no tiene resolución en su quinta disminuida.',
                    ],
                },
                {
                    type: 'table',
                    headers: ['Campo armónico mayor', 'Campo armónico menor'],
                    rows: [
                        ['V/IIm7 · V/IIIm7 · V/IVMaj7 · V/V7 · V/VIm7', 'V/bIIIMaj7 · V/IVm7 · V/V7 · V/bVIMaj7 · V/bVII7'],
                    ],
                    caption: 'Dominantes secundarios posibles en cada campo armónico.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Un dominante secundario en *Love of My Life* (Queen), en Fa mayor: **A7** es el **V/VI** porque resuelve en Dm. El F#dim es un acorde disminuido de paso que se verá más adelante.',
                    sections: [
                        { bars: [
                            { c: 'Dm', d: 'VIm' }, { c: 'Am', d: 'IIIm' }, { c: 'Bb', d: 'IV' }, { c: ['F', 'Gm7', 'F', 'A7'], d: ['I', 'IIm7', 'I', 'V/VI'] },
                            { c: 'Dm', d: 'VIm' }, { c: 'Am', d: 'IIIm' }, { c: ['Am/F#', 'F#dim'], d: ['IIIm', ''] }, { c: 'Gm7', d: 'IIm7' },
                            { c: ['C', 'Bb', 'C7'], d: ['V', 'IV', 'V'] }, { c: 'F', d: 'I' },
                        ] },
                    ],
                },

                { type: 'heading', text: 'Sustitutos tritonales' },
                {
                    type: 'text',
                    text: 'También llamados **dominantes sustitutos**: son acordes dominantes que se usan en lugar del dominante principal o de los secundarios, situados **medio tono por encima** del acorde al que resuelven. G7 tiene el tritono Si–Fa, que resuelve en Do–Mi. Pero la 3ª y la 7ª de **Db7** forman el mismo tritono (Fa–Dob, y Dob es Si por enarmonía), así que Db7 puede cumplir la misma función.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G4', 'B4', 'D5', 'F5'], label: 'G7' }, { pitches: ['C5', 'E5', 'G5'], label: 'C' },
                        { pitches: ['Db4', 'F4', 'Ab4', 'Cb5'], label: 'Db7', bar: true }, { pitches: ['C4', 'E4', 'G4'], label: 'C' },
                    ],
                    caption: 'El tritono del sustituto está invertido respecto al de G7, pero la fuerza de resolución es la misma.',
                    playable: true,
                },
                {
                    type: 'text',
                    text: 'El que resuelve en la tónica es el **sustituto tritonal principal**; los que resuelven en otros grados, **secundarios**. Se cifran como "susV del grado de resolución" (por ejemplo **susV/I**) y en el análisis se marcan con una **flecha punteada**. Todos los grados admiten sustituto tritonal, salvo el VII semidisminuido en mayor y el II semidisminuido en menor.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'A · Dominante principal', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'Bm7', d: 'IIIm7' }, { c: 'Am7', d: 'VIm7' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'B · Sustituto tritonal principal', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'Bm7', d: 'IIIm7' }, { c: 'Am7', d: 'VIm7' }, { c: 'Db7', d: 'susV/I' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'C · Dominante secundario y principal', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'B7', d: 'V/VI' }, { c: 'Am7', d: 'VIm7' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'D · Sustitutos secundario y principal', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'Bb7', d: 'susV/VI' }, { c: 'Am7', d: 'VIm7' }, { c: 'Db7', d: 'susV/I' }, { c: 'CMaj7', d: 'I' }] },
                    ],
                },

                { type: 'heading', text: 'Resolución deceptiva' },
                {
                    type: 'text',
                    text: 'Una resolución es **deceptiva** cuando el dominante no va al acorde donde debería resolver (una quinta abajo). Ya la vimos sin llamarla así: en las **cadencias de dominante rotas**, el V resuelve en el IIIm o el VIm del campo mayor, o en el bIII del menor. Hay otros casos (intercambio modal, modulaciones abruptas) que se verán más adelante.',
                },

                { type: 'heading', text: 'Análisis armónico' },
                {
                    type: 'list',
                    ordered: true,
                    items: [
                        'Coloca los **grados** del campo armónico (antes, averigua la tonalidad).',
                        'Pon **flechas** en los acordes dominantes: enteras si resuelven una quinta abajo, punteadas si resuelven medio tono abajo.',
                        'Repasa las flechas e identifica qué dominante es cada uno: secundario, sustituto principal o secundario…',
                        'Como último paso, analiza las **cadencias**.',
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'secondaryDominant',
                    title: 'Escribe el dominante secundario de cada grado',
                    items: [
                        { key: 'C', degree: 3 }, { key: 'E', degree: 2 }, { key: 'A', degree: 4 }, { key: 'Db', degree: 5 },
                        { key: 'G', degree: 2 }, { key: 'F#', degree: 6 }, { key: 'G', degree: 3 }, { key: 'F#', degree: 5 },
                        { key: 'A', degree: 5 }, { key: 'F', degree: 4 }, { key: 'Eb', degree: 3 }, { key: 'Bb', degree: 2 },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'analysis',
                    title: 'Analiza armónicamente cada acorde (escribe el grado, V/… o susV/…)',
                    items: [
                        { key: 'G', chords: ['Bm7', 'E7', 'Am7', 'D7'] },
                        { key: 'E', chords: ['AMaj7', 'G#m7', 'C#7', 'F#m7'] },
                        { key: 'D', chords: ['C#m7(b5)', 'C#7', 'Bm7', 'B7'] },
                        { key: 'A', chords: ['B7', 'E7', 'AMaj7', 'A7'] },
                        { key: 'F', chords: ['C7', 'F7', 'BbMaj7', 'Am7'] },
                        { key: 'F#', chords: ['G#m7', 'F#7', 'BMaj7', 'A#7'] },
                        { key: 'G', chords: ['F#m7(b5)', 'Bm7', 'B7', 'Em7'] },
                    ],
                },
            ],
        },

        // ── 5 ────────────────────────────────────────────────────────────────
        {
            id: '4-related-ii',
            title: 'IIm7 relativos',
            summary: 'El acorde menor que prepara a cualquier dominante.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Son **acordes menores con séptima menor** asociados a cualquier acorde dominante, situados **una cuarta justa por debajo** de él. Tienen función **subdominante** (como el IIm7 del campo mayor): sumados al dominante y a su resolución forman un movimiento **subdominante – dominante – tónica**, una cadencia compuesta "auditiva" que suaviza la fuerza del dominante.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'En Do mayor: C7 es el dominante secundario de FMaj7 y Gm7 su IIm7 relativo (además es el II grado de FMaj7). Db7 es el sustituto tritonal de FMaj7 y Dbm7 su IIm7 relativo, aunque no es el II de FMaj7.',
                    sections: [
                        { label: 'Con dominante secundario', bars: [{ c: 'Gm7', d: 'IIm7 rel.' }, { c: 'C7', d: 'V/IV' }, { c: 'FMaj7', d: 'IVMaj7' }] },
                        { label: 'Con sustituto tritonal', bars: [{ c: 'Dbm7', d: 'IIm7 rel.' }, { c: 'Gb7', d: 'susV/IV' }, { c: 'FMaj7', d: 'IVMaj7' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Definición precisa',
                    text: 'Como con los sustitutos tritonales el IIm7 relativo no es el II del acorde de resolución, la definición correcta es: **acorde menor con séptima menor asociado a cualquier dominante y situado una cuarta justa por debajo**. En ambos casos se genera el movimiento subdominante – dominante – tónica.',
                },
                { type: 'heading', text: 'Tipos de IIm7 relativos' },
                {
                    type: 'text',
                    text: '**Diatónicos**: son IIm7 relativos y además grados del campo armónico del tema. Se marcan con un corchete hasta el dominante al que se asocian, pero se analizan como grado diatónico. Están en el III, VI y VII del campo mayor, y en el IVm y Vm del menor.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Am7 es el IIm7 relativo de D7 (dominante secundario de G7) y a la vez el VIm7 de Do: tiene doble función.',
                    sections: [
                        { label: 'Sin IIm7 relativo', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'Dm7', d: 'IIm7' }, { c: 'D7', d: 'V/V' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'Con IIm7 relativo diatónico', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'Dm7', d: 'IIm7' }, { c: 'Am7', d: 'VIm7' }, { c: 'D7', d: 'V/V' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'text',
                    text: '**No diatónicos**: asociados a dominantes que no pueden ser grados del campo armónico, como los sustitutos tritonales.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Sin IIm7 relativo · La menor', bars: [{ c: 'Am7', d: 'Im7' }, { c: 'Dm7', d: 'IVm7' }, { c: 'Db7', d: 'susV/bIII' }, { c: 'CMaj7', d: 'bIIIMaj7' }, { c: 'Am7', d: 'Im7' }] },
                        { label: 'Con IIm7 relativo no diatónico', bars: [{ c: 'Am7', d: 'Im7' }, { c: 'Dm7', d: 'IVm7' }, { c: 'Abm7', d: 'IIm7 rel.' }, { c: 'Db7', d: 'susV/bIII' }, { c: 'CMaj7', d: 'bIIIMaj7' }, { c: 'Am7', d: 'Im7' }] },
                    ],
                },
                {
                    type: 'text',
                    text: '**Modales**: tienen una variante en su estructura, son **semidisminuidos** (menor con séptima menor y quinta disminuida).',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Sin IIm7 relativo · Sol mayor', bars: [{ c: 'GMaj7', d: 'I' }, { c: 'Am7', d: 'IIm7' }, { c: 'F#7', d: 'V/III' }, { c: 'Bm7', d: 'IIIm7' }, { c: 'GMaj7', d: 'I' }] },
                        { label: 'Con IIm7 relativo modal', bars: [{ c: 'GMaj7', d: 'I' }, { c: 'Am7', d: 'IIm7' }, { c: 'C#m7(b5)', d: 'IIm7(b5) rel.' }, { c: 'F#7', d: 'V/III' }, { c: 'Bm7', d: 'IIIm7' }, { c: 'GMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Un paso más en el análisis',
                    text: 'Después de las flechas de los dominantes, pon un **corchete** desde cada menor séptima (o semidisminuido) situado una cuarta justa por debajo de un dominante hasta ese dominante. Si el IIm7 relativo es diatónico, escribe también su grado. El método completo, con todos los pasos, está en el Nivel VIII.',
                },
            ],
        },

        // ── 6 ────────────────────────────────────────────────────────────────
        {
            id: '4-analysis-fly-me',
            title: 'Análisis: Fly Me to the Moon',
            summary: 'Dominantes secundarios y IIm7 relativos en un standard.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: '*Fly Me to the Moon* (Bart Howard) está en **Do mayor** y reúne casi todo lo visto en este nivel: un ciclo de quintas diatónico (VIm7 – IIm7 – V7 – I – IV – VIIm7(b5)) adornado con dominantes secundarios. Aquí tienes la armonía analizada; la melodía y la letra no se incluyen.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Campo armónico de Do mayor',
                    text: 'CMaj7 (I) · Dm7 (II) · Em7 (III) · FMaj7 (IV) · G7 (V) · Am7 (VI) · Bm7(b5) (VII). Lo que no esté aquí, búscalo entre los dominantes secundarios.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'A', bars: [
                            { c: 'Am7', d: 'VIm7' }, { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: ['CMaj7', 'C7'], d: ['I', 'V/IV'] },
                            { c: 'FMaj7', d: 'IV' }, { c: 'Bm7(b5)', d: 'VIIm7(b5)' }, { c: 'E7', d: 'V/VI' }, { c: ['Am7', 'A7'], d: ['VIm7', 'V/II'] },
                            { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }, { c: ['Em7', 'A7'], d: ['IIIm7', 'V/II'] },
                            { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }, { c: ['Bm7(b5)', 'E7'], d: ['VIIm7(b5)', 'V/VI'] },
                        ] },
                        { label: 'B', bars: [
                            { c: 'Am7', d: 'VIm7' }, { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: ['CMaj7', 'C7'], d: ['I', 'V/IV'] },
                            { c: 'FMaj7', d: 'IV' }, { c: 'Bm7(b5)', d: 'VIIm7(b5)' }, { c: 'E7', d: 'V/VI' }, { c: ['Am7', 'A7'], d: ['VIm7', 'V/II'] },
                            { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: 'Em7', d: 'IIIm7' }, { c: 'A7', d: 'V/II' },
                            { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: 'C6', d: 'I' }, { c: ['Bm7(b5)', 'E7'], d: ['VIIm7(b5)', 'V/VI'] },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**C7 → FMaj7**: el I se convierte en dominante (V/IV) añadiéndole la séptima menor. Es un recurso muy común para ir al IV.',
                        '**E7 → Am7** (V/VI) y **A7 → Dm7** (V/II): cada dominante secundario está una quinta justa por encima del acorde al que resuelve.',
                        '**Bm7(b5) – E7 – Am7** y **Em7 – A7 – Dm7**: el acorde anterior a cada dominante secundario está una cuarta justa por debajo de él. Son **IIm7 relativos diatónicos**: se marcan con corchete hasta el dominante pero se analizan con su grado (VII y III). El Bm7(b5), además, es modal (semidisminuido).',
                        'La sección A termina en **Bm7(b5) – E7**, que vuelve a llevar al Am7 del principio: el tema es un ciclo que se cierra sobre sí mismo.',
                        '**Dm7 – G7 – CMaj7** es una cadencia compuesta auténtica (IIm7 – V7 – I) y aparece varias veces.',
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'analysis',
                    title: 'Analiza estos fragmentos (en Do mayor)',
                    items: [
                        { key: 'C', chords: ['CMaj7', 'C7', 'FMaj7'] },
                        { key: 'C', chords: ['Bm7(b5)', 'E7', 'Am7', 'A7', 'Dm7'] },
                    ],
                },
            ],
        },

        // ── 7 ────────────────────────────────────────────────────────────────
        {
            id: '4-analysis-bunko',
            title: 'Análisis: Bunko',
            summary: 'Sustitutos tritonales, IIm7 relativos y disminuidos de paso.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: '*Bunko* (Lennie Niehaus) está en **Fa mayor**. Además de dominantes secundarios, tiene **sustitutos tritonales**, **IIm7 relativos** no diatónicos y acordes **disminuidos de paso**.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Campo armónico de Fa mayor',
                    text: 'FMaj7 (I) · Gm7 (II) · Am7 (III) · BbMaj7 (IV) · C7 (V) · Dm7 (VI) · Em7(b5) (VII).',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'A', bars: [
                            { c: ['F', 'A°'], d: ['I', 'dism. de paso'] }, { c: ['Gm7', 'C7(b9)'], d: ['IIm7', 'V7'] }, { c: ['F', 'Ab7'], d: ['I', 'susV/II'] }, { c: ['Gm7', 'C7(b9)'], d: ['IIm7', 'V7'] },
                            { c: ['Cm7', 'F7'], d: ['IIm7 rel.', 'V/IV'] }, { c: ['Bb', 'B°'], d: ['IV', 'dism. de paso'] }, { c: ['F', 'G7', 'C7'], d: ['I', 'V/V', 'V7'] }, { c: 'F', d: 'I' },
                        ] },
                        { label: 'B', bars: [
                            { c: 'Cm7', d: 'IIm7 rel.' }, { c: 'F7', d: 'V/IV' }, { c: 'Bb', d: 'IV' }, { c: 'Bb', d: 'IV' },
                            { c: 'Bbm7', d: 'IIm7 rel.' }, { c: 'Eb7', d: 'V/bIII' }, { c: 'Ab', d: 'bIII' }, { c: ['Gm7', 'C7'], d: ['IIm7', 'V7'] },
                        ] },
                        { label: 'A', bars: [
                            { c: ['F', 'A°'], d: ['I', 'dism. de paso'] }, { c: ['Gm7', 'C7(b9)'], d: ['IIm7', 'V7'] }, { c: ['F', 'Ab7'], d: ['I', 'susV/II'] }, { c: ['Gm7', 'C7(b9)'], d: ['IIm7', 'V7'] },
                            { c: ['Cm7', 'F7'], d: ['IIm7 rel.', 'V/IV'] }, { c: ['Bb', 'B°'], d: ['IV', 'dism. de paso'] }, { c: ['F', 'G7', 'C7'], d: ['I', 'V/V', 'V7'] }, { c: 'F', d: 'I' },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**Ab7 → Gm7**: está medio tono por encima del acorde al que resuelve, así que es el **sustituto tritonal del II** (susV/II). En el análisis, flecha punteada.',
                        '**Cm7 – F7 – Bb**: Cm7 está una cuarta justa por debajo de F7 y no pertenece a Fa mayor: es un **IIm7 relativo no diatónico** de F7, que a su vez es el V/IV.',
                        '**Bbm7 – Eb7 – Ab**: la misma fórmula hacia **Ab**, un bIII que no es del campo armónico (viene del modo menor; lo verás con el **intercambio modal**). Eb7 es su dominante y Bbm7 su IIm7 relativo.',
                        '**A°** y **B°** conectan por semitonos dos acordes del campo (F – A° – Gm7 y Bb – B° – F). Se llaman disminuidos de paso.',
                        '**G7 – C7 – F**: un dominante secundario del V (V/V) encadenado con el V principal.',
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'La b9 en los dominantes',
                    text: 'El C7 aparece como **C7(b9)**. Es habitual añadir la novena menor a un dominante, sobre todo cuando resuelve en un acorde **menor**. Para improvisar sobre él, prueba el arpegio disminuido medio tono por encima (Db°7) que viste en este nivel.',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '4-ear',
            title: 'Entrena el oído: menores y dominantes',
            summary: 'Las escalas menores y a qué grado va un dominante secundario.',
            minutes: 8,
            blocks: [
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Antes de empezar: mayor, menor natural y menor armónica sobre la misma tónica.',
                    items: [{ scale: 'major' }, { scale: 'naturalMinor' }, { scale: 'harmonicMinor' }],
                },
                { type: 'earQuiz', mode: 'scale', title: '¿Qué escala suena?', options: ['major', 'naturalMinor', 'harmonicMinor'], rounds: 8 },
                {
                    type: 'earQuiz',
                    mode: 'progression',
                    title: '¿Hacia qué grado va el dominante secundario?',
                    rounds: 8,
                    options: [
                        { label: 'V/II (→ IIm7)', chords: ['CMaj7', 'A7', 'Dm7'] },
                        { label: 'V/IV (→ IVMaj7)', chords: ['CMaj7', 'C7', 'FMaj7'] },
                        { label: 'V/V (→ V7)', chords: ['CMaj7', 'D7', 'G7'] },
                        { label: 'V/VI (→ VIm7)', chords: ['CMaj7', 'E7', 'Am7'] },
                    ],
                },
            ],
        },
    ],
};
