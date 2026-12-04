import type { Level } from '../types';

/**
 * Nivel IX — Escalas avanzadas. Written for the app: the modes of the harmonic
 * and melodic minor (the jazz scales over dominants) and the Hirajoshi
 * pentatonic with its modes.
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
                        ['I', '**Menor armónica**', 'T – 2 – b3 – 4 – 5 – b6 – 7', 'mMaj7', 'Im(Maj7); sonido clásico y neoclásico'],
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
                    caption: 'La **cadencia andaluza** del Nivel V: sobre el E7 final, la frigia dominante es la escala natural. Es el sonido del flamenco.',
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
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '9-hirajoshi',
            title: 'La escala Hirajoshi',
            summary: 'Una pentatónica japonesa que se toca con las mismas manos que la de siempre.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'No todas las pentatónicas son la mayor y la menor. La **Hirajoshi**, asociada a la afinación tradicional del koto japonés, también tiene cinco notas, pero colocadas de forma que aparecen **dos semitonos**. La han popularizado en la guitarra eléctrica músicos como Marty Friedman o Jason Becker.',
                },
                {
                    type: 'noteRow',
                    notes: ['A', 'B', 'C', 'E', 'F', 'A'],
                    steps: ['T', 'S', '2T', 'S', '2T'],
                    highlight: [1, 2, 3, 4],
                    caption: 'Fórmula: T – 2 – b3 – 5 – b6. Dos semitonos (B–C y E–F) y dos saltos de tercera mayor.',
                },
                {
                    type: 'table',
                    headers: ['', 'T', '2', 'b3', '4', '5', 'b6', 'b7'],
                    rows: [
                        ['**Pentatónica menor**', 'A', '—', 'C', 'D', 'E', '—', 'G'],
                        ['**Hirajoshi**', 'A', 'B', 'C', '—', 'E', 'F', '—'],
                    ],
                    caption: 'Comparada con la pentatónica menor: la 4 se cambia por la 2 y la b7 por la b6.',
                },
                {
                    type: 'staff',
                    groups: ['A4', 'B4', 'C5', 'E5', 'F5', 'A5'].map(p => ({ pitches: [p] })),
                    caption: 'La Hirajoshi.',
                    playable: true,
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Pentatónica menor frente a Hirajoshi sobre el mismo bordón.',
                    items: [{ scale: 'pentatonicMinor' }, { scale: 'hirajoshi' }],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Sobre qué acordes funciona',
                    text: 'Sus notas son las de La menor natural quitando la 4ª y la 7ª, así que encaja sobre acordes **menores** (Am, Am(add9)) y sobre el **bVI** de la tonalidad menor: A, B, C, E y F forman un **FMaj7(#11)**. Sobre ese acorde suena moderna y abierta.',
                },
                {
                    type: 'fretboard',
                    caption: 'La Hirajoshi en tres posiciones.',
                    items: [
                        { root: 'A', scale: 'hirajoshi', from: 5, span: 6 },
                        { root: 'A', scale: 'hirajoshi', from: 7, span: 6 },
                        { root: 'A', scale: 'hirajoshi', from: 12, span: 6 },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Cómo sacarle partido',
                    text: 'Al tener semitonos y saltos grandes, se presta a tocar **dos notas por cuerda** con saltos de cuerda, o a usar ligados y bends de medio tono (B→C, E→F). Prueba a improvisar con la pentatónica de siempre y cambiar a la Hirajoshi en la última frase: el contraste es inmediato.',
                },
                {
                    type: 'practice',
                    text: 'Improvisa con la Hirajoshi sobre una base en La menor.',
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
            ],
        },
    ],
};
