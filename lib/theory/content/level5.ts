import type { Level } from '../types';

/**
 * Nivel V — Armonía menor. Written for the app: the melodic minor, the chords
 * and cadences of a minor key, melody against harmony, the minor blues and an
 * analysed standard (chords and degrees only). Melodic examples are original.
 */
export const level5: Level = {
    number: 5,
    title: 'Armonía menor',
    summary: 'La tercera escala menor, qué acordes se usan de verdad en una tonalidad menor y cómo terminan sus frases, qué hace cada nota de una melodía y el blues menor.',
    topics: ['Menor melódica', 'Acordes en menor', 'Cadencias en menor', 'Melodía y armonía', 'Blues menor'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '5-melodic-minor',
            title: 'La menor melódica',
            summary: 'Una escala mayor con la tercera bajada: el menor más luminoso.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'La forma más rápida de tocarla: coge la escala **mayor** y baja medio tono la **3ª**. Ya está. Comparada con la menor natural, tiene la **6ª y la 7ª mayores**, así que suena menor (por la b3) pero sin la melancolía de la b6 y la b7. En el jazz se la llama **menor jazz** y es una de las escalas más usadas en improvisación.',
                },
                {
                    type: 'noteRow',
                    notes: ['A', 'B', 'C', 'D', 'E', 'F#', 'G#', 'A'],
                    steps: ['T', 'S', 'T', 'T', 'T', 'T', 'S'],
                    highlight: [2, 5, 6],
                    caption: 'Fórmula: T – 2 – b3 – 4 – 5 – 6 – 7. La única diferencia con La mayor es C en lugar de C#.',
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Las tres menores sobre el mismo bordón. Fíjate en el 6º y el 7º grado: es lo único que cambia.',
                    items: [{ scale: 'naturalMinor' }, { scale: 'harmonicMinor' }, { scale: 'melodicMinor' }],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Sube de una forma, baja de otra',
                    text: 'En la teoría clásica la menor melódica solo sube así; al bajar recupera la b7 y la b6 (es decir, baja como la menor natural). Se pensó para que las melodías subieran hacia la tónica con fuerza y bajaran con suavidad. En el jazz y el rock se toca igual en las dos direcciones.',
                },
                {
                    type: 'fretboard',
                    caption: 'La menor melódica en tres posiciones.',
                    items: [
                        { root: 'A', scale: 'melodicMinor', from: 4 },
                        { root: 'A', scale: 'melodicMinor', from: 7 },
                        { root: 'A', scale: 'melodicMinor', from: 12 },
                    ],
                },
                { type: 'heading', text: 'Sus acordes' },
                {
                    type: 'table',
                    headers: ['', 'I', 'II', 'bIII', 'IV', 'V', 'VI', 'VII'],
                    rows: [
                        ['**Tríadas**', 'Am', 'Bm', 'C+', 'D', 'E', 'F#°', 'G#°'],
                        ['**Tétradas**', 'AmMaj7', 'Bm7', 'CMaj7(#5)', 'D7', 'E7', 'F#m7(b5)', 'G#m7(b5)'],
                    ],
                    caption: 'Tiene dos dominantes: el V7, como la armónica, y un IV7 que no tiene ninguna otra menor.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'El acorde de espías',
                    text: 'El primer acorde, **AmMaj7** (menor con séptima mayor), es el sonido de las bandas sonoras de James Bond. Pruébalo así: Am – AmMaj7 – Am7 – Am6, bajando una sola nota (A, G#, G, F#) mientras las demás se quedan quietas. Ese descenso cromático aparece en canciones de todas las épocas.',
                },
                {
                    type: 'listen',
                    items: [
                        { label: 'Am', pitches: ['A2', 'E3', 'A3', 'C4', 'E4'], harmonic: true },
                        { label: 'AmMaj7', pitches: ['A2', 'E3', 'G#3', 'C4', 'E4'], harmonic: true },
                        { label: 'Am7', pitches: ['A2', 'E3', 'G3', 'C4', 'E4'], harmonic: true },
                        { label: 'Am6', pitches: ['A2', 'E3', 'F#3', 'C4', 'E4'], harmonic: true },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '5-minor-field',
            title: 'Los acordes de la tonalidad menor',
            summary: 'Tres escalas, una sola tonalidad: la paleta de acordes que se usa de verdad.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'En mayor todo es sencillo: una escala, siete acordes. En menor tenemos tres escalas, y ninguna funciona sola. La natural tiene acordes estables pero un V sin fuerza; la armónica tiene el V7 pero un I y un III raros; la melódica aporta un IV7 con mucho carácter. En la práctica, los músicos **toman de cada una lo que les sirve**.',
                },
                {
                    type: 'table',
                    headers: ['Función', 'Acorde (en La menor)', 'Viene de', 'Cuándo se usa'],
                    rows: [
                        ['**Reposo**', 'Am · Am7 · Am6', 'natural / melódica', 'La tónica. Am6 es habitual en jazz y bossa.'],
                        ['', 'CMaj7 (bIII)', 'natural', 'Sustituye a la tónica: comparte tres notas con Am7.'],
                        ['**Preparación**', 'Dm7 (IVm7)', 'natural / armónica', 'El subdominante más común.'],
                        ['', 'Bm7(b5) (IIm7(b5))', 'natural / armónica', 'Antes del V7, en el II – V menor.'],
                        ['', 'FMaj7 (bVIMaj7)', 'natural / armónica', 'Muy usado en pop y rock.'],
                        ['', 'D7 (IV7)', 'melódica', 'Color luminoso; muy de blues, soul y Santana.'],
                        ['**Tensión**', 'E7 (V7)', 'armónica', 'El dominante de verdad.'],
                        ['', 'G#°7 (VII°7)', 'armónica', 'Sustituye al V7: contiene su tritono.'],
                        ['**Sin tensión**', 'G7 (bVII7) · Em7 (Vm7)', 'natural', 'Llevan a la tónica sin tritono: sonido de rock, folk y modal.'],
                    ],
                    caption: 'El III se escribe bIII por convención: aunque no lleve alteración, está un semitono por debajo del III de La mayor.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'La misma tónica con tres preparaciones distintas: IVm7, IV7 y bVI – bVII.',
                    sections: [
                        { label: 'Con IVm7', bars: [{ c: 'Am7', d: 'Im7' }, { c: 'Dm7', d: 'IVm7' }, { c: 'E7', d: 'V7' }, { c: 'Am7', d: 'Im7' }] },
                        { label: 'Con IV7', bars: [{ c: 'Am7', d: 'Im7' }, { c: 'D7', d: 'IV7' }, { c: 'Am7', d: 'Im7' }, { c: 'D7', d: 'IV7' }] },
                        { label: 'Con bVI – bVII', bars: [{ c: 'Am', d: 'Im' }, { c: 'F', d: 'bVI' }, { c: 'G', d: 'bVII' }, { c: 'Am', d: 'Im' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo saber qué escala tocar',
                    text: 'Mira el acorde, no la tonalidad. Sobre Am7, Dm7, FMaj7 o G7: menor natural. Sobre E7 o G#°7: menor armónica (aparece el G#). Sobre D7 o AmMaj7: menor melódica (aparece el F#). Las tres comparten cinco notas; solo cambian la 6ª y la 7ª.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Escúchalo en la radio',
                    text: 'El vaivén Im7 – IV7 (Am7 – D7) es el de *Oye cómo va* y de muchos temas de Santana. Y el Im – bVI – bVII – Im es la columna vertebral de medio repertorio de rock épico y de bandas sonoras.',
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '5-minor-functions',
            title: 'Cadencias en menor',
            summary: 'Cómo se cierra una frase en menor, del jazz al flamenco.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'Las cadencias en menor se parecen a las de mayor, pero la paleta mezclada de la lección anterior da más variedad. Estas son las que más vas a oír:',
                },
                {
                    type: 'table',
                    headers: ['Cadencia', 'Acordes (en La menor)', 'Carácter'],
                    rows: [
                        ['**Perfecta**', 'E7 – Am', 'El final más rotundo.'],
                        ['**II – V – I menor**', 'Bm7(b5) – E7(b9) – Am', 'La del jazz y el bolero.'],
                        ['**Plagal menor**', 'Dm – Am', 'Suave y oscura.'],
                        ['**Eólica**', 'F – G – Am', 'Sin tritono: épica, de rock y de cine.'],
                        ['**Rota**', 'E7 – F', 'El V7 promete Am y entrega el bVI: sorpresa dramática.'],
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Perfecta', bars: [{ c: 'E7', d: 'V7' }, { c: 'Am', d: 'Im' }] },
                        { label: 'II – V – I menor', bars: [{ c: 'Bm7(b5)', d: 'IIm7(b5)' }, { c: 'E7(b9)', d: 'V7' }, { c: 'Am7', d: 'Im7' }] },
                        { label: 'Eólica', bars: [{ c: 'F', d: 'bVI' }, { c: 'G', d: 'bVII' }, { c: 'Am', d: 'Im' }] },
                        { label: 'Rota', bars: [{ c: 'E7', d: 'V7' }, { c: 'FMaj7', d: 'bVIMaj7' }] },
                    ],
                },
                { type: 'heading', text: 'La cadencia andaluza' },
                {
                    type: 'text',
                    text: 'Es la que más nos toca de cerca: **Am – G – F – E**, bajando por grados hasta el acorde mayor del V. Es la base del flamenco y aparece en el rock and roll (*Hit the Road Jack*, *Runaway* de Del Shannon), la música clásica y el pop. Su gracia está en que la frase termina en el **E mayor**, no en Am: se queda suspendida y pide volver a empezar.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [{ label: 'Cadencia andaluza', bars: [{ c: 'Am', d: 'Im' }, { c: 'G', d: 'bVII' }, { c: 'F', d: 'bVI' }, { c: 'E', d: 'V' }] }],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En el flamenco',
                    text: 'En el flamenco se oye más bien al revés: el **E** es el centro y Am – G – F son acordes que vuelven a él. Ese "E con sabor menor" es el modo frigio, y la escala que lo acompaña sale de la menor armónica. Los dos los verás en los niveles VI y IX.',
                },
                { type: 'heading', text: 'La tercera de picardía' },
                {
                    type: 'text',
                    text: 'Un recurso antiguo que sigue funcionando: terminar una pieza en menor con el acorde de tónica **en mayor** (… E7 – A en lugar de E7 – Am). El último acorde suena como una luz que se enciende al final. Bach lo hacía constantemente, y también muchos temas de rock que acaban "a lo grande".',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [{ label: 'Final con picardía', bars: [{ c: 'Dm', d: 'IVm' }, { c: 'E7', d: 'V7' }, { c: 'A', d: 'I (mayor)' }, { c: 'A', d: 'I' }] }],
                },
                {
                    type: 'practice',
                    text: 'Improvisa sobre una base en La menor y cambia a la menor armónica cada vez que aparezca el E7.',
                    href: '/practice?mode=improvisation&trackId=new&key=A&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '5-melodic-analysis',
            title: 'Melodía y armonía',
            summary: 'Qué hace cada nota de una melodía respecto al acorde que suena debajo.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Una melodía no son notas sueltas: cada una tiene una relación con el acorde que suena en ese momento. Algunas son el esqueleto (notas del acorde), otras le dan color (tensiones) y otras son adornos que van de una nota importante a otra. Saber distinguirlas te sirve para sacar temas, para componer y, sobre todo, para que tus solos suenen con intención.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'La pregunta clave',
                    text: 'Para cada nota, pregúntate dos cosas: **¿es del acorde?** y **¿dura mucho o poco?** Una nota larga fuera del acorde es una tensión (color). Una nota corta fuera del acorde es casi siempre un adorno que lleva a otra.',
                },
                { type: 'heading', text: 'Notas del acorde' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['A4'], label: 'Am7: T' }, { pitches: ['C5'], label: 'b3' }, { pitches: ['E5'], label: '5' }, { pitches: ['G5'], label: 'b7' },
                        { pitches: ['F#5'], label: 'D7: 3', bar: true }, { pitches: ['D5'], label: 'T' }, { pitches: ['C5'], label: 'b7' }, { pitches: ['A4'], label: '5' },
                        { pitches: ['B4'], label: 'GMaj7: 3', bar: true }, { pitches: ['D5'], label: '5' }, { pitches: ['F#5'], label: '7' }, { pitches: ['G5'], label: 'T' },
                    ],
                    caption: 'Un II – V – I en Sol solo con notas de los acordes. Suena correcto, pero un poco rígido.',
                    playable: true,
                },
                { type: 'heading', text: 'Notas de paso' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4'], label: 'C: T' }, { pitches: ['D4'], label: 'paso' }, { pitches: ['E4'], label: '3' },
                        { pitches: ['F4'], label: 'paso' }, { pitches: ['G4'], label: '5' },
                    ],
                    caption: 'Rellenan el hueco entre dos notas del acorde por grados. Suelen ir en partes débiles.',
                    playable: true,
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4'], label: 'C: T' }, { pitches: ['D4'], label: 'paso' }, { pitches: ['D#4'], label: 'cromática' }, { pitches: ['E4'], label: '3' },
                    ],
                    caption: 'Si la nota de paso no es de la escala, es **cromática**: el sonido del bebop y del blues.',
                    playable: true,
                },
                { type: 'heading', text: 'Bordaduras' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['B4'], label: 'G: 3' }, { pitches: ['C5'], label: 'bordadura' }, { pitches: ['B4'], label: '3' },
                        { pitches: ['A4'], label: 'bordadura' }, { pitches: ['B4'], label: '3' },
                    ],
                    caption: 'Salir de una nota del acorde a su vecina (por arriba o por abajo) y volver. Es un adorno típico de riffs y melodías vocales.',
                    playable: true,
                },
                { type: 'heading', text: 'Rodear la nota' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['F4'], label: 'arriba' }, { pitches: ['D#4'], label: 'abajo' }, { pitches: ['E4'], label: 'C: 3' },
                        { pitches: ['A4'], label: 'arriba', bar: true }, { pitches: ['F#4'], label: 'abajo' }, { pitches: ['G4'], label: 'C: 5' },
                    ],
                    caption: 'Llegar a una nota del acorde tocando antes la de arriba y la de abajo. En el jazz se llama *enclosure*; con él, cualquier nota del acorde suena como un destino.',
                    playable: true,
                },
                { type: 'heading', text: 'Retardos y anticipaciones' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['F4'], label: 'G7: b7' }, { pitches: ['F4'], label: 'C: retardo', bar: true }, { pitches: ['E4'], label: '3' },
                        { pitches: ['B4'], label: 'G7: 3', bar: true }, { pitches: ['C5'], label: 'anticipación' }, { pitches: ['C5'], label: 'C: T', bar: true },
                    ],
                    caption: 'Retardo: una nota del acorde anterior se queda sonando sobre el nuevo y luego resuelve. Anticipación: la nota del acorde siguiente llega antes de tiempo.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Aplícalo a tus solos',
                    text: 'Elige una nota del acorde como destino de cada frase (la 3ª funciona muy bien) y llega a ella por un camino distinto cada vez: por paso, por bordadura, rodeándola o anticipándola. Con eso, la pentatónica de siempre empieza a sonar a otra cosa.',
                },
            ],
        },

        // ── 5 ────────────────────────────────────────────────────────────────
        {
            id: '5-minor-blues',
            title: 'El blues menor',
            summary: 'Los 12 compases del blues con los acordes de la tonalidad menor.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'El blues del Nivel II era mayor (o, más bien, de dominantes). Su versión **menor** tiene la misma forma de 12 compases pero con **Im7** y **IVm7**, y un final que aprovecha la tonalidad menor: **bVI7 – V7 – Im**. Es más oscuro y dramático, y lo encontrarás en el blues eléctrico y en el jazz: *The Thrill Is Gone* (B.B. King) o *Mr. P.C.* (John Coltrane) usan esta forma.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Blues menor en La. En los compases 9–10, F7 baja medio tono hasta E7 (F7 es, además, el sustituto tritonal del V/V).',
                    sections: [
                        { label: 'Blues menor', bars: [
                            { c: 'Am7', d: 'Im7' }, { c: 'Am7', d: 'Im7' }, { c: 'Am7', d: 'Im7' }, { c: 'Am7', d: 'Im7' },
                            { c: 'Dm7', d: 'IVm7' }, { c: 'Dm7', d: 'IVm7' }, { c: 'Am7', d: 'Im7' }, { c: 'Am7', d: 'Im7' },
                            { c: 'F7', d: 'bVI7' }, { c: 'E7', d: 'V7' }, { c: 'Am7', d: 'Im7' }, { c: 'E7', d: 'V7' },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        'El compás 9 admite variantes: **FMaj7** (más suave), **F7** (más jazz) o el II – V **Bm7(b5) – E7** repartido en los compases 9 y 10.',
                        'El IVm7 a menudo se toca como **IVm9** o **IVm6** para darle más color.',
                        'En *The Thrill Is Gone* el compás 9 es un acorde **mayor** de bVI que baja al V7: el mismo movimiento en versión más sencilla.',
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Qué tocar encima',
                    text: 'La **pentatónica menor** y la **escala de blues** funcionan en los 12 compases. Para sonar más elaborado: menor natural sobre Am7 y Dm7, y menor armónica sobre el E7 (con G#, la 3ª del acorde). Apoyar ese G# justo cuando cambia el acorde es lo que distingue un solo de blues menor con intención.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa sobre un blues menor en La.',
                    href: '/practice?mode=improvisation&trackId=new&key=A&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },

        // ── 6 ────────────────────────────────────────────────────────────────
        {
            id: '5-analysis-blue-bossa',
            title: 'Análisis: Blue Bossa',
            summary: 'Un tema en menor con un viaje de ida y vuelta a otra tonalidad.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: '*Blue Bossa* (Kenny Dorham, 1963) es un clásico de las jam sessions: 16 compases, ritmo de bossa nova y una armonía que resume este nivel. Está en **Do menor** y a mitad de camino se va a **Reb mayor** durante cuatro compases.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Do menor', bars: [
                            { c: 'Cm7', d: 'Im7' }, { c: 'Cm7', d: 'Im7' }, { c: 'Fm7', d: 'IVm7' }, { c: 'Fm7', d: 'IVm7' },
                            { c: 'Dm7(b5)', d: 'IIm7(b5)' }, { c: 'G7(b9)', d: 'V7' }, { c: 'Cm7', d: 'Im7' }, { c: 'Cm7', d: 'Im7' },
                        ] },
                        { label: 'Reb mayor y vuelta', bars: [
                            { c: 'Ebm7', d: 'IIm7 (Reb)' }, { c: 'Ab7', d: 'V7 (Reb)' }, { c: 'DbMaj7', d: 'I (Reb) = bII' }, { c: 'DbMaj7', d: 'bIIMaj7' },
                            { c: 'Dm7(b5)', d: 'IIm7(b5)' }, { c: 'G7(b9)', d: 'V7' }, { c: 'Cm7', d: 'Im7' }, { c: ['Dm7(b5)', 'G7(b9)'], d: ['IIm7(b5)', 'V7'] },
                        ] },
                    ],
                },
                { type: 'heading', text: 'Qué está pasando' },
                {
                    type: 'list',
                    items: [
                        '**Cm7 – Fm7**: tónica y subdominante menor, de la menor natural.',
                        '**Dm7(b5) – G7(b9) – Cm7**: el II – V – I menor completo. El G7 sale de la menor armónica (B natural).',
                        '**Ebm7 – Ab7 – DbMaj7**: un II – V – I **mayor** en Reb. Durante cuatro compases el centro se desplaza: es una **modulación** breve (el tema del Nivel VIII).',
                        'Visto desde Do menor, DbMaj7 es el **bII**, un acorde con nombre propio en la música clásica: el **napolitano**. Está a un semitono de la tónica y da un color muy característico.',
                        'De DbMaj7 se vuelve con el II – V menor: Dm7(b5) está a un semitono de Db, así que el regreso se hace casi sin mover las voces.',
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Para improvisar',
                    text: 'Do menor natural (o dórica, que verás en el Nivel VI) para los compases en Do menor; **Reb mayor** para el bloque Ebm7 – Ab7 – DbMaj7; y Do menor armónica sobre G7(b9). Practica el paso de una escala a otra buscando la nota más cercana: de Cm7 a Ebm7, por ejemplo, la b3 de Cm7 (Eb) es la tónica del acorde siguiente.',
                },
                {
                    type: 'practice',
                    text: 'Practica sobre una base en Do menor.',
                    href: '/practice?mode=improvisation&trackId=new&key=C&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },
    ],
};
