import type { Level } from '../types';

/**
 * Nivel III — La escala mayor y la armonía tonal. Written for the app: the
 * major scale and key signatures, the chords of a key, functions, cadences,
 * guide tones and tensions. Positions are computed by the engine; progressions
 * show chords and degrees only.
 */
export const level3: Level = {
    number: 3,
    title: 'Escala mayor y armonía tonal',
    summary: 'La escala que sirve de regla para medirlo todo, los siete acordes que salen de ella, qué papel juega cada uno y cómo se encadenan.',
    topics: ['La escala mayor', 'Acordes de la tonalidad', 'Funciones', 'Cadencias', 'Notas guía', 'Tensiones'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '3-major-scale',
            title: 'La escala mayor',
            summary: 'Un patrón de tonos y semitonos que, aplicado desde cualquier nota, da las doce tonalidades mayores.',
            minutes: 11,
            blocks: [
                {
                    type: 'text',
                    text: 'Toca la 5ª cuerda al aire y luego los trastes **2, 4, 5, 7, 9, 11 y 12**. Acabas de tocar la escala de La mayor, el famoso do-re-mi-fa-sol-la-si-do pero empezando en La. Lo que la hace sonar "mayor" no son las notas concretas sino **las distancias** entre ellas, y esas distancias son siempre las mismas.',
                },
                { type: 'heading', text: 'El patrón' },
                {
                    type: 'noteRow',
                    notes: ['A', 'B', 'C#', 'D', 'E', 'F#', 'G#', 'A'],
                    steps: ['T', 'T', 'S', 'T', 'T', 'T', 'S'],
                    highlight: [2, 3, 6, 7],
                    caption: 'Tono, tono, semitono, tono, tono, tono, semitono. Los semitonos caen entre los grados 3–4 y 7–8.',
                },
                {
                    type: 'text',
                    text: 'Si sabes este patrón puedes construir la escala mayor desde cualquier nota con dos condiciones: **usar cada letra una sola vez** (A B C D E F G, sin saltarte ni repetir ninguna) y ajustar con sostenidos o bemoles hasta que las distancias encajen. Por eso en La mayor aparece C# y no Db: ya hay una D en la escala.',
                },
                {
                    type: 'staff',
                    groups: ['D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5'].map(p => ({ pitches: [p] })),
                    caption: 'Re mayor: dos sostenidos, F# y C#.',
                    playable: true,
                },
                {
                    type: 'staff',
                    groups: ['Bb3', 'C4', 'D4', 'Eb4', 'F4', 'G4', 'A4', 'Bb4'].map(p => ({ pitches: [p] })),
                    caption: 'Sib mayor: dos bemoles, Bb y Eb. Una escala mayor lleva sostenidos o bemoles, nunca las dos cosas.',
                    playable: true,
                },
                { type: 'heading', text: 'Grados' },
                {
                    type: 'text',
                    text: 'Cada nota de la escala es un **grado** y se numera del 1 al 7 (en números romanos cuando hablamos de acordes: I, II, III…). Tres tienen nombre propio porque sostienen la armonía: el **I** es la **tónica**, el **IV** la **subdominante** y el **V** la **dominante**. Volverán en cuanto hablemos de acordes.',
                },
                { type: 'heading', text: 'Armaduras' },
                {
                    type: 'text',
                    text: 'Para no escribir las alteraciones en cada nota, se ponen una sola vez al principio del pentagrama: es la **armadura**. Si vas subiendo de quinta en quinta desde C (C → G → D → A…), cada tonalidad añade un sostenido a la anterior; si vas bajando de quinta en quinta (C → F → Bb → Eb…), añade un bemol. A esa rueda se la llama **círculo de quintas**.',
                },
                {
                    type: 'table',
                    headers: ['Tonalidad', 'Armadura', '', 'Tonalidad', 'Armadura'],
                    rows: [
                        ['**G**', 'F#', '', '**F**', 'Bb'],
                        ['**D**', 'F# C#', '', '**Bb**', 'Bb Eb'],
                        ['**A**', 'F# C# G#', '', '**Eb**', 'Bb Eb Ab'],
                        ['**E**', 'F# C# G# D#', '', '**Ab**', 'Bb Eb Ab Db'],
                        ['**B**', 'F# C# G# D# A#', '', '**Db**', 'Bb Eb Ab Db Gb'],
                        ['**F#**', '… + E#', '', '**Gb**', '… + Cb'],
                        ['**C#**', '… + B#', '', '**Cb**', '… + Fb'],
                    ],
                    caption: 'C no lleva ninguna. Las tres últimas filas son enarmónicas entre sí (F# = Gb, C# = Db, B = Cb), así que en la práctica hay 12 tonalidades con 15 nombres.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Leer una armadura de un vistazo',
                    text: 'Con sostenidos: la tónica está **un semitono por encima del último sostenido** (último F# → G mayor; último G# → A mayor). Con bemoles: la tónica es **el penúltimo bemol** (Bb Eb Ab → Eb mayor). La única que hay que saberse es F, con un bemol.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Por qué al guitarrista le importa',
                    text: 'Las tonalidades más cómodas en la guitarra (E, A, D, G) son las de sostenidos, porque coinciden con las cuerdas al aire. Los vientos prefieren las de bemoles (Bb, Eb, F). Si algún día tocas con una sección de metales, ya sabes por qué te piden "Sib".',
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '3-positions',
            title: 'La escala mayor en el mástil',
            summary: 'De una cuerda a toda la mano: posiciones que se encadenan.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Tocar la escala en una sola cuerda sirve para entender el patrón, pero para tocar de verdad se usa una **posición**: un bloque de unos cinco trastes en el que caben todas las notas sin mover la mano. Como la escala tiene siete notas, salen **siete posiciones**, una empezando en cada nota de la 6ª cuerda, y cada una se solapa con la siguiente.',
                },
                {
                    type: 'fretboard',
                    caption: 'Sol mayor: las posiciones que empiezan en G (traste 3), A (5) y B (7) de la 6ª cuerda. Los números son grados; la tónica va en dorado.',
                    items: [
                        { root: 'G', scale: 'major', from: 3 },
                        { root: 'G', scale: 'major', from: 5 },
                        { root: 'G', scale: 'major', from: 7 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Piensa en grados, no en dibujos',
                    text: 'Una posición memorizada como dibujo solo sirve para tocar la escala arriba y abajo. Si además sabes **qué grado es cada nota**, puedes encontrar dentro de ella cualquier acorde o arpegio (I = 1-3-5, V = 5-7-2…) y apuntar a la nota que quieras al improvisar.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Un plan de práctica',
                    text: 'Empieza por la posición que contiene la tónica en la 6ª cuerda. Cuando la toques sin dudar, añade la vecina de arriba y practica subiendo por una y bajando por la otra. Así, de dos en dos, acabarás uniendo las siete. Para cambiar de tonalidad desplaza todo el bloque: las formas son las mismas.',
                },
                {
                    type: 'practice',
                    text: 'El mapa de escalas te muestra las siete posiciones en cualquier tonalidad.',
                    href: '/practice?mode=scales',
                    cta: 'Abrir el mapa de escalas',
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '3-harmonic-field',
            title: 'Los acordes de una tonalidad',
            summary: 'Siete acordes salidos de la misma escala, y por qué tantas canciones se parecen.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Si construyes una tríada sobre cada nota de la escala, usando **solo notas de esa escala**, obtienes los siete acordes "de la casa". A ese conjunto se le llama **campo armónico** o acordes **diatónicos**. Son los acordes que suenan naturales en esa tonalidad, y con ellos se han escrito miles de canciones.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G3', 'B3', 'D4'], label: 'G' }, { pitches: ['A3', 'C4', 'E4'], label: 'Am' },
                        { pitches: ['B3', 'D4', 'F#4'], label: 'Bm' }, { pitches: ['C4', 'E4', 'G4'], label: 'C' },
                        { pitches: ['D4', 'F#4', 'A4'], label: 'D' }, { pitches: ['E4', 'G4', 'B4'], label: 'Em' },
                        { pitches: ['F#4', 'A4', 'C5'], label: 'F#°' },
                    ],
                    caption: 'Los siete acordes de Sol mayor.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Una secuencia que no cambia',
                    text: 'En **cualquier** tonalidad mayor el orden es el mismo: **mayor, menor, menor, mayor, mayor, menor, disminuido**. Es consecuencia directa del patrón de tonos y semitonos. Apréndete esa secuencia y sabrás los acordes de cualquier tonalidad sin pensar.',
                },
                {
                    type: 'text',
                    text: 'Si apilas una tercera más sobre cada tríada, salen las tétradas. La secuencia también es fija:',
                },
                {
                    type: 'table',
                    headers: ['Grado', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'],
                    rows: [
                        ['**Tipo**', 'Maj7', 'm7', 'm7', 'Maj7', '7', 'm7', 'm7(b5)'],
                        ['**En G**', 'GMaj7', 'Am7', 'Bm7', 'CMaj7', 'D7', 'Em7', 'F#m7(b5)'],
                        ['**En C**', 'CMaj7', 'Dm7', 'Em7', 'FMaj7', 'G7', 'Am7', 'Bm7(b5)'],
                    ],
                    caption: 'Solo hay un dominante (V7) y un semidisminuido (VII) por tonalidad: eso los hace especiales.',
                },
                { type: 'heading', text: 'Pensar en números' },
                {
                    type: 'text',
                    text: 'Como la estructura se repite, los músicos hablan de progresiones con **números romanos** en vez de con nombres de acordes. "I – V – VIm – IV" describe a la vez *With or Without You* (U2, en Re) y *No Woman, No Cry* (Bob Marley, en Do). Cámbiala de tonalidad y sigue siendo la misma progresión.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'I – V – VIm – IV · Sol mayor', bars: [{ c: 'G', d: 'I' }, { c: 'D', d: 'V' }, { c: 'Em', d: 'VIm' }, { c: 'C', d: 'IV' }] },
                        { label: 'La misma en Re mayor', bars: [{ c: 'D', d: 'I' }, { c: 'A', d: 'V' }, { c: 'Bm', d: 'VIm' }, { c: 'G', d: 'IV' }] },
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'La "progresión de los 50", de *Stand By Me* y de cientos de baladas.',
                    sections: [
                        { label: 'I – VIm – IV – V · La mayor', bars: [{ c: 'A', d: 'I' }, { c: 'F#m', d: 'VIm' }, { c: 'D', d: 'IV' }, { c: 'E', d: 'V' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Transportar con la cejilla',
                    text: 'Si una canción en Sol te queda grave para cantar, los números te dicen qué hacer: o cambias los acordes a otra tonalidad, o pones una **cejuela** y tocas las mismas formas. Con la cejuela en el traste 2, las formas de G – D – Em – C suenan en A – E – F#m – D.',
                },
                {
                    type: 'practice',
                    text: 'El panel de armonización te enseña los acordes de cualquier tonalidad y te deja encadenarlos.',
                    href: '/practice?mode=harmonization',
                    cta: 'Abrir armonización',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '3-functions',
            title: 'Reposo, preparación y tensión',
            summary: 'Para qué sirve cada acorde de la tonalidad y por qué unos pueden sustituir a otros.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Los siete acordes de una tonalidad no juegan el mismo papel. Si tocas un I, suena a casa; si tocas un V, suena a que algo tiene que pasar. Esa sensación se llama **función**, y hay tres:',
                },
                {
                    type: 'table',
                    headers: ['Función', 'Sensación', 'Acorde principal', 'También la cumplen'],
                    rows: [
                        ['**Tónica**', 'Reposo, llegada', 'I', 'VIm y IIIm'],
                        ['**Subdominante**', 'Salida, preparación', 'IV', 'IIm'],
                        ['**Dominante**', 'Tensión, pide resolver', 'V7', 'VIIm7(b5)'],
                    ],
                },
                {
                    type: 'text',
                    text: 'Los acordes de la última columna funcionan igual que el principal porque **comparten la mayoría de sus notas**. En Sol mayor, Em7 (E G B D) tiene tres notas en común con GMaj7 (G B D F#); Am7 (A C E G) contiene entero el acorde de C; y F#m7(b5) (F# A C E) lleva las dos notas más tensas de D7.',
                },
                { type: 'heading', text: 'De dónde sale la tensión del V7' },
                {
                    type: 'text',
                    text: 'Entre la 3ª y la 7ª del acorde de dominante hay un **tritono** (una 4ª aumentada): en D7, F# y C. El VIIm7(b5) también lo contiene, y por eso puede sustituir al V7. Es el intervalo más inestable que hay, y se deshace de la forma más corta posible: **F# sube un semitono a G y C baja un semitono a B**. G y B son la tónica y la tercera de Sol mayor. Por eso V7 → I suena a punto final.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['D4', 'F#4', 'A4', 'C5'], label: 'D7' },
                        { pitches: ['F#4', 'C5'], label: 'tritono', bar: true },
                        { pitches: ['G4', 'B4'], label: 'G: T y 3' },
                    ],
                    caption: 'Las dos notas del tritono se mueven medio tono, en direcciones opuestas.',
                    playable: true,
                },
                { type: 'heading', text: 'Sustituir sin salir de la tonalidad' },
                {
                    type: 'text',
                    text: 'Como cada función tiene varios representantes, puedes cambiar un acorde por otro de su misma familia y la progresión sigue teniendo sentido, pero con otro color. Es la forma más sencilla de **rearmonizar**:',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Base · Re mayor', bars: [
                            { c: 'DMaj7', d: 'I' }, { c: 'DMaj7', d: 'I' }, { c: 'GMaj7', d: 'IV' }, { c: 'GMaj7', d: 'IV' },
                            { c: 'A7', d: 'V7' }, { c: 'A7', d: 'V7' }, { c: 'DMaj7', d: 'I' }, { c: 'DMaj7', d: 'I' },
                        ] },
                        { label: 'Con sustitutos', bars: [
                            { c: 'DMaj7', d: 'I' }, { c: 'Bm7', d: 'VIm7' }, { c: 'GMaj7', d: 'IV' }, { c: 'Em7', d: 'IIm7' },
                            { c: 'A7', d: 'V7' }, { c: 'C#m7(b5)', d: 'VIIm7(b5)' }, { c: 'DMaj7', d: 'I' }, { c: 'F#m7', d: 'IIIm7' },
                        ] },
                    ],
                    caption: 'El esqueleto (reposo – preparación – tensión – reposo) es el mismo; cambia el recorrido.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cuidado con la melodía',
                    text: 'Si rearmonizas una canción que ya tiene melodía, comprueba que sus notas largas encajan en el acorde nuevo. Si una nota choca, vuelve al acorde original en ese punto: la melodía siempre tiene la última palabra.',
                },
            ],
        },

        // ── 5 ────────────────────────────────────────────────────────────────
        {
            id: '3-cadences',
            title: 'Cadencias',
            summary: 'Las fórmulas con las que la música respira: llegar, quedarse en el aire o engañar al oído.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'Una **cadencia** es el final de una frase armónica, igual que la puntuación en un texto: hay puntos finales, comas y puntos suspensivos. Conocer las principales te ayuda a escucharlas en las canciones y a decidir cómo terminar las tuyas.',
                },
                {
                    type: 'table',
                    headers: ['Cadencia', 'Acordes', 'Equivale a…'],
                    rows: [
                        ['**Perfecta** (o auténtica)', 'V7 – I', 'Punto final. La más concluyente.'],
                        ['**Plagal**', 'IV – I', 'Un final suave, el "amén" de los himnos.'],
                        ['**Semicadencia**', 'cualquiera – V', 'Una coma: la frase se queda en el aire esperando continuar.'],
                        ['**Rota** (o de engaño)', 'V7 – VIm', 'El oído espera el I y recibe otro acorde de tónica: sorpresa.'],
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Escúchalas en Sol mayor. Compara sobre todo la perfecta con la rota.',
                    sections: [
                        { label: 'Perfecta', bars: [{ c: 'D7', d: 'V7' }, { c: 'GMaj7', d: 'I' }] },
                        { label: 'Plagal', bars: [{ c: 'C', d: 'IV' }, { c: 'G', d: 'I' }] },
                        { label: 'Semicadencia', bars: [{ c: 'G', d: 'I' }, { c: 'C', d: 'IV' }, { c: 'D', d: 'V' }] },
                        { label: 'Rota', bars: [{ c: 'D7', d: 'V7' }, { c: 'Em7', d: 'VIm7' }] },
                    ],
                },
                { type: 'heading', text: 'Preparar el dominante' },
                {
                    type: 'text',
                    text: 'Lo más habitual es no llegar al V7 de golpe, sino **prepararlo** con un acorde de subdominante. La tensión crece (preparación → tensión) y luego se resuelve. Hay dos versiones clásicas:',
                },
                {
                    type: 'list',
                    items: [
                        '**IV – V7 – I**: la del rock, el pop y el folk.',
                        '**IIm7 – V7 – I**: la del jazz, el soul y la bossa. Es tan importante que se suele llamar simplemente "el dos-cinco-uno".',
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'IV – V7 – I', bars: [{ c: 'C', d: 'IV' }, { c: 'D7', d: 'V7' }, { c: 'G', d: 'I' }, { c: 'G', d: 'I' }] },
                        { label: 'IIm7 – V7 – I', bars: [{ c: 'Am7', d: 'IIm7' }, { c: 'D7', d: 'V7' }, { c: 'GMaj7', d: 'I' }, { c: 'GMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'El IV menor',
                    text: 'Un recurso que oirás en muchas baladas: tocar el IV **en menor** antes de volver al I (en Sol, C → Cm → G). Ese acorde no es de la tonalidad: viene "prestado" de Sol menor y aporta un toque nostálgico. Los préstamos se estudian a fondo en el Nivel VIII.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [{ label: 'IV – IVm – I', bars: [{ c: 'C', d: 'IV' }, { c: 'Cm', d: 'IVm' }, { c: 'G', d: 'I' }, { c: 'G', d: 'I' }] }],
                },
                {
                    type: 'practice',
                    text: 'En el entrenador de oído, el modo de grados te pone acordes de la tonalidad para que reconozcas su función.',
                    href: '/practice?mode=earTraining',
                    cta: 'Entrenar el oído',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '3-guide-tones',
            title: 'Notas guía y conducción de voces',
            summary: 'Las 3ª y 7ª que definen cada acorde, y cómo enlazarlas en un II – V – I.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'De las cuatro notas de una tétrada, las que dicen **qué tipo de acorde es** son la **3ª** (mayor o menor) y la **7ª** (mayor o menor). La tónica la suele tocar el bajo y la 5ª apenas cambia el color. Por eso la 3ª y la 7ª se llaman **notas guía**.',
                },
                {
                    type: 'text',
                    text: 'En una cadencia **IIm7 – V7 – I**, las notas guía se mueven **lo mínimo**: la 7ª de cada acorde baja medio tono o un tono y se convierte en la 3ª del siguiente, y la 3ª se queda quieta y pasa a ser la 7ª.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['F4', 'C5'], label: 'Dm7: b3 · b7' },
                        { pitches: ['F4', 'B4'], label: 'G7: b7 · 3', bar: true },
                        { pitches: ['E4', 'B4'], label: 'CMaj7: 3 · 7', bar: true },
                    ],
                    caption: 'Fa se queda (b3 de Dm7 → b7 de G7) y baja a Mi; Do baja a Si (b7 de Dm7 → 3 de G7) y se queda.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'La regla',
                    text: 'En un movimiento por quintas (II – V – I, V/x – x…), **la 7ª baja a la 3ª del siguiente acorde y la 3ª pasa a ser su 7ª**. Con solo dos notas por acorde ya se oye toda la progresión.',
                },
                { type: 'heading', text: 'Voicings "shell"' },
                {
                    type: 'text',
                    text: 'En la guitarra, la forma más directa de tocar las notas guía son los voicings **shell**: tónica en la 6ª o 5ª cuerda más la 3ª y la 7ª. Son la base del acompañamiento de jazz y suenan bien con cualquier bajista.',
                },
                {
                    type: 'chords',
                    caption: 'II – V – I en Do con shells: alternando tónica en 5ª y 6ª cuerda, la mano casi no se mueve.',
                    items: [
                        { name: 'Dm7', root: 'D', chord: 'm7', frets: [null, 5, 3, 5, null, null] },
                        { name: 'G7', root: 'G', chord: '7', frets: [3, null, 3, 4, null, null] },
                        { name: 'CMaj7', root: 'C', chord: 'maj7', frets: [null, 3, 2, 4, null, null] },
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [{ label: 'II – V – I en Do', bars: [{ c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }, { c: 'CMaj7', d: 'I' }] }],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Al improvisar',
                    text: 'Apoya las notas largas de tus frases en las notas guía: termina una frase de Dm7 en Do (b7) y empieza la de G7 en Si (3). Aunque toques pocas notas, el oyente oirá el cambio de acorde.',
                },
            ],
        },

        // ── 6 ────────────────────────────────────────────────────────────────
        {
            id: '3-tensions',
            title: 'Tensiones: 9ª, 11ª y 13ª',
            summary: 'Seguir apilando terceras para dar color a los acordes, y qué notas no encajan.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Una tétrada son cuatro notas apiladas en terceras: T, 3, 5, 7. Si sigues apilando llegas a la **9ª**, la **11ª** y la **13ª**, que son la 2ª, la 4ª y la 6ª una octava más arriba. Se llaman **tensiones** porque añaden color sin cambiar la función del acorde: un G7 con 9ª sigue siendo un dominante, solo que suena más rico.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4', 'G4', 'B4'], label: 'CMaj7' },
                        { pitches: ['D5'], label: '9', bar: true }, { pitches: ['F5'], label: '11' }, { pitches: ['A5'], label: '13' },
                    ],
                    caption: 'Siguiendo con terceras sobre CMaj7 aparecen D, F y A.',
                },
                { type: 'heading', text: 'La nota que estorba' },
                {
                    type: 'text',
                    text: 'No todas las tensiones sientan bien a todos los acordes. Prueba a tocar F sobre CMaj7: roza con la E del acorde y parece que el acorde quiere convertirse en otro. El problema no es la nota en sí, sino que está **a un semitono por encima** de una nota del acorde (aquí, de la 3ª).',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo detectarla',
                    text: 'Si una posible tensión queda **un semitono por encima de cualquier nota del acorde**, se considera **nota a evitar**: puedes pasar por ella en una melodía, pero no apoyarte ni añadirla al acorde. Si queda a un tono o más, está disponible.',
                },
                {
                    type: 'listen',
                    caption: 'Compara: la 9ª (D) se integra; la 11ª (F) choca con la 3ª.',
                    items: [
                        { label: 'CMaj7 + 9', pitches: ['C3', 'E3', 'B3', 'D4'], harmonic: true },
                        { label: 'CMaj7 + 11', pitches: ['C3', 'E3', 'B3', 'F4'], harmonic: true },
                    ],
                },
                {
                    type: 'text',
                    text: 'Aplicando esa comprobación a cada acorde de la tonalidad mayor sale esta tabla. No hace falta memorizarla: con la regla puedes reconstruirla en cualquier momento.',
                },
                {
                    type: 'table',
                    headers: ['Acorde', 'Tensiones disponibles', 'A evitar'],
                    rows: [
                        ['**IMaj7**', '9, 13', '11'],
                        ['**IIm7**', '9, 11', '13 (ver abajo)'],
                        ['**IIIm7**', '11', 'b9, b13'],
                        ['**IVMaj7**', '9, #11, 13', '—'],
                        ['**V7**', '9, 13', '11'],
                        ['**VIm7**', '9, 11', 'b13'],
                        ['**VIIm7(b5)**', '11, b13', 'b9'],
                    ],
                    caption: 'El IV es el acorde más "abierto" de la tonalidad: no tiene ninguna nota a evitar.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'El caso del IIm7',
                    text: 'La 13ª del IIm7 no está a un semitono de ninguna nota del acorde y, aun así, se evita. En Dm7, la 13ª es B, que forma un tritono con F (la 3ª): es justo el tritono del G7. Al añadirla, el acorde empieza a sonar a dominante y pierde su papel de preparación.',
                },
                { type: 'heading', text: 'Cómo se escriben' },
                {
                    type: 'table',
                    headers: ['Símbolo', 'Qué lleva', 'En C'],
                    rows: [
                        ['**Maj7(9)** · **Maj9**', 'Maj7 + 9', 'C E G B D'],
                        ['**m7(9)** · **m9**', 'm7 + 9', 'C Eb G Bb D'],
                        ['**9**', 'dominante + 9', 'C E G Bb D'],
                        ['**13**', 'dominante + 13 (la 9 es opcional)', 'C E G Bb A'],
                        ['**add9**', 'tríada + 9, **sin 7ª**', 'C E G D'],
                        ['**6** · **6/9**', 'tríada + 6 (y 9), sin 7ª', 'C E G A (D)'],
                    ],
                    caption: 'Ojo con la diferencia entre "9" (que implica la 7ª menor) y "add9" (que no lleva séptima).',
                },
                {
                    type: 'listen',
                    items: [
                        { label: 'Cadd9', pitches: ['C3', 'G3', 'D4', 'E4'], harmonic: true },
                        { label: 'CMaj7(9)', pitches: ['C3', 'E3', 'B3', 'D4'], harmonic: true },
                        { label: 'C6/9', pitches: ['C3', 'E3', 'A3', 'D4'], harmonic: true },
                        { label: 'C9', pitches: ['C3', 'E3', 'Bb3', 'D4'], harmonic: true },
                        { label: 'C13', pitches: ['C3', 'Bb3', 'E4', 'A4'], harmonic: true },
                        { label: 'Cm7(9)', pitches: ['C3', 'Eb3', 'Bb3', 'D4'], harmonic: true },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Seis cuerdas no dan para todo',
                    text: 'Un acorde de 13ª tiene en teoría siete notas, y en la guitarra no caben. Lo normal es quitar primero la **5ª** (casi no aporta) y luego la **tónica** (si hay bajista, ya la toca él). Lo que nunca se quita son la 3ª y la 7ª, que dicen qué acorde es, y la tensión que da nombre al acorde. Parte de una tétrada que ya sepas y cambia la tónica repetida por la 9ª, o la 5ª por la 13ª.',
                },
            ],
        },
    ],
};
