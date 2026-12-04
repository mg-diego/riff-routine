import type { Level } from '../types';

/**
 * Nivel IV — Menores, arpegios y dominantes. Written for the app: the natural
 * and harmonic minor, seventh arpeggios, drop 2 voicings, secondary dominants,
 * tritone substitutes and II–V chains, with two standards analysed (chords and
 * degrees only).
 */
export const level4: Level = {
    number: 4,
    title: 'Menores, arpegios y dominantes',
    summary: 'La tonalidad menor, los arpegios para tocar "dentro" del acorde y los dominantes que llevan la armonía fuera de la tonalidad y la traen de vuelta.',
    topics: ['Menor natural', 'Menor armónica', 'Arpegios', 'Drop 2', 'Dominantes secundarios', 'II–V'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '4-natural-minor',
            title: 'La escala menor natural',
            summary: 'El lado oscuro de la escala mayor: mismas notas, otro centro.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'Toca la escala de Do mayor, pero empieza y termina en **La**. Sin cambiar ni una nota, todo suena más triste. Eso es la **escala menor natural**: la escala mayor vista desde su **sexto grado**. A las dos tonalidades que comparten notas (Do mayor y La menor, Sol mayor y Mi menor…) se las llama **relativas**, y comparten armadura.',
                },
                {
                    type: 'noteRow',
                    notes: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'A'],
                    steps: ['T', 'S', 'T', 'T', 'S', 'T', 'T'],
                    highlight: [1, 2, 4, 5],
                    caption: 'La menor natural: los semitonos caen ahora entre los grados 2–3 y 5–6.',
                },
                { type: 'heading', text: 'Compararla con la mayor de su misma tónica' },
                {
                    type: 'text',
                    text: 'La otra forma de verla es frente a La **mayor**: la menor natural tiene **tres notas un semitono más bajas**, la 3ª, la 6ª y la 7ª. Fórmula: **T – 2 – b3 – 4 – 5 – b6 – b7**. Esa b3 es la que la hace menor; la b6 y la b7 le dan su tono melancólico.',
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'La mayor y La menor natural sobre el mismo bordón.',
                    items: [{ scale: 'major' }, { scale: 'naturalMinor' }],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Ya la conoces a medias',
                    text: 'La pentatónica menor (T – b3 – 4 – 5 – b7) es la menor natural **sin la 2ª y la b6**. Toca tu caja de pentatónica de La en el traste 5 y añade B (2ª) y F (b6): ya estás tocando la menor natural en esa posición.',
                },
                {
                    type: 'fretboard',
                    caption: 'La menor natural en tres posiciones.',
                    items: [
                        { root: 'A', scale: 'naturalMinor', from: 5 },
                        { root: 'A', scale: 'naturalMinor', from: 7 },
                        { root: 'A', scale: 'naturalMinor', from: 10 },
                    ],
                },
                { type: 'heading', text: 'Los acordes de la tonalidad menor' },
                {
                    type: 'text',
                    text: 'Como comparte notas con su relativa mayor, tiene los mismos siete acordes, pero ahora contados desde la tónica menor. Por eso varios grados llevan **b** delante: miden su distancia desde La, no desde Do.',
                },
                {
                    type: 'table',
                    headers: ['', 'I', 'II', 'bIII', 'IV', 'V', 'bVI', 'bVII'],
                    rows: [
                        ['**Tríadas**', 'Am', 'B°', 'C', 'Dm', 'Em', 'F', 'G'],
                        ['**Tétradas**', 'Am7', 'Bm7(b5)', 'CMaj7', 'Dm7', 'Em7', 'FMaj7', 'G7'],
                    ],
                    caption: 'Secuencia: menor, disminuido, mayor, menor, menor, mayor, mayor.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Dos progresiones muy del rock: Im – bVII – bVI – bVII (la de *All Along the Watchtower*) y Im – bVI – bIII – bVII (la de *Zombie*, de The Cranberries, en Mi menor).',
                    sections: [
                        { label: 'La menor', bars: [{ c: 'Am', d: 'Im' }, { c: 'G', d: 'bVII' }, { c: 'F', d: 'bVI' }, { c: 'G', d: 'bVII' }] },
                        { label: 'Mi menor', bars: [{ c: 'Em', d: 'Im' }, { c: 'C', d: 'bVI' }, { c: 'G', d: 'bIII' }, { c: 'D', d: 'bVII' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Le falta algo',
                    text: 'Escucha el V de la menor natural: es **menor** (Em). Sin tritono, no empuja hacia la tónica con la fuerza de un V7. En el rock eso no molesta (el bVII – Im tiene su propio carácter), pero en la música clásica y en el jazz se soluciona con la siguiente escala.',
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '4-harmonic-minor',
            title: 'La menor armónica',
            summary: 'Una sola nota cambiada para que la tonalidad menor tenga un dominante de verdad.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Para que el V de una tonalidad menor sea un acorde dominante necesita una 3ª mayor, y esa 3ª es el 7º grado de la escala. La solución: **subir medio tono el 7º grado** de la menor natural. Eso es la **menor armónica**, y se llama así porque nació para resolver un problema de armonía.',
                },
                {
                    type: 'noteRow',
                    notes: ['A', 'B', 'C', 'D', 'E', 'F', 'G#', 'A'],
                    steps: ['T', 'S', 'T', 'T', 'S', 'T½', 'S'],
                    highlight: [5, 6],
                    caption: 'Fórmula: T – 2 – b3 – 4 – 5 – b6 – 7. Entre F y G# queda un salto de tono y medio.',
                },
                {
                    type: 'text',
                    text: 'Ese salto de tono y medio entre la b6 y la 7 es lo que le da su sonido exótico, el de la guitarra neoclásica (Yngwie Malmsteen), parte del metal y, en uno de sus modos, del flamenco. La alteración nunca está en la armadura: se escribe cada vez como accidente.',
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Menor natural frente a menor armónica: solo cambia una nota.',
                    items: [{ scale: 'naturalMinor' }, { scale: 'harmonicMinor' }],
                },
                {
                    type: 'fretboard',
                    caption: 'La menor armónica: busca el salto de tres trastes entre F y G#.',
                    items: [
                        { root: 'A', scale: 'harmonicMinor', from: 4 },
                        { root: 'A', scale: 'harmonicMinor', from: 7 },
                        { root: 'A', scale: 'harmonicMinor', from: 12 },
                    ],
                },
                { type: 'heading', text: 'Qué cambia en los acordes' },
                {
                    type: 'table',
                    headers: ['', 'I', 'II', 'bIII', 'IV', 'V', 'bVI', 'VII'],
                    rows: [
                        ['**Tríadas**', 'Am', 'B°', 'C+', 'Dm', 'E', 'F', 'G#°'],
                        ['**Tétradas**', 'AmMaj7', 'Bm7(b5)', 'CMaj7(#5)', 'Dm7', 'E7', 'FMaj7', 'G#°7'],
                    ],
                    caption: 'Los acordes que contienen G# cambian. El más importante es el V: ahora es E7.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Compara: Em7 – Am7 (menor natural) y E7 – Am7 (armónica). El G# del E7 sube a A y la resolución se vuelve inevitable.',
                    sections: [
                        { bars: [{ c: 'Em7', d: 'Vm7' }, { c: 'Am7', d: 'Im7' }, { c: 'E7', d: 'V7' }, { c: 'Am7', d: 'Im7' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'En la práctica se mezclan',
                    text: 'Nadie escribe una canción "en menor armónica" de principio a fin. Lo normal es usar la menor natural y tomar de la armónica **solo el V7** (y a veces el VII°7) para las cadencias. Por eso, cuando improvises sobre un E7 en La menor, cambia F-G por F-G#: la escala armónica encaja justo ahí.',
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '4-arpeggios',
            title: 'Arpegios con séptima',
            summary: 'Las cuatro notas del acorde, una a una, en varias posiciones.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Un **arpegio** es un acorde desgranado: sus notas tocadas una detrás de otra. Para un improvisador es la herramienta más precisa que hay, porque cada nota es una nota del acorde y el cambio de armonía se oye en la melodía aunque no suene nadie acompañando.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Escalas para moverse, arpegios para apuntar',
                    text: 'Una escala te da todas las notas de la tonalidad; un arpegio, solo las importantes en ese compás. La mezcla clásica es tocar la escala y **caer en notas del arpegio en los tiempos fuertes** o al final de cada frase.',
                },
                {
                    type: 'fretboard',
                    caption: '**Maj7** (CMaj7): T – 3 – 5 – 7.',
                    items: [
                        { root: 'C', chord: 'maj7', from: 2 }, { root: 'C', chord: 'maj7', from: 5 }, { root: 'C', chord: 'maj7', from: 7 },
                        { root: 'C', chord: 'maj7', from: 9 }, { root: 'C', chord: 'maj7', from: 12 },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: '**7** (C7): como el anterior con la 7ª un traste más abajo.',
                    items: [
                        { root: 'C', chord: '7', from: 2 }, { root: 'C', chord: '7', from: 5 }, { root: 'C', chord: '7', from: 7 },
                        { root: 'C', chord: '7', from: 9 }, { root: 'C', chord: '7', from: 12 },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: '**m7** (Cm7): baja también la 3ª.',
                    items: [
                        { root: 'C', chord: 'm7', from: 1 }, { root: 'C', chord: 'm7', from: 3 }, { root: 'C', chord: 'm7', from: 6 },
                        { root: 'C', chord: 'm7', from: 8 }, { root: 'C', chord: 'm7', from: 10 },
                    ],
                },
                { type: 'heading', text: 'El arpegio disminuido' },
                {
                    type: 'text',
                    text: 'El °7 es un acorde **simétrico**: sus cuatro notas están separadas por terceras menores (3 semitonos), y la última vuelve a la primera con otra tercera menor. Consecuencia práctica: el dibujo **se repite cada tres trastes** y C°7, Eb°7, Gb°7 y A°7 son en realidad el mismo acorde con distinto bajo.',
                },
                {
                    type: 'fretboard',
                    caption: 'C°7 (C, Eb, Gb, Bbb): tres trastes más arriba aparece el mismo dibujo.',
                    items: [
                        { root: 'C', chord: 'dim7', from: 1, span: 6 },
                        { root: 'C', chord: 'dim7', from: 7, span: 6 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Un truco sobre dominantes',
                    text: 'Sobre un acorde dominante, toca el arpegio °7 que empieza **un semitono por encima** de su tónica. Sobre E7, F°7 (F, Ab, B, D) te da la b9, la 3, la 5 y la b7 del acorde: sonido de tensión instantáneo, muy usado en el jazz y en el metal neoclásico al resolver a menor.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa usando solo las notas del arpegio de cada acorde. Cuando lo domines, añade notas de la escala entre ellas.',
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
            title: 'Dominantes secundarios y sustitutos',
            summary: 'Darle a cualquier acorde de la tonalidad su propio V7 durante un instante.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Ya sabes que un V7 empuja hacia el acorde que está una **quinta justa por debajo** (D7 → G). Nada obliga a que ese destino sea la tónica: puedes poner delante de **cualquier acorde** de la tonalidad el dominante que le corresponde, y durante un momento ese acorde suena como si fuera el centro. Es como un foco que ilumina un acorde distinto cada vez.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'La receta',
                    text: '1) Elige el acorde al que quieres llegar. 2) Sube una 5ª justa desde su tónica. 3) Toca ahí un acorde **mayor con 7ª menor**. Se cifra como "V de…": el dominante que lleva a Dm7 es **V/II**.',
                },
                {
                    type: 'table',
                    headers: ['Destino (en Do)', 'Su dominante', 'Cifrado', 'Nota que no es de Do'],
                    rows: [
                        ['Dm7 (II)', 'A7', 'V/II', 'C#'],
                        ['Em7 (III)', 'B7', 'V/III', 'D#'],
                        ['FMaj7 (IV)', 'C7', 'V/IV', 'Bb'],
                        ['G7 (V)', 'D7', 'V/V', 'F#'],
                        ['Am7 (VI)', 'E7', 'V/VI', 'G#'],
                    ],
                    caption: 'El VII (Bm7(b5)) no suele recibir dominante secundario: un acorde disminuido no se siente como un destino.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Escucha cómo cada dominante "anuncia" el acorde siguiente.',
                    sections: [
                        { label: 'Sin dominantes secundarios', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'Am7', d: 'VIm7' }, { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }] },
                        { label: 'Con ellos', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'E7', d: 'V/VI' }, { c: 'Am7', d: 'VIm7' }, { c: 'A7', d: 'V/II' }, { c: 'Dm7', d: 'IIm7' }, { c: 'D7', d: 'V/V' }, { c: 'G7', d: 'V7' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Qué tocar encima',
                    text: 'Sobre un dominante secundario, la escala de la tonalidad funciona casi entera: solo hay que cambiar **una nota**, la de la última columna de la tabla. Sobre E7 en Do, toca la escala de Do con G# en lugar de G (de hecho, es un modo de La menor armónica). Esa nota es la 3ª del dominante: apóyate en ella.',
                },
                { type: 'heading', text: 'Dominantes en cadena' },
                {
                    type: 'text',
                    text: 'Un dominante secundario puede resolver en **otro dominante** en lugar de en el acorde esperado: E7 → A7 → D7 → G7 → C. Cada uno es el V del siguiente. Es la base del ragtime y de muchos standards, y la forma más rápida de dar movimiento a una progresión estática.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [{ label: 'Ciclo de dominantes', bars: [{ c: 'E7', d: 'V/VI' }, { c: 'A7', d: 'V/II' }, { c: 'D7', d: 'V/V' }, { c: 'G7', d: 'V7' }, { c: 'C6', d: 'I' }] }],
                },
                { type: 'heading', text: 'El sustituto tritonal' },
                {
                    type: 'text',
                    text: 'Lo que hace funcionar a G7 es el tritono entre su 3ª (B) y su 7ª (F). Ahora mira **Db7**: su 3ª es F y su 7ª es Cb, que suena igual que B. **Es el mismo tritono**, con las notas intercambiadas. Por eso Db7 puede sustituir a G7 y resolver igualmente en C, pero llegando por semitono desde arriba en el bajo (Db → C).',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G3', 'B3', 'D4', 'F4'], label: 'G7' }, { pitches: ['C4', 'E4', 'G4'], label: 'C' },
                        { pitches: ['Db4', 'F4', 'Ab4', 'Cb5'], label: 'Db7', bar: true }, { pitches: ['C4', 'E4', 'G4'], label: 'C' },
                    ],
                    caption: 'Dos dominantes, un mismo tritono (B/Cb y F).',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo encontrarlo',
                    text: 'El sustituto tritonal de un dominante está a un **tritono** de él (3 tonos), o, pensando en el destino, **un semitono por encima** del acorde al que resuelve. Se cifra **subV** o **susV** (susV/I = Db7 en Do). Funciona igual con los secundarios: en lugar de A7 → Dm7, Eb7 → Dm7.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'El mismo II – V – I con el V normal y con el sustituto. El bajo baja por semitonos: D – Db – C.',
                    sections: [
                        { label: 'Con V7', bars: [{ c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'Con susV', bars: [{ c: 'Dm7', d: 'IIm7' }, { c: 'Db7', d: 'susV/I' }, { c: 'CMaj7', d: 'I' }, { c: 'CMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Cuando el dominante no resuelve donde toca',
                    text: 'Si un dominante va a parar a un acorde distinto del esperado, se habla de **resolución deceptiva** (de engaño). Ya conoces la más común, V7 – VIm, de las cadencias rotas. Oír cuándo un dominante "miente" es clave para analizar temas: no todo acorde 7 resuelve donde dice su nombre.',
                },
            ],
        },

        // ── 5 ────────────────────────────────────────────────────────────────
        {
            id: '4-related-ii',
            title: 'El II – V hacia cualquier acorde',
            summary: 'Preparar cada dominante con su propio acorde menor, en mayor y en menor.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'En el Nivel III viste que el V7 rara vez llega solo: suele ir precedido del IIm7 (Dm7 – G7 – C). Pues bien, cualquier dominante secundario puede llevar también **su propio IIm7**: el acorde menor séptima que está **una 4ª justa por debajo** de él (o una 5ª por encima, que en la guitarra es lo mismo). A este acorde se le llama **IIm7 relativo** del dominante.',
                },
                {
                    type: 'table',
                    headers: ['Destino (en Do)', 'Dominante', 'Con su II – V'],
                    rows: [
                        ['Dm7', 'A7', '**Em7** – A7 – Dm7'],
                        ['FMaj7', 'C7', '**Gm7** – C7 – FMaj7'],
                        ['G7', 'D7', '**Am7** – D7 – G7'],
                        ['Am7', 'E7', '**Bm7(b5)** – E7 – Am7'],
                    ],
                    caption: 'Algunos ya son acordes de la tonalidad (Em7, Am7) y otros no (Gm7): da igual, la función es la misma.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Cada acorde importante tiene su pequeño II – V delante. Así suenan muchos standards.',
                    sections: [
                        { label: 'Do mayor', bars: [
                            { c: 'CMaj7', d: 'I' }, { c: ['Gm7', 'C7'], d: ['IIm7 rel.', 'V/IV'] }, { c: 'FMaj7', d: 'IV' }, { c: ['Em7', 'A7'], d: ['IIIm7', 'V/II'] },
                            { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }, { c: 'CMaj7', d: 'I' },
                        ] },
                    ],
                },
                { type: 'heading', text: 'El II – V menor' },
                {
                    type: 'text',
                    text: 'Cuando el destino es un acorde **menor**, el II se toca **semidisminuido** y el dominante suele llevar **b9**: **IIm7(b5) – V7(b9) – Im**. Salen directamente de la menor armónica: son sus grados II y V. Es el sonido de los temas de jazz en menor y de muchísimas baladas.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'II – V – I en La menor', bars: [{ c: 'Bm7(b5)', d: 'IIm7(b5)' }, { c: 'E7(b9)', d: 'V7' }, { c: 'Am7', d: 'Im7' }, { c: 'Am7', d: 'Im7' }] },
                        { label: 'Y hacia el VI de Do mayor', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'Bm7(b5)', d: 'VIIm7(b5)' }, { c: 'E7(b9)', d: 'V/VI' }, { c: 'Am7', d: 'VIm7' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Un recurso para tus canciones',
                    text: 'Si una progresión se te queda corta, toma el acorde al que más quieras llegar y ponle delante su II – V. Por ejemplo, para ir de C a F: C | Gm7 C7 | F. El cambio es pequeño y el resultado suena mucho más elaborado.',
                },
            ],
        },

        // ── 6 ────────────────────────────────────────────────────────────────
        {
            id: '4-analysis-all-of-me',
            title: 'Análisis: All of Me',
            summary: 'Un standard construido casi entero con dominantes secundarios.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: '*All of Me* (Gerald Marks y Seymour Simons, 1931) es uno de los temas más tocados en jams de jazz, y una lección práctica de dominantes secundarios: de sus 32 compases, más de la mitad son acordes 7 que no pertenecen a la tonalidad. Está en **Do mayor**. Aquí solo tienes la progresión, en su versión más habitual.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'A', bars: [
                            { c: 'C6', d: 'I' }, { c: 'C6', d: 'I' }, { c: 'E7', d: 'V/VI' }, { c: 'E7', d: 'V/VI' },
                            { c: 'A7', d: 'V/II' }, { c: 'A7', d: 'V/II' }, { c: 'Dm7', d: 'IIm7' }, { c: 'Dm7', d: 'IIm7' },
                            { c: 'E7', d: 'V/VI' }, { c: 'E7', d: 'V/VI' }, { c: 'Am7', d: 'VIm7' }, { c: 'Am7', d: 'VIm7' },
                            { c: 'D7', d: 'V/V' }, { c: 'D7', d: 'V/V' }, { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' },
                        ] },
                        { label: 'B', bars: [
                            { c: 'C6', d: 'I' }, { c: 'C6', d: 'I' }, { c: 'E7', d: 'V/VI' }, { c: 'E7', d: 'V/VI' },
                            { c: 'A7', d: 'V/II' }, { c: 'A7', d: 'V/II' }, { c: 'Dm7', d: 'IIm7' }, { c: 'Dm7', d: 'IIm7' },
                            { c: 'F6', d: 'IV' }, { c: 'Fm6', d: 'IVm' }, { c: 'Em7', d: 'IIIm7' }, { c: 'A7', d: 'V/II' },
                            { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: 'C6', d: 'I' }, { c: ['Dm7', 'G7'], d: ['IIm7', 'V7'] },
                        ] },
                    ],
                },
                { type: 'heading', text: 'Qué está pasando' },
                {
                    type: 'list',
                    items: [
                        '**E7 → A7 → Dm7** (compases 3–7): una cadena de dominantes. E7 es el V de Am, pero en lugar de ir a Am salta a A7, que a su vez es el V de Dm. El oído espera un acorde y recibe otro dominante: por eso el tema tiene tanto empuje.',
                        '**E7 → Am7** (compases 9–12): ahora sí, el V/VI resuelve donde debe. La misma idea que antes, con otro final.',
                        '**D7 → Dm7 – G7**: D7 es el V/V, pero antes de llegar a G7 pasa por Dm7. Es un truco frecuente: el dominante secundario se convierte en el II del II – V siguiente, y la única nota que cambia es F# → F.',
                        '**F6 – Fm6 – C** (compases 25–27): el IV pasa a menor antes de volver a la tónica. Es el IV menor prestado que viste en las cadencias.',
                        '**Em7 – A7 – Dm7**: un II – V hacia Dm7. Em7 es a la vez el III de Do y el IIm7 relativo de A7.',
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Para tocarlo',
                    text: 'Comping con tres notas (shells, Nivel III) y fíjate en las notas guía: la 3ª de E7 es G#, la de A7 es C#, la de D7 es F#. Si al improvisar subrayas esas tres notas en su compás, el tema se oye aunque toques solo.',
                },
                {
                    type: 'practice',
                    text: 'Pásalo por el panel de armonización para escuchar cada cambio con su función.',
                    href: '/practice?mode=harmonization',
                    cta: 'Abrir armonización',
                },
            ],
        },

        // ── 7 ────────────────────────────────────────────────────────────────
        {
            id: '4-analysis-autumn-leaves',
            title: 'Análisis: Autumn Leaves',
            summary: 'II – V mayores y menores encadenados por todo un ciclo de cuartas.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: '*Autumn Leaves* (Joseph Kosma, 1945, original francés *Les feuilles mortes*) suele ser el primer standard que estudia un guitarrista de jazz. Está en **Sol menor**, y su relativa, **Sib mayor**, aparece todo el rato. Con lo visto en este nivel puedes entender la progresión entera.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'La primera parte (se toca dos veces) y el comienzo de la segunda.',
                    sections: [
                        { label: 'A', bars: [
                            { c: 'Cm7', d: 'IVm7' }, { c: 'F7', d: 'bVII7' }, { c: 'BbMaj7', d: 'bIIIMaj7' }, { c: 'EbMaj7', d: 'bVIMaj7' },
                            { c: 'Am7(b5)', d: 'IIm7(b5)' }, { c: 'D7', d: 'V7' }, { c: 'Gm6', d: 'Im6' }, { c: 'Gm6', d: 'Im6' },
                        ] },
                        { label: 'B (inicio)', bars: [
                            { c: 'Am7(b5)', d: 'IIm7(b5)' }, { c: 'D7', d: 'V7' }, { c: 'Gm6', d: 'Im6' }, { c: 'Gm6', d: 'Im6' },
                            { c: 'Cm7', d: 'IVm7' }, { c: 'F7', d: 'bVII7' }, { c: 'BbMaj7', d: 'bIIIMaj7' }, { c: 'EbMaj7', d: 'bVIMaj7' },
                        ] },
                    ],
                },
                { type: 'heading', text: 'Dos tonalidades, una sola armadura' },
                {
                    type: 'list',
                    items: [
                        '**Cm7 – F7 – BbMaj7**: un II – V – I en **Sib mayor**, la relativa. Visto desde Sol menor son el IVm7, el bVII7 y el bIIIMaj7.',
                        '**Am7(b5) – D7 – Gm6**: un II – V – I **menor** en **Sol menor**. El D7 viene de la menor armónica (lleva F#, que no está en la armadura).',
                        '**EbMaj7** hace de bisagra: es el IV de Sib y a la vez el bVI de Sol menor. De él se pasa a Am7(b5) con el único salto de tritono del recorrido.',
                        'Si lees las tónicas en orden (C, F, Bb, Eb, A, D, G) cada una está una **4ª por encima** de la anterior (justa en todos los casos menos Eb → A, el tritono de la escala). El tema recorre **los siete grados de Sol menor** en ciclo de cuartas: por eso suena tan natural.',
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'El resto del tema',
                    text: 'Hacia el final aparecen más II – V encadenados que bajan de tono en tono antes de volver a Sol menor. Con lo que sabes, analízalos tú: busca cada dominante, mira adónde resuelve y qué acorde menor lo prepara.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Para improvisar',
                    text: 'En los cuatro primeros compases sirve la escala de Sib mayor (o Sol menor natural, que es la misma); en Am7(b5) – D7, cambia F por **F#**: Sol menor armónica. Con solo esa nota de diferencia ya suenas "dentro" de todo el tema.',
                },
                {
                    type: 'practice',
                    text: 'Practica la improvisación sobre una base en Sol menor alternando las dos escalas.',
                    href: '/practice?mode=improvisation&trackId=new&key=G&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },
    ],
};
