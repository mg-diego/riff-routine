import type { Level } from '../types';

/**
 * Nivel VII — Modos griegos en profundidad. Adapted (with permission) from
 * "Nivel VII: Modos Griegos" and the harmonisation task noted on it.
 */
export const level7: Level = {
    number: 7,
    title: 'Modos en profundidad',
    summary: 'Los modos agrupados por familias de acordes, cómo encontrar la escala mayor de la que sale cada uno y cómo armonizarlos y hacer que suenen como modo.',
    topics: ['Familias de modos', 'Escala madre de cada modo', 'Armonía modal', 'Acordes característicos'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '7-mode-families',
            title: 'Familias de modos',
            summary: 'Qué modo usar sobre cada tipo de acorde y de qué escala mayor sale.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Los siete modos se agrupan según el tipo de acorde sobre el que se usan. Dentro de cada familia, la **nota característica** es lo que los diferencia.',
                },
                {
                    type: 'table',
                    headers: ['Familia', 'Modo', 'Parte del…', 'Se diferencia por'],
                    rows: [
                        ['**Mayor**', 'Jónico', 'I grado', '— (es la escala mayor)'],
                        ['', 'Lidio', 'IV grado', '4ª aumentada (#4)'],
                        ['**Menor**', 'Dórico', 'II grado', '6ª mayor'],
                        ['', 'Frigio', 'III grado', '2ª menor (b2)'],
                        ['', 'Eólico', 'VI grado', '— (es la menor natural)'],
                        ['**Dominante**', 'Mixolidio', 'V grado', '7ª menor (b7)'],
                        ['**Disminuido**', 'Locrio', 'VII grado', '5ª disminuida (b5)'],
                    ],
                },
                { type: 'heading', text: 'Cada modo, en detalle' },
                {
                    type: 'table',
                    headers: ['Modo', 'Fórmula', 'Uso', 'Ejemplo'],
                    rows: [
                        ['**Jónico**', 'T – 2 – 3 – 4 – 5 – 6 – 7', 'Acordes mayores: la escala mayor clásica partiendo del IMaj7.', 'CMaj7 → escala mayor de **Do**'],
                        ['**Dórico**', 'T – 2 – 3m – 4 – 5 – **6** – 7m', 'Acordes menores. Se diferencia de la menor natural en la 6ª mayor. Parte del IIm7.', 'Am7 → escala mayor de **Sol**'],
                        ['**Frigio**', 'T – **2m** – 3m – 4 – 5 – 6m – 7m', 'Acordes menores. Se diferencia de la menor natural en la 2ª menor. Parte del IIIm7.', 'Am7 → escala mayor de **Fa**'],
                        ['**Lidio**', 'T – 2 – 3 – **4aum** – 5 – 6 – 7', 'Acordes mayores. Se diferencia del jónico en la 4ª aumentada. Parte del IVMaj7.', 'CMaj7 → escala mayor de **Sol**'],
                        ['**Mixolidio**', 'T – 2 – 3 – 4 – 5 – 6 – **7m**', 'Acordes dominantes: una escala mayor con 7ª menor. Parte del V7.', 'C7 → escala mayor de **Fa**'],
                        ['**Eólico**', 'T – 2 – 3m – 4 – 5 – 6m – 7m', 'La menor natural o antigua. Parte del VIm7.', 'Am7 → escala mayor de **Do**'],
                        ['**Locrio**', 'T – 2m – 3m – 4 – **5dism** – 6m – 7m', 'Acordes disminuidos o semidisminuidos. Parte del VIIm7(b5).', 'Am7(b5) → escala mayor de **Sib**'],
                    ],
                },
                {
                    type: 'scaleListen',
                    root: 'C',
                    caption: 'Familia mayor y dominante sobre Do: jónico, lidio (#4) y mixolidio (b7).',
                    items: [{ scale: 'major', label: 'Jónico' }, { scale: 'lydian', label: 'Lidio' }, { scale: 'mixolydian', label: 'Mixolidio' }],
                },
                {
                    type: 'scaleListen',
                    root: 'A',
                    caption: 'Familia menor (y disminuida) sobre La: dórico (6), eólico (b6), frigio (b2) y locrio (b5).',
                    items: [{ scale: 'dorian', label: 'Dórico' }, { scale: 'aeolian', label: 'Eólico' }, { scale: 'phrygian', label: 'Frigio' }, { scale: 'locrian', label: 'Locrio' }],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'El truco de la escala madre',
                    text: 'Para tocar un modo no hace falta aprender digitaciones nuevas: busca de qué escala mayor sale y toca sus posiciones, apoyándote en la tónica del modo. **La dórico** es la escala de Sol mayor (La es su II grado); **La frigio**, la de Fa mayor (La es su III); **Do lidio**, la de Sol mayor (Do es su IV).',
                },
                {
                    type: 'intervalDrill',
                    mode: 'parentScale',
                    title: '¿De qué escala mayor sale cada modo?',
                    items: [
                        { root: 'A', mode: 'dorian' }, { root: 'A', mode: 'phrygian' }, { root: 'C', mode: 'lydian' }, { root: 'C', mode: 'mixolydian' },
                        { root: 'E', mode: 'dorian' }, { root: 'B', mode: 'phrygian' }, { root: 'D', mode: 'locrian' }, { root: 'G', mode: 'mixolydian' },
                        { root: 'F#', mode: 'aeolian' }, { root: 'Bb', mode: 'lydian' },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '7-modal-harmony',
            title: 'Armonizar los modos',
            summary: 'El campo armónico de cada modo y sus acordes característicos.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Cada modo tiene su campo armónico: son los mismos acordes que los de su escala madre, pero empezando por otro grado. Lo que cambia es el **centro**. Para que una progresión suene a un modo, y no a su escala madre, hay que reforzar la tónica del modo y usar los **acordes característicos**: los que contienen la nota característica.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Nota característica', 'Acordes característicos (sobre La)'],
                    rows: [
                        ['**Lidio**', '#4 (Re#)', 'I (AMaj7) – II (B7) – VII (G#m7)'],
                        ['**Mixolidio**', 'b7 (Sol)', 'I (A7) – Vm7 (Em7) – bVIIMaj7 (GMaj7)'],
                        ['**Dórico**', '6 (Fa#)', 'Im7 (Am7) – IIm7 (Bm7) – IV7 (D7)'],
                        ['**Frigio**', 'b2 (Sib)', 'Im7 (Am7) – bIIMaj7 (BbMaj7) – bVIIm7 (Gm7)'],
                        ['**Eólico**', 'b6 (Fa)', 'Im7 (Am7) – IVm7 (Dm7) – bVIMaj7 (FMaj7)'],
                        ['**Locrio**', 'b5 (Mib)', 'Im7(b5) (Am7(b5)) – bIIIm7 (Cm7) – bVMaj7 (EbMaj7)'],
                    ],
                    caption: 'Una progresión que va del I a uno de sus acordes característicos y vuelve deja claro el modo.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'La lidio', bars: [{ c: 'AMaj7', d: 'I' }, { c: 'B7', d: 'II7' }, { c: 'AMaj7', d: 'I' }, { c: 'G#m7', d: 'VIIm7' }] },
                        { label: 'La mixolidio', bars: [{ c: 'A7', d: 'I7' }, { c: 'GMaj7', d: 'bVIIMaj7' }, { c: 'DMaj7', d: 'IVMaj7' }, { c: 'A7', d: 'I7' }] },
                        { label: 'La dórico', bars: [{ c: 'Am7', d: 'Im7' }, { c: 'D7', d: 'IV7' }, { c: 'Am7', d: 'Im7' }, { c: 'D7', d: 'IV7' }] },
                        { label: 'La frigio', bars: [{ c: 'Am7', d: 'Im7' }, { c: 'BbMaj7', d: 'bIIMaj7' }, { c: 'Am7', d: 'Im7' }, { c: 'Gm7', d: 'bVIIm7' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Qué evitar',
                    text: 'El acorde que contiene el **tritono** de la escala madre tiende a llevar al centro de esa escala: en La dórico (escala de Sol), el D7 tiene el tritono Fa#–Do, y si resuelve con fuerza en G el oído oirá Sol mayor. Úsalo volviendo siempre al Im7 y sin cadencias V7 – I de la escala madre.',
                },
                { type: 'heading', text: 'Ejercicio: armonizar modos' },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada modo',
                    items: [
                        { root: 'A', scale: 'lydian' }, { root: 'G', scale: 'mixolydian' }, { root: 'B', scale: 'phrygian' },
                        { root: 'D', scale: 'locrian' }, { root: 'E', scale: 'dorian' },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'degreeChord',
                    title: 'Escribe la tétrada de cada grado del modo',
                    items: [
                        { key: 'A', scale: 'lydian', degree: 1 }, { key: 'A', scale: 'lydian', degree: 2 }, { key: 'A', scale: 'lydian', degree: 4 },
                        { key: 'G', scale: 'mixolydian', degree: 1 }, { key: 'G', scale: 'mixolydian', degree: 5 }, { key: 'G', scale: 'mixolydian', degree: 7 },
                        { key: 'B', scale: 'phrygian', degree: 2 }, { key: 'B', scale: 'phrygian', degree: 7 },
                        { key: 'D', scale: 'locrian', degree: 1 }, { key: 'D', scale: 'locrian', degree: 5 },
                        { key: 'E', scale: 'dorian', degree: 4 }, { key: 'E', scale: 'dorian', degree: 6 },
                    ],
                },
                {
                    type: 'fretboard',
                    caption: 'Mi dórico: las notas de Re mayor con la tónica en Mi. La 6ª mayor (Do#) es la nota que hay que hacer sonar.',
                    items: [
                        { root: 'E', scale: 'dorian', from: 0 },
                        { root: 'E', scale: 'dorian', from: 4 },
                        { root: 'E', scale: 'dorian', from: 7 },
                        { root: 'E', scale: 'dorian', from: 9 },
                    ],
                },
                {
                    type: 'practice',
                    text: 'Elige un modo, graba (o busca) un bucle con su I y un acorde característico e improvisa sobre él.',
                    href: '/practice?mode=improvisation&trackId=new&key=E&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '7-ear',
            title: 'Entrena el oído: modos por familias',
            summary: 'Distinguir los modos dentro de cada familia.',
            minutes: 8,
            blocks: [
                { type: 'earQuiz', mode: 'scale', title: 'Familia mayor y dominante: ¿jónico, lidio o mixolidio?', options: ['major', 'lydian', 'mixolydian'], rounds: 9 },
                { type: 'earQuiz', mode: 'scale', title: 'Familia menor: ¿dórico, frigio, eólico o locrio?', options: ['dorian', 'phrygian', 'aeolian', 'locrian'], rounds: 12 },
            ],
        },
    ],
};
