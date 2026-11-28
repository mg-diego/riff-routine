import type { Level } from '../types';

/**
 * Nivel III — Escala mayor y armonía funcional. Adapted (with permission) from
 * "Nivel III: Escala Mayor", "Tensiones en los Acordes" and "Acordes con
 * alteraciones (9ª, 13ª)". Positions are 5-fret windows computed by the engine;
 * progressions show chords and degrees only.
 */
export const level3: Level = {
    number: 3,
    title: 'Escala mayor y armonía funcional',
    summary: 'La escala mayor en todas las tonalidades, su campo armónico, las funciones de cada acorde, las cadencias y las tensiones disponibles.',
    topics: ['La escala mayor', 'Campo armónico', 'Funciones armónicas', 'Cadencias', 'Tensiones'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '3-major-scale',
            title: 'La escala mayor',
            summary: 'Su patrón de tonos y semitonos y cómo construirla en las 12 tonalidades.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Una **escala** es un grupo de notas que sigue el orden natural de los sonidos (do – re – mi – fa – sol – la – si). La mayor usa **siete notas** más la repetición de la primera, la octava. Cada tipo de escala tiene un **patrón de tonos y semitonos** que la caracteriza, y al construirla no pueden faltar notas ni haber notas repetidas.',
                },
                {
                    type: 'text',
                    text: 'Cada grado tiene un nombre, pero tres son los más importantes por la función armónica que cumplen: **tónica** (I), **subdominante** (IV) y **dominante** (V). El resto se nombra por su número: segundo grado, tercer grado…',
                },
                { type: 'heading', text: 'El patrón de la escala mayor' },
                {
                    type: 'noteRow',
                    notes: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'],
                    steps: ['T', 'T', 'S', 'T', 'T', 'T', 'S'],
                    highlight: [2, 3, 6, 7],
                    caption: 'Tono – tono – semitono – tono – tono – tono – semitono. Do mayor es la única escala mayor sin alteraciones.',
                },
                {
                    type: 'staff',
                    groups: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'].map(p => ({ pitches: [p] })),
                    caption: 'Escala de Do mayor.',
                    playable: true,
                },
                {
                    type: 'text',
                    text: 'Para construir cualquier otra escala mayor hay que **alterar alguna nota** con sostenidos o bemoles para respetar el patrón. Si escribimos de Sol a Sol sin alteraciones, el semitono Mi–Fa queda en el sitio equivocado (los semitonos van entre el 3º y el 4º grado, y entre el 7º y la octava): al poner **Fa#** la escala queda bien.',
                },
                {
                    type: 'staff',
                    groups: ['G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5'].map(p => ({ pitches: [p] })),
                    caption: 'Sol mayor: el Fa# corrige el patrón.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Reglas de construcción',
                    text: 'Cuando haya que corregir una distancia, altera **la nota de la derecha**: si tocas la de la izquierda estropeas la distancia anterior. Y en una escala mayor **nunca se mezclan sostenidos y bemoles**: o tiene unos, o tiene otros.',
                },

                { type: 'heading', text: 'Escalas con sostenidos' },
                {
                    type: 'text',
                    text: 'Se estudian siguiendo el **ciclo de quintas justas ascendentes**: Do – Sol – Re – La – Mi – Si – Fa# – Do#. Cada escala conserva los sostenidos de la anterior y añade uno nuevo, que siempre cae en su **séptimo grado**. Esos sostenidos, escritos al principio del pentagrama, son la **armadura de clave** que indica la tonalidad.',
                },
                { type: 'heading', text: 'Escalas con bemoles' },
                {
                    type: 'text',
                    text: 'Siguen el **ciclo de quintas justas descendentes**: Fa – Sib – Mib – Lab – Reb – Solb – Dob. Los bemoles también aparecen de uno en uno y se mantienen; cada bemol nuevo cae en el **cuarto grado** de la escala siguiente.',
                },
                {
                    type: 'staff',
                    groups: ['F4', 'G4', 'A4', 'Bb4', 'C5', 'D5', 'E5', 'F5'].map(p => ({ pitches: [p] })),
                    caption: 'Fa mayor: el Sib pone el semitono entre el 3º y el 4º grado.',
                    playable: true,
                },
                {
                    type: 'table',
                    headers: ['Bemoles', 'Escala', '', 'Escala', 'Sostenidos'],
                    rows: [
                        ['1', 'Fa mayor', '', 'Sol mayor', '1'],
                        ['2', 'Sib mayor', '', 'Re mayor', '2'],
                        ['3', 'Mib mayor', '', 'La mayor', '3'],
                        ['4', 'Lab mayor', '', 'Mi mayor', '4'],
                        ['5', 'Reb mayor', '', 'Si mayor', '5'],
                        ['6', 'Solb mayor', '', 'Fa# mayor', '6'],
                        ['7', 'Dob mayor', '', 'Do# mayor', '7'],
                    ],
                    caption: 'Do mayor es la escala neutra. En total hay 15 escalas, pero solo 12 sonidos: Si = Dob, Fa# = Solb y Do# = Reb son enarmónicas.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada escala mayor',
                    items: [
                        { root: 'G', scale: 'major' }, { root: 'D', scale: 'major' }, { root: 'A', scale: 'major' }, { root: 'E', scale: 'major' },
                        { root: 'F', scale: 'major' }, { root: 'Bb', scale: 'major' }, { root: 'Eb', scale: 'major' }, { root: 'Ab', scale: 'major' },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '3-positions',
            title: 'La escala mayor en el mástil',
            summary: 'Las siete posiciones de la escala mayor a lo largo del diapasón.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'Para tocar la escala mayor en todo el mástil se trabaja en **posiciones**: zonas de unos cinco trastes donde caben todas las notas de la escala sin desplazar la mano. Empezando por cada nota de la escala en la 6ª cuerda salen **siete posiciones**, que se encadenan unas con otras.',
                },
                {
                    type: 'fretboard',
                    caption: 'Do mayor: las siete posiciones, empezando en el Fa (I), Sol (III), La (V), Si (VII), Do (VIII), Re (X) y Mi (XII) de la 6ª cuerda. Los números indican el grado; la tónica va en dorado.',
                    items: [
                        { root: 'C', scale: 'major', from: 1 },
                        { root: 'C', scale: 'major', from: 3 },
                        { root: 'C', scale: 'major', from: 5 },
                        { root: 'C', scale: 'major', from: 7 },
                        { root: 'C', scale: 'major', from: 8 },
                        { root: 'C', scale: 'major', from: 10 },
                        { root: 'C', scale: 'major', from: 12 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Cómo practicarlas',
                    text: 'Aprende cada posición diciendo el **grado** de cada nota mientras la tocas, no solo el dibujo: así sabrás dónde están la tónica, la 3ª y la 5ª para construir acordes y arpegios encima. Luego une dos posiciones vecinas subiendo por una y bajando por la otra. Para otra tonalidad, desplaza todo hasta su tónica.',
                },
                {
                    type: 'practice',
                    text: 'Practica las posiciones con el mapa de escalas, que muestra la escala mayor en cualquier tonalidad.',
                    href: '/practice?mode=scales',
                    cta: 'Abrir el mapa de escalas',
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '3-harmonic-field',
            title: 'El campo armónico mayor',
            summary: 'Los acordes que se construyen sobre cada grado de la escala mayor.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'El **campo armónico** es el grupo de tríadas o tétradas que se construyen sobre cada nota de una escala, superponiendo terceras y respetando sus alteraciones. Se puede armar sobre cualquier escala, mayor o menor, o sobre cualquier modo. Hay **un solo campo armónico mayor** (porque hay una sola escala mayor) y **tres menores** (natural, armónica y melódica).',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4', 'G4'], label: 'C' }, { pitches: ['D4', 'F4', 'A4'], label: 'Dm' },
                        { pitches: ['E4', 'G4', 'B4'], label: 'Em' }, { pitches: ['F4', 'A4', 'C5'], label: 'F' },
                        { pitches: ['G4', 'B4', 'D5'], label: 'G' }, { pitches: ['A4', 'C5', 'E5'], label: 'Am' },
                        { pitches: ['B4', 'D5', 'F5'], label: 'B°' },
                    ],
                    caption: 'Armonización en tríadas de Do mayor.',
                    playable: true,
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4', 'G4', 'B4'], label: 'CMaj7' }, { pitches: ['D4', 'F4', 'A4', 'C5'], label: 'Dm7' },
                        { pitches: ['E4', 'G4', 'B4', 'D5'], label: 'Em7' }, { pitches: ['F4', 'A4', 'C5', 'E5'], label: 'FMaj7' },
                        { pitches: ['G4', 'B4', 'D5', 'F5'], label: 'G7' }, { pitches: ['A4', 'C5', 'E5', 'G5'], label: 'Am7' },
                        { pitches: ['B4', 'D5', 'F5', 'A5'], label: 'Bm7(b5)' },
                    ],
                    caption: 'Armonización en tétradas de Do mayor.',
                    playable: true,
                },
                {
                    type: 'table',
                    headers: ['Grado', 'Acorde', 'En Do'],
                    rows: [
                        ['**IMaj7**', 'mayor con 7ª mayor', 'CMaj7'],
                        ['**IIm7**', 'menor con 7ª menor', 'Dm7'],
                        ['**IIIm7**', 'menor con 7ª menor', 'Em7'],
                        ['**IVMaj7**', 'mayor con 7ª mayor', 'FMaj7'],
                        ['**V7**', 'mayor con 7ª menor (dominante)', 'G7'],
                        ['**VIm7**', 'menor con 7ª menor', 'Am7'],
                        ['**VIIm7(b5)**', 'semidisminuido', 'Bm7(b5)'],
                    ],
                    caption: 'Como todas las escalas mayores siguen el mismo patrón, estas estructuras se repiten en los mismos grados de cualquier tonalidad.',
                },
                {
                    type: 'text',
                    text: 'Por eso es útil **cifrar con números romanos**: en lugar del nombre del acorde se escribe su grado. Así una secuencia se memoriza una vez y se toca en cualquier tonalidad. Muchos temas usan solo los acordes del campo armónico mayor, como *Let It Be* (The Beatles):',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Estrofa · Do mayor', bars: [
                            { c: 'C', d: 'I' }, { c: 'G7', d: 'V7' }, { c: 'Am7', d: 'VIm7' }, { c: 'FMaj7', d: 'IVMaj7' },
                            { c: 'C', d: 'I' }, { c: 'G7', d: 'V7' }, { c: 'FMaj7', d: 'IVMaj7' }, { c: 'C', d: 'I' },
                        ] },
                        { label: 'Estribillo', bars: [
                            { c: 'Am7', d: 'VIm7' }, { c: 'G7', d: 'V7' }, { c: 'FMaj7', d: 'IVMaj7' }, { c: 'C', d: 'I' },
                            { c: 'C', d: 'I' }, { c: 'G7', d: 'V7' }, { c: 'FMaj7', d: 'IVMaj7' }, { c: 'C', d: 'I' },
                        ] },
                    ],
                },
                {
                    type: 'progression',
                    caption: 'La misma secuencia en **Fa mayor**: solo hay que traducir los grados a la nueva tonalidad.',
                    sections: [
                        { label: 'Estrofa · Fa mayor', bars: [
                            { c: 'F', d: 'I' }, { c: 'C7', d: 'V7' }, { c: 'Dm7', d: 'VIm7' }, { c: 'BbMaj7', d: 'IVMaj7' },
                            { c: 'F', d: 'I' }, { c: 'C7', d: 'V7' }, { c: 'BbMaj7', d: 'IVMaj7' }, { c: 'F', d: 'I' },
                        ] },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'degreeChord',
                    title: 'Escribe el acorde (tétrada) de cada grado',
                    items: [
                        { key: 'G', degree: 2 }, { key: 'G', degree: 5 }, { key: 'G', degree: 7 }, { key: 'F', degree: 3 },
                        { key: 'F', degree: 4 }, { key: 'D', degree: 6 }, { key: 'Bb', degree: 5 }, { key: 'E', degree: 2 },
                        { key: 'A', degree: 7 }, { key: 'Eb', degree: 1 },
                    ],
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '3-functions',
            title: 'Funciones armónicas',
            summary: 'Tónica, subdominante y dominante, el tritono y las funciones sustitutas.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Las tres funciones armónicas del campo mayor tienen una sonoridad característica:',
                },
                {
                    type: 'table',
                    headers: ['Función', 'Grado', 'Sensación', 'Estructura'],
                    rows: [
                        ['**Tónica**', 'I', 'Estabilidad: es el centro tonal.', 'Mayor con 7ª mayor'],
                        ['**Subdominante**', 'IV', 'Semiestabilidad: puede resolver o no, normalmente en la tónica.', 'Mayor con 7ª mayor'],
                        ['**Dominante**', 'V', 'Tensión: necesita resolver en la tónica.', 'Mayor con 7ª menor'],
                    ],
                },
                { type: 'heading', text: 'El tritono' },
                {
                    type: 'text',
                    text: 'La tensión del dominante está en la **cuarta aumentada** que forman su **3ª mayor** y su **7ª menor**: en G7, Si y Fa. Se llama **tritono** porque sus notas están a tres tonos. La nota grave del tritono resuelve **medio tono arriba** y la aguda **medio tono abajo**, y llegan a la tónica y la tercera del acorde de tónica.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G4', 'B4', 'D5', 'F5'], label: 'G7' },
                        { pitches: ['B4', 'F5'], label: 'tritono', bar: true },
                        { pitches: ['C5', 'E5'], label: 'resolución' },
                    ],
                    caption: 'Si sube a Do y Fa baja a Mi: ese movimiento es la fuerza que lleva a cualquier dominante a resolver una quinta justa abajo (o una cuarta justa arriba).',
                    playable: true,
                },
                { type: 'heading', text: 'Funciones sustitutas' },
                {
                    type: 'text',
                    text: 'Los acordes de los demás grados pueden **sustituir** a las funciones principales porque comparten notas con ellas:',
                },
                {
                    type: 'table',
                    headers: ['Grados', 'Función', 'Por qué (en Do mayor)'],
                    rows: [
                        ['**III y VI**', 'Tónica', 'Em7 (Mi, Sol, Si) y Am7 (La, Do, Mi) comparten notas con CMaj7.'],
                        ['**II**', 'Subdominante', 'Dm7 contiene Fa, La y Do, las notas de FMaj7.'],
                        ['**VII**', 'Dominante', 'Bm7(b5) contiene Si y Fa, el tritono de G7.'],
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Secuencia original · Sol mayor', bars: [
                            { c: 'GMaj7', d: 'I' }, { c: 'GMaj7', d: 'I' }, { c: 'GMaj7', d: 'I' }, { c: 'GMaj7', d: 'I' }, { c: 'CMaj7', d: 'IVMaj7' },
                            { c: 'CMaj7', d: 'IVMaj7' }, { c: 'D7', d: 'V7' }, { c: 'D7', d: 'V7' }, { c: 'GMaj7', d: 'I' },
                        ] },
                        { label: 'Con funciones sustitutas', bars: [
                            { c: 'GMaj7', d: 'I' }, { c: 'Bm7', d: 'IIIm7' }, { c: 'Em7', d: 'VIm7' }, { c: 'GMaj7', d: 'I' }, { c: 'CMaj7', d: 'IVMaj7' },
                            { c: 'Am7', d: 'IIm7' }, { c: 'D7', d: 'V7' }, { c: 'F#m7(b5)', d: 'VIIm7(b5)' }, { c: 'Em7', d: 'VIm7' },
                        ] },
                    ],
                    caption: 'Cada casilla es un compás de cuatro tiempos. Las sustitutas cambian tensiones y resoluciones sin salir de la tonalidad.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'La única condición',
                    text: 'Si rearmonizas un tema ya escrito, la **melodía** manda: a veces una nota choca con la función sustituta y hay que mantener la original. Fuera de eso no hay correcto o incorrecto en un arreglo; depende del sentido estético de cada uno.',
                },
            ],
        },

        // ── 5 ────────────────────────────────────────────────────────────────
        {
            id: '3-cadences',
            title: 'Cadencias',
            summary: 'Cómo se combinan las funciones para crear tensión y reposo.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'El subdominante y el dominante crean distintos grados de tensión que tienden a resolver en la tónica. Las **cadencias** son las combinaciones de esas funciones (o de sus sustitutas) que terminan en la tónica o en una función de tónica. Según cómo se combinan, se agrupan en tres tipos:',
                },
                {
                    type: 'table',
                    headers: ['Cadencia', 'Funciones', 'Carácter'],
                    rows: [
                        ['**Subdominante (plagal)**', 'SD – T', 'Un acorde semiestable que resuelve en la tónica.'],
                        ['**Dominante**', 'D – T', 'La de más tensión antes de resolver.'],
                        ['**Compuesta**', 'SD – D – T', 'Parte de la estabilidad relativa del subdominante y aumenta la tensión hacia el dominante.'],
                    ],
                    caption: 'También existe D – SD – T, pero es la menos usada porque la tensión va disminuyendo del V al IV.',
                },
                {
                    type: 'heading', text: 'Auténticas y rotas',
                },
                {
                    type: 'text',
                    text: 'Como la tónica tiene funciones sustitutas, una cadencia puede resolver en el I grado o en el III o el VI. Si resuelve en la tónica es **auténtica**; si resuelve en una función de tónica, **rota**.',
                },
                {
                    type: 'table',
                    headers: ['', 'Subdominante', 'Dominante', 'Compuesta'],
                    rows: [
                        ['**Auténtica**', 'IVMaj7 – I', 'V7 – I', 'IVMaj7 – V7 – I'],
                        ['**Rota**', 'IVMaj7 – IIIm7 · IVMaj7 – VIm7', 'V7 – IIIm7 · V7 – VIm7', 'IVMaj7 – V7 – IIIm7 · IVMaj7 – V7 – VIm7'],
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Escucha la diferencia: la cadencia rota "engaña" al oído, que esperaba la tónica.',
                    sections: [
                        { label: 'Dominante auténtica', bars: [{ c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'Dominante rota', bars: [{ c: 'G7', d: 'V7' }, { c: 'Am7', d: 'VIm7' }] },
                        { label: 'Compuesta auténtica', bars: [{ c: 'FMaj7', d: 'IVMaj7' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'text',
                    text: 'Hay una cadencia que puede confundir: cuando el IV grado aparece **menor** y resuelve en el I mayor. Se llama **plagal alterada**, porque modifica el IV (que en el campo mayor siempre es mayor con 7ª mayor). También puede ser auténtica (IVm – I) o rota (IVm – IIIm7, IVm – VIm7).',
                },
                { type: 'heading', text: 'Cadencias con sustituciones' },
                {
                    type: 'text',
                    text: 'Igual que la tónica, el subdominante y el dominante se pueden sustituir por sus funciones (II y VII). Como esos grados dan nombre a la cadencia, se siguen llamando plagal, dominante o compuesta, especificando que llevan **sustitución**:',
                },
                {
                    type: 'table',
                    headers: ['', 'Subdominante', 'Dominante', 'Compuesta'],
                    rows: [
                        ['**Auténtica**', 'IIm7 – I', 'VIIm7(b5) – I', 'IIm7 – VIIm7(b5) – I'],
                        ['**Rota**', 'IIm7 – IIIm7 · IIm7 – VIm7', 'VIIm7(b5) – IIIm7 · VIIm7(b5) – VIm7', 'IIm7 – VIIm7(b5) – IIIm7 · IIm7 – VIIm7(b5) – VIm7'],
                    ],
                },
                {
                    type: 'text',
                    text: 'La plagal alterada también tiene sustituciones, tomadas del **campo armónico menor**: IIm7(b5), bVIMaj7 y bVII7 resolviendo en el I (auténtica) o en el IIIm7 y el VIm7 (rota).',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Plagal alterada auténtica', bars: [{ c: 'Fm', d: 'IVm' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'Con sustitución (bVII7)', bars: [{ c: 'Bb7', d: 'bVII7' }, { c: 'CMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'En la práctica',
                    text: 'En la cadencia compuesta es más habitual subdominante – dominante que al revés: en la primera la tensión crece hasta el dominante y luego resuelve. En armonía no hay reglas absolutas; este orden es un método de estudio.',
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
            title: 'Tensiones en los acordes',
            summary: 'Las notas 9ª, 11ª y 13ª: cuáles se pueden añadir a cada acorde y cuáles evitar.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Las familias de acordes se obtienen superponiendo terceras de una escala. La **función** de un acorde la definen la tríada o la tétrada (1ª, 3ª, 5ª y 7ª). Si seguimos superponiendo terceras llegamos a la **9ª, la 11ª y la 13ª** (la 2ª, la 4ª y la 6ª una octava más arriba). Son las **tensiones**: enriquecen el sonido o añaden otra línea melódica, pero no cambian la función.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'La regla de oro',
                    text: '«Una tensión no puede ser la **b9** de ninguna de las notas de la tétrada». Si está medio tono por encima de una nota del acorde, es una **nota a evitar**.',
                },
                {
                    type: 'text',
                    text: '**Ejemplo:** CMaj7 (Do, Mi, Sol, Si). Re (9ª) está un tono por encima de Do: disponible. La (13ª) está un tono por encima de Sol: disponible. Pero Fa (11ª) está medio tono por encima de Mi, la 3ª del acorde: sería su b9, así que **Fa no es una tensión disponible** en CMaj7.',
                },
                {
                    type: 'table',
                    caption: 'Tensiones en los acordes diatónicos del modo mayor.',
                    headers: ['Grado', 'Tensiones', 'Notas a evitar', 'Escala asociada'],
                    rows: [
                        ['**IMaj7**', '9, 13', '4', 'Jónica'],
                        ['**IIm7**', '9, 11', '6', 'Dórica'],
                        ['**IIIm7**', '11', 'b2, b6', 'Frigia'],
                        ['**IVMaj7**', '9, #11, 13', '—', 'Lidia'],
                        ['**V7**', '9, 13', '4', 'Mixolidia'],
                        ['**VIm7**', '9, 11', 'b6', 'Eólica'],
                        ['**VIIm7(b5)**', '11, b13', 'b2', 'Locria'],
                    ],
                },
                {
                    type: 'list',
                    items: [
                        'Todos los **menores** llevan 11.',
                        'Todos los **mayores** llevan 9 y 13.',
                        'El **IV** es el único con #11.',
                        'El **VII** es el único con b13.',
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Excepción',
                    text: 'El **IIm7** no admite 13 aunque no sea la b9 de ninguna nota del acorde: añadirla formaría un **tritono** con la 3ª (Fa–Si en Dm7) y el acorde pasaría de función subdominante a dominante.',
                },

                { type: 'heading', text: 'Acordes con novena y trecena' },
                {
                    type: 'table',
                    headers: ['Acorde', 'Fórmula', 'Símbolo', 'En Do'],
                    rows: [
                        ['Mayor con 9ª', 'T – 3 – 5 – 7 – 9', 'Maj7(9)', 'C E G B D'],
                        ['Menor con 9ª', 'T – 3m – 5 – 7m – 9', 'm7(9)', 'C Eb G Bb D'],
                        ['Dominante con 9ª', 'T – 3 – 5 – 7m – 9', '9', 'C E G Bb D'],
                        ['Mayor con 13ª', 'T – 3 – 5 – 7 – 13', 'Maj7(13)', 'C E G B A'],
                        ['Menor con 13ª', 'T – 3m – 5 – 7m – 13', 'm7(13)', 'C Eb G Bb A'],
                        ['Dominante con 13ª', 'T – 3 – 5 – 7m – 13', '13', 'C E G Bb A'],
                    ],
                    caption: 'En la guitarra la 5ª suele omitirse para que quepan la 7ª y la tensión.',
                },
                {
                    type: 'listen',
                    items: [
                        { label: 'CMaj7', pitches: ['C3', 'G3', 'B3', 'E4'], harmonic: true },
                        { label: 'CMaj7(9)', pitches: ['C3', 'E3', 'B3', 'D4'], harmonic: true },
                        { label: 'CMaj7(13)', pitches: ['C3', 'B3', 'E4', 'A4'], harmonic: true },
                        { label: 'C9', pitches: ['C3', 'E3', 'Bb3', 'D4'], harmonic: true },
                        { label: 'C13', pitches: ['C3', 'Bb3', 'E4', 'A4'], harmonic: true },
                        { label: 'Cm7(9)', pitches: ['C3', 'Eb3', 'Bb3', 'D4'], harmonic: true },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Con la guitarra',
                    text: 'Parte de las posiciones de tétradas del nivel II y cambia una nota: sustituye la tónica repetida o la 5ª por la **9ª** (un tono por encima de la tónica) o por la **13ª** (un tono por encima de la 5ª). Así salen las posiciones de 9ª y 13ª sin aprender dibujos nuevos.',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '3-ear',
            title: 'Entrena el oído: intervalos y cadencias',
            summary: 'Todos los intervalos de la octava y los tipos de cadencia.',
            minutes: 8,
            blocks: [
                { type: 'earQuiz', mode: 'interval', title: '¿Qué intervalo suena?', options: ['3m', '3', '4', '4aum', '5', '6m', '6', '7m', '7'], rounds: 10 },
                {
                    type: 'earQuiz',
                    mode: 'progression',
                    title: '¿Qué cadencia suena? (la primera nota del acorde es la tónica)',
                    rounds: 8,
                    options: [
                        { label: 'Dominante auténtica (V7 – I)', chords: ['C', 'G7', 'C'] },
                        { label: 'Dominante rota (V7 – VIm)', chords: ['C', 'G7', 'Am'] },
                        { label: 'Subdominante (IV – I)', chords: ['C', 'F', 'C'] },
                        { label: 'Compuesta (IV – V7 – I)', chords: ['F', 'G7', 'C'] },
                    ],
                },
            ],
        },
    ],
};
