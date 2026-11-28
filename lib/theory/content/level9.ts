import type { Level } from '../types';

/**
 * Nivel IX — Escalas avanzadas. The Hirajoshi lesson is adapted (with
 * permission) from "Escala Hirajoshi"; the modes of the harmonic and melodic
 * minor and of the Hirajoshi aren't in the scanned material and were written
 * for the app. Rhythm reading (in the original footer) lives in levels I–II.
 */
export const level9: Level = {
    number: 9,
    title: 'Escalas avanzadas',
    summary: 'Los modos de la menor armónica y de la menor melódica, las escalas del jazz sobre dominantes, y la escala Hirajoshi japonesa con sus modos.',
    topics: ['Modos de la menor armónica', 'Modos de la menor melódica', 'Escala alterada', 'Hirajoshi y sus modos'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '9-harmonic-minor-modes',
            title: 'Modos de la menor armónica',
            summary: 'Siete modos nuevos; el más usado, la frigia dominante.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Igual que la escala mayor da los siete modos griegos, **cualquier escala de siete notas** da siete modos: basta con tomar cada grado como tónica. Con la menor armónica salen siete escalas con nombres que describen su diferencia con el modo griego más parecido ("locria ♮6" = locria con la 6ª natural).',
                },
                {
                    type: 'table',
                    headers: ['Grado', 'Modo', 'Fórmula', 'Acorde', 'Uso'],
                    rows: [
                        ['I', '**Menor armónica**', 'T – 2 – b3 – 4 – 5 – b6 – 7', 'mMaj7', 'Im(Maj7); sonido clásico o "árabe"'],
                        ['II', '**Locria ♮6**', 'T – b2 – b3 – 4 – b5 – **6** – b7', 'm7(b5)', 'IIm7(b5) de la tonalidad menor'],
                        ['III', '**Jónica #5**', 'T – 2 – 3 – 4 – **#5** – 6 – 7', 'Maj7(#5)', 'bIIIMaj7(#5)'],
                        ['IV', '**Dórica #4**', 'T – 2 – b3 – **#4** – 5 – 6 – b7', 'm7', 'IVm7; sonido gitano o de Europa del Este'],
                        ['V', '**Frigia dominante**', 'T – b2 – **3** – 4 – 5 – b6 – b7', '7', 'V7 que resuelve en menor; flamenco, metal, música árabe'],
                        ['VI', '**Lidia #2**', 'T – **#2** – 3 – #4 – 5 – 6 – 7', 'Maj7', 'bVIMaj7; color muy exótico'],
                        ['VII', '**Superlocria bb7**', 'T – b2 – b3 – b4 – b5 – b6 – **bb7**', '°7', 'VII°7 (función dominante)'],
                    ],
                    caption: 'En La menor armónica: La, Si locria ♮6, Do jónica #5, Re dórica #4, Mi frigia dominante, Fa lidia #2, Sol# superlocria bb7.',
                },
                {
                    type: 'scaleListen',
                    root: 'E',
                    caption: 'Los modos más útiles de la menor armónica, sobre Mi.',
                    items: [{ scale: 'harmonicMinor' }, { scale: 'phrygianDominant' }, { scale: 'locrianNat6' }, { scale: 'dorianSharp4' }, { scale: 'lydianSharp2' }],
                },
                { type: 'heading', text: 'La frigia dominante' },
                {
                    type: 'text',
                    text: 'Es el modo que se usa de verdad, y mucho: la escala para el **V7 de una tonalidad menor** (E7 → Am). Es un frigio con la **3ª mayor**, o un mixolidio con **b2 y b6**: sobre el acorde dominante da las tensiones **b9** y **b13**, que empujan con fuerza hacia la tónica menor.',
                },
                {
                    type: 'staff',
                    groups: ['E4', 'F4', 'G#4', 'A4', 'B4', 'C5', 'D5', 'E5'].map(p => ({ pitches: [p] })),
                    caption: 'Mi frigia dominante (las notas de La menor armónica desde Mi). El salto Fa – Sol# de tono y medio le da su sonido.',
                    playable: true,
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'La **cadencia andaluza** bajando hasta un Mi mayor: sobre ese E7, la frigia dominante es la escala natural. Es la base armónica del flamenco.',
                    sections: [
                        { label: 'Cadencia andaluza · La menor', bars: [{ c: 'Am', d: 'Im' }, { c: 'G', d: 'bVII' }, { c: 'F', d: 'bVI' }, { c: 'E7', d: 'V7' }] },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: 'Mi frigia dominante en el mástil.',
                    items: [
                        { root: 'E', scale: 'phrygianDominant', from: 0 },
                        { root: 'E', scale: 'phrygianDominant', from: 4 },
                        { root: 'E', scale: 'phrygianDominant', from: 7 },
                        { root: 'E', scale: 'phrygianDominant', from: 12 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'La escala madre, otra vez',
                    text: 'Para tocar la frigia dominante de Mi, toca **La menor armónica** apoyándote en Mi: sale de su V grado. Lo mismo con los demás modos: locria ♮6 = menor armónica un tono por debajo, superlocria bb7 = menor armónica medio tono por encima.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'parentScale',
                    title: '¿De qué menor armónica sale cada modo? (escribe su tónica)',
                    items: [
                        { root: 'E', mode: 'phrygianDominant' }, { root: 'B', mode: 'phrygianDominant' }, { root: 'A', mode: 'phrygianDominant' },
                        { root: 'B', mode: 'locrianNat6' }, { root: 'D', mode: 'dorianSharp4' }, { root: 'G#', mode: 'superlocrianBb7' },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada escala',
                    items: [
                        { root: 'E', scale: 'phrygianDominant' }, { root: 'A', scale: 'phrygianDominant' }, { root: 'B', scale: 'phrygianDominant' },
                        { root: 'D', scale: 'dorianSharp4' },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '9-melodic-minor-modes',
            title: 'Modos de la menor melódica',
            summary: 'Las escalas del jazz: lidia dominante, locria ♮2 y alterada.',
            minutes: 14,
            blocks: [
                {
                    type: 'text',
                    text: 'Aquí la menor melódica es la versión "jazz": **igual al subir que al bajar** (T – 2 – b3 – 4 – 5 – 6 – 7). Sus modos son la base de la improvisación moderna sobre dominantes y semidisminuidos.',
                },
                {
                    type: 'table',
                    headers: ['Grado', 'Modo', 'Fórmula', 'Acorde', 'Uso'],
                    rows: [
                        ['I', '**Menor melódica**', 'T – 2 – b3 – 4 – 5 – 6 – 7', 'mMaj7', 'Im6, ImMaj7: tónica menor'],
                        ['II', '**Dórica b2**', 'T – **b2** – b3 – 4 – 5 – 6 – b7', 'm7', 'acordes m7 y sus4(b9)'],
                        ['III', '**Lidia aumentada**', 'T – 2 – 3 – #4 – **#5** – 6 – 7', 'Maj7(#5)', 'Maj7(#5)'],
                        ['IV', '**Lidia dominante**', 'T – 2 – 3 – **#4** – 5 – 6 – **b7**', '7', 'dominantes que **no** resuelven una quinta abajo: sustitutos tritonales, IV7, bVII7; acordes 7(#11)'],
                        ['V', '**Mixolidia b6**', 'T – 2 – 3 – 4 – 5 – **b6** – b7', '7', 'V7 hacia un acorde menor, 7(b13)'],
                        ['VI', '**Locria ♮2**', 'T – **2** – b3 – 4 – b5 – b6 – b7', 'm7(b5)', 'semidisminuidos (IIm7(b5) en menor): la 9ª natural suena mejor que la b9 del locrio'],
                        ['VII', '**Alterada** (superlocria)', 'T – b2 – #2 – 3 – #4 – #5 – b7', '7alt', 'V7alt: dominantes con todas las tensiones alteradas (b9, #9, #11, b13)'],
                    ],
                    caption: 'En Do menor melódica: Do, Re dórica b2, Mib lidia aumentada, Fa lidia dominante, Sol mixolidia b6, La locria ♮2, Si alterada.',
                },
                {
                    type: 'scaleListen',
                    root: 'G',
                    caption: 'Sobre un bordón en Sol: mixolidio (el dominante "normal") frente a lidia dominante, mixolidia b6 y alterada.',
                    items: [{ scale: 'mixolydian' }, { scale: 'lydianDominant' }, { scale: 'mixolydianB6' }, { scale: 'altered' }],
                },
                { type: 'heading', text: 'La escala alterada' },
                {
                    type: 'text',
                    text: 'Sobre un dominante, la alterada contiene la **tónica, la 3ª y la b7** (las notas que definen el acorde) y **todas las tensiones alteradas**: b9, #9, #11 (b5) y b13 (#5). Es la máxima tensión posible antes de resolver. En el cifrado aparece como **7alt** o con las tensiones: G7(b9, #9, b13).',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G4'], label: 'T' }, { pitches: ['Ab4'], label: 'b9' }, { pitches: ['A#4'], label: '#9' }, { pitches: ['B4'], label: '3' },
                        { pitches: ['C#5'], label: '#11' }, { pitches: ['D#5'], label: 'b13' }, { pitches: ['F5'], label: 'b7' }, { pitches: ['G5'], label: 'T' },
                    ],
                    caption: 'Sol alterada leída desde el acorde G7: son las notas de La bemol menor melódica, escritas como tensiones de G7.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Atajos para encontrarlas',
                    text: '**Alterada** = menor melódica **medio tono por encima** (Sol alterada = Lab menor melódica). **Lidia dominante** = menor melódica **una quinta por encima** (Sol lidia dominante = Re menor melódica). **Locria ♮2** = menor melódica **una tercera menor por encima** (Si locria ♮2 = Re menor melódica). Con una sola digitación cubres tres situaciones.',
                },
                { type: 'heading', text: 'II – V – I menor con estos modos' },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Bm7(b5): Si locria ♮2 · E7alt: Mi alterada · Am6: La menor melódica. Tres escalas, que salen de Re, Fa y La menor melódica.',
                    sections: [
                        { label: 'La menor', bars: [{ c: 'Bm7(b5)', d: 'IIm7(b5)' }, { c: 'E7alt', d: 'V7alt' }, { c: 'Am6', d: 'Im6' }, { c: 'Am6', d: 'Im6' }] },
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'En mayor, el sustituto tritonal Db7 pide **lidia dominante** (su #11, Sol, es la quinta del G7 al que sustituye) y el V7 que resuelve puede tocarse con la **alterada**.',
                    sections: [
                        { label: 'Do mayor', bars: [{ c: 'Dm7', d: 'IIm7' }, { c: 'Db7', d: 'susV/I · lidia dom.' }, { c: 'CMaj7', d: 'I' }, { c: ['Dm7', 'G7alt'], d: ['IIm7', 'V7 · alterada'] }, { c: 'CMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: 'Sol alterada (las notas de Lab menor melódica, con la tónica en Sol).',
                    items: [
                        { root: 'G', scale: 'altered', from: 2 },
                        { root: 'G', scale: 'altered', from: 5 },
                        { root: 'G', scale: 'altered', from: 8 },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: 'Sol lidia dominante (las notas de Re menor melódica).',
                    items: [
                        { root: 'G', scale: 'lydianDominant', from: 2 },
                        { root: 'G', scale: 'lydianDominant', from: 5 },
                        { root: 'G', scale: 'lydianDominant', from: 9 },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'parentScale',
                    title: '¿De qué menor melódica sale cada modo? (escribe su tónica)',
                    items: [
                        { root: 'G', mode: 'altered' }, { root: 'E', mode: 'altered' }, { root: 'B', mode: 'altered' },
                        { root: 'G', mode: 'lydianDominant' }, { root: 'Db', mode: 'lydianDominant' }, { root: 'F', mode: 'lydianDominant' },
                        { root: 'B', mode: 'locrianNat2' }, { root: 'E', mode: 'locrianNat2' },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada escala',
                    items: [
                        { root: 'C', scale: 'lydianDominant' }, { root: 'G', scale: 'lydianDominant' }, { root: 'B', scale: 'locrianNat2' },
                        { root: 'G', scale: 'mixolydianB6' },
                    ],
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '9-hirajoshi',
            title: 'La escala Hirajoshi',
            summary: 'Una pentatónica japonesa de cinco notas.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'La **Hirajoshi** es una escala **pentatónica** (cinco notas) de origen japonés, ligada a la afinación tradicional del koto. Su fórmula es **T – 2 – b3 – 5 – b6**: en La, **La, Si, Do, Mi, Fa**.',
                },
                {
                    type: 'noteRow',
                    notes: ['La', 'Si', 'Do', 'Mi', 'Fa', 'La'],
                    steps: ['T', 'S', '2T', 'S', '2T'],
                    highlight: [1, 2, 3, 4],
                    caption: 'Dos semitonos (Si–Do y Mi–Fa) y dos saltos de tercera mayor: de ahí su sonido característico.',
                },
                {
                    type: 'staff',
                    groups: ['A4', 'B4', 'C5', 'E5', 'F5', 'A5'].map(p => ({ pitches: [p] })),
                    caption: 'La Hirajoshi.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'De dónde salen sus notas',
                    text: 'Es la **menor natural sin la 4ª ni la 7ª** (La menor sin Re ni Sol). Por eso encaja sobre acordes **menores** (Am, Am(add9)), y sus cinco notas forman además un **FMaj7(#11)** (Fa, La, Do, Mi, Si): sobre ese acorde suena muy moderna.',
                },
                {
                    type: 'fretboard',
                    caption: 'Cinco posiciones de La Hirajoshi, desde los trastes I, V, VII, VIII y XII.',
                    items: [
                        { root: 'A', scale: 'hirajoshi', from: 1, span: 6 },
                        { root: 'A', scale: 'hirajoshi', from: 5, span: 6 },
                        { root: 'A', scale: 'hirajoshi', from: 7, span: 6 },
                        { root: 'A', scale: 'hirajoshi', from: 8, span: 6 },
                        { root: 'A', scale: 'hirajoshi', from: 12, span: 6 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Cómo sacarle partido',
                    text: 'Toca las posiciones diciendo el grado de cada nota, como con las demás escalas. Al improvisar, deja sonar los **semitonos** (2–b3 y 5–b6) y los saltos grandes: son lo que la diferencia de la pentatónica menor que ya conoces.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada escala Hirajoshi',
                    items: [
                        { root: 'A', scale: 'hirajoshi' }, { root: 'E', scale: 'hirajoshi' }, { root: 'D', scale: 'hirajoshi' },
                        { root: 'B', scale: 'hirajoshi' }, { root: 'G', scale: 'hirajoshi' }, { root: 'C', scale: 'hirajoshi' },
                    ],
                },
                {
                    type: 'practice',
                    text: 'Improvisa con la Hirajoshi sobre un backing track en La menor.',
                    href: '/practice?mode=improvisation&trackId=new&key=A&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '9-hirajoshi-modes',
            title: 'Modos de la Hirajoshi',
            summary: 'Cinco escalas japonesas con las mismas cinco notas.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Como cualquier escala, la Hirajoshi tiene tantos modos como notas: **cinco**. Algunos tienen nombre propio en la música tradicional japonesa (**Iwato**, **In**), aunque los nombres varían mucho según la fuente; lo fiable es la fórmula.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Desde (La Hirajoshi)', 'Fórmula', 'Encaja sobre'],
                    rows: [
                        ['**1 · Hirajoshi**', 'La: La Si Do Mi Fa', 'T – 2 – b3 – 5 – b6', 'Am, Am(add9)'],
                        ['**2 · Iwato**', 'Si: Si Do Mi Fa La', 'T – b2 – 4 – b5 – b7', 'Bm7(b5) (sin la 3ª): el más oscuro'],
                        ['**3**', 'Do: Do Mi Fa La Si', 'T – 3 – 4 – 6 – 7', 'CMaj7 con la 4ª como color, o Csus'],
                        ['**4 · In**', 'Mi: Mi Fa La Si Do', 'T – b2 – 4 – 5 – b6', 'Esus4(b9), contextos frigios: el sonido "japonés" más reconocible'],
                        ['**5**', 'Fa: Fa La Si Do Mi', 'T – 3 – #4 – 5 – 7', 'FMaj7(#11): una pentatónica lidia'],
                    ],
                    caption: 'Las cinco notas son siempre las mismas; cambia cuál haces sonar como tónica.',
                },
                {
                    type: 'scaleListen',
                    root: 'E',
                    caption: 'Los cinco modos sobre Mi, para compararlos con la misma tónica.',
                    items: [{ scale: 'hirajoshi' }, { scale: 'iwato' }, { scale: 'hirajoshi3' }, { scale: 'inScale' }, { scale: 'hirajoshi5' }],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'La escala In',
                    text: 'El 4º modo, **In** (también llamado Miyako-bushi), es el que más se asocia a la música japonesa tradicional. Es un **frigio** sin la b3 ni la b7: sobre un acorde de Mi con cuarta suspendida, o en una tonalidad menor apoyándote en el V, suena inmediatamente.',
                },
                {
                    type: 'fretboard',
                    caption: 'Mi In (las notas de La Hirajoshi con la tónica en Mi).',
                    items: [
                        { root: 'E', scale: 'inScale', from: 0, span: 6 },
                        { root: 'E', scale: 'inScale', from: 5, span: 6 },
                        { root: 'E', scale: 'inScale', from: 7, span: 6 },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: 'Si Iwato.',
                    items: [
                        { root: 'B', scale: 'iwato', from: 1, span: 6 },
                        { root: 'B', scale: 'iwato', from: 6, span: 6 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Un mismo dibujo, cinco sonidos',
                    text: 'Con las posiciones de La Hirajoshi ya tocas todos sus modos. Graba un bajo pedal en Mi y toca esas posiciones apoyándote en Mi (modo In); luego cambia el pedal a Fa (5º modo) o a Si (Iwato) sin cambiar de dibujo.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'parentScale',
                    title: '¿De qué Hirajoshi sale cada modo? (escribe su tónica)',
                    items: [
                        { root: 'E', mode: 'inScale' }, { root: 'B', mode: 'iwato' }, { root: 'F', mode: 'hirajoshi5' },
                        { root: 'A', mode: 'inScale' }, { root: 'F#', mode: 'iwato' }, { root: 'C', mode: 'hirajoshi3' },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada modo',
                    items: [
                        { root: 'E', scale: 'inScale' }, { root: 'A', scale: 'inScale' }, { root: 'B', scale: 'iwato' }, { root: 'D', scale: 'inScale' },
                    ],
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '9-ear',
            title: 'Entrena el oído: escalas avanzadas',
            summary: 'Los modos de las menores y las escalas exóticas.',
            minutes: 8,
            blocks: [
                { type: 'earQuiz', mode: 'scale', title: 'Sobre un dominante: ¿qué escala suena?', options: ['mixolydian', 'phrygianDominant', 'lydianDominant', 'altered'], rounds: 8 },
                { type: 'earQuiz', mode: 'scale', title: 'Pentatónicas: ¿cuál suena?', options: ['pentatonicMinor', 'blues', 'hirajoshi', 'inScale'], rounds: 8 },
            ],
        },
    ],
};
