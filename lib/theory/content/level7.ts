import type { Level } from '../types';

/**
 * Nivel VII — Modos en profundidad. Written for the app: two ways of thinking
 * a mode (parent scale and parallel), modal harmony (characteristic chords,
 * the tritone to avoid) and writing riffs and vamps in a mode.
 */
export const level7: Level = {
    number: 7,
    title: 'Modos en profundidad',
    summary: 'Dos formas de pensar un modo para encontrarlo rápido en el mástil, cómo armonizarlo para que suene a modo y no a tonalidad, y cómo componer riffs y bases modales.',
    topics: ['Escala madre y paralelo', 'Armonía modal', 'Riffs y vamps modales'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '7-mode-families',
            title: 'Dos formas de pensar un modo',
            summary: 'Desde su escala madre o comparándolo con la mayor y la menor: cuándo conviene cada una.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Supón que te piden un solo en **Mi dórico**. Puedes llegar a sus notas por dos caminos, y conviene dominar los dos: uno es rápido en el mástil, el otro te dice cómo suena.',
                },
                { type: 'heading', text: '1. Desde la escala madre' },
                {
                    type: 'text',
                    text: 'Cada modo sale de una escala mayor empezada en otro grado: el dórico es el 2º, el frigio el 3º, el lidio el 4º, el mixolidio el 5º, el eólico el 6º y el locrio el 7º. Así que **Mi dórico tiene las notas de Re mayor** (Mi es el 2º grado de Re). Si ya sabes tocar Re mayor por todo el mástil, sabes tocar Mi dórico: mismas posiciones, otra nota de referencia.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Grado de la escala madre', 'Para encontrarla, desde la tónica del modo…', 'Ejemplo'],
                    rows: [
                        ['**Dórico**', '2º', 'baja un tono', 'E dórico → D mayor'],
                        ['**Frigio**', '3º', 'baja una 3ª mayor', 'E frigio → C mayor'],
                        ['**Lidio**', '4º', 'baja una 4ª justa (o sube una 5ª)', 'F lidio → C mayor'],
                        ['**Mixolidio**', '5º', 'sube una 4ª justa', 'A mixolidio → D mayor'],
                        ['**Eólico**', '6º', 'sube una 3ª menor', 'E eólico → G mayor'],
                        ['**Locrio**', '7º', 'sube un semitono', 'B locrio → C mayor'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'La ventaja y la trampa',
                    text: 'La ventaja: no aprendes digitaciones nuevas. La trampa: es muy fácil acabar tocando "Re mayor" sin darte cuenta, con las frases resolviendo en D. Para que suene a Mi dórico, empieza y termina las frases en E y deja oír su nota característica (C#).',
                },
                {
                    type: 'fretboard',
                    caption: 'E dórico: las mismas casillas que D mayor, con la tónica en E.',
                    items: [
                        { root: 'E', scale: 'dorian', from: 0 },
                        { root: 'E', scale: 'dorian', from: 7 },
                    ],
                },
                { type: 'heading', text: '2. En paralelo' },
                {
                    type: 'text',
                    text: 'La otra forma es la de la lección anterior: comparar el modo con la escala **mayor o menor de su misma tónica** y cambiar una nota. Mi dórico = Mi menor natural con la 6ª mayor (C# en lugar de C). Esta forma es más lenta para encontrar notas, pero te dice exactamente **qué tiene de especial** el modo y qué nota debes subrayar.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Es como…', 'pero con'],
                    rows: [
                        ['**Lidio**', 'la escala mayor', '#4'],
                        ['**Mixolidio**', 'la escala mayor', 'b7'],
                        ['**Dórico**', 'la menor natural', '6 mayor'],
                        ['**Frigio**', 'la menor natural', 'b2'],
                        ['**Locrio**', 'la menor natural', 'b2 y b5'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cuál usar',
                    text: 'Para **tocar**, la escala madre (encuentras las notas al instante). Para **pensar el sonido**, el paralelo (sabes qué nota hace que el modo sea ese modo). Los buenos improvisadores pasan de una a otra sin darse cuenta.',
                },
                {
                    type: 'scaleListen',
                    root: 'E',
                    caption: 'Mi menor natural, Mi dórico y Mi frigio: la misma base menor con una nota distinta.',
                    items: [{ scale: 'aeolian', label: 'Eólico' }, { scale: 'dorian', label: 'Dórico' }, { scale: 'phrygian', label: 'Frigio' }],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '7-modal-harmony',
            title: 'Que suene a modo',
            summary: 'Qué acordes refuerzan un modo y cuál lo convierte en otra tonalidad.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Cada modo tiene siete acordes, los mismos que su escala madre. El problema es que con esos acordes el oído tiende a irse a la escala madre: si tocas Em7 – A7 – DMaj7, aunque empieces en Em, acabarás oyendo Re mayor. Para que un modo suene como tal hay que elegir bien.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Dos reglas',
                    text: '1) Vuelve una y otra vez al acorde del **I del modo**. 2) Usa los acordes que contienen la **nota característica** y evita el que contiene el **tritono** de la escala madre en función de dominante: si ese acorde resuelve, el centro se va con él.',
                },
                {
                    type: 'table',
                    headers: ['Modo (sobre A)', 'Nota característica', 'Acordes que lo refuerzan', 'Cuidado con'],
                    rows: [
                        ['**Lidio**', 'D#', 'B (II mayor, sin 7ª), G#m7 (VIIm7)', 'B7 resolviendo en E'],
                        ['**Mixolidio**', 'G', 'G (bVII), Em (Vm), D (IV)', 'A7 resolviendo en D, y E mayor (lo vuelve jónico)'],
                        ['**Dórico**', 'F#', 'D7 / D (IV mayor), Bm7 (IIm7)', 'resolver D7 en G'],
                        ['**Frigio**', 'Bb', 'Bb (bII), Gm7 (bVIIm7), Dm7 (IVm7)', 'resolver C7 en F'],
                        ['**Eólico**', 'F', 'F (bVI), Dm7 (IVm7), G (bVII)', 'G7 resolviendo en C'],
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Vamps de dos acordes: el I del modo y uno que lleva su nota característica.',
                    sections: [
                        { label: 'A lidio', bars: [{ c: 'AMaj7', d: 'I' }, { c: 'B/A', d: 'II/I' }, { c: 'AMaj7', d: 'I' }, { c: 'B/A', d: 'II/I' }] },
                        { label: 'A mixolidio', bars: [{ c: 'A', d: 'I' }, { c: 'G', d: 'bVII' }, { c: 'D', d: 'IV' }, { c: 'A', d: 'I' }] },
                        { label: 'A dórico', bars: [{ c: 'Am7', d: 'Im7' }, { c: 'D7', d: 'IV7' }, { c: 'Am7', d: 'Im7' }, { c: 'D7', d: 'IV7' }] },
                        { label: 'A frigio', bars: [{ c: 'Am', d: 'Im' }, { c: 'Bb', d: 'bII' }, { c: 'Am', d: 'Im' }, { c: 'Bb', d: 'bII' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'El bajo pedal',
                    text: 'El truco más fiable es dejar **la tónica del modo en el bajo** todo el rato y mover los acordes por encima (B/A en el lidio). Con el bajo clavado en A, el oído no tiene dónde escaparse.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Con una cuerda al aire',
                    text: 'La guitarra tiene bajos pedales gratis: las cuerdas al aire. Toca la 5ª cuerda al aire (A) y, por encima, acordes en las cuerdas agudas. Con A abajo y formas de G, D o Bb arriba tendrás vamps mixolidios o frigios al instante.',
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '7-modal-riffs',
            title: 'Riffs y bases modales',
            summary: 'Componer en un modo: del power chord al vamp de funk.',
            minutes: 9,
            blocks: [
                {
                    type: 'text',
                    text: 'Buena parte del rock y del metal es modal aunque nadie lo llame así: un riff que gira alrededor de una nota y usa unas pocas más. Saber qué modo estás usando te ayuda a componer riffs con un carácter concreto y a saber qué tocar encima.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Movimiento típico (sobre E)', 'Suena a…'],
                    rows: [
                        ['**Frigio**', 'E5 – F5 – E5', 'Metal, thrash, flamenco: el semitono sobre la tónica.'],
                        ['**Eólico**', 'E5 – C5 – D5 – E5', 'Rock épico, power metal.'],
                        ['**Dórico**', 'Em – A – Em – A', 'Funk, rock psicodélico, Santana.'],
                        ['**Mixolidio**', 'E – D – A – E', 'Rock clásico, AC/DC, sureño.'],
                        ['**Lidio**', 'E – F#/E – E – F#/E', 'Instrumental, Satriani, bandas sonoras.'],
                    ],
                    caption: 'Con power chords (los "5") no hay tercera: el modo lo deciden las notas de la melodía y el movimiento de los acordes.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'E frigio', bars: [{ c: 'Em', d: 'Im' }, { c: 'F', d: 'bII' }, { c: 'Em', d: 'Im' }, { c: ['G', 'F'], d: ['bIII', 'bII'] }] },
                        { label: 'E mixolidio', bars: [{ c: 'E', d: 'I' }, { c: 'D', d: 'bVII' }, { c: 'A', d: 'IV' }, { c: 'E', d: 'I' }] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'La 6ª cuerda al aire',
                    text: 'En Mi, el riff modal sale casi solo: 6ª cuerda al aire como pedal y power chords o notas sueltas en los trastes 1 (F) o 2 (F#), 3 (G), 5 (A) y 7 (B). Cambia una sola nota del riff (F por F#) y pasarás del frigio al eólico.',
                },
                { type: 'heading', text: 'Cómo componer en un modo' },
                {
                    type: 'list',
                    ordered: true,
                    items: [
                        'Elige el modo por el carácter que buscas (lección "Cómo suena cada modo").',
                        'Construye una base que insista en la tónica: un pedal, un riff o un vamp de dos acordes.',
                        'Incluye la nota característica en el riff o en el segundo acorde, y evita el acorde que lleva a la escala madre.',
                        'Al improvisar o escribir la melodía, termina las frases en la tónica y apóyate en la nota característica en los tiempos fuertes.',
                    ],
                },
                {
                    type: 'practice',
                    text: 'Usa el panel de composición para escribir un vamp modal y escuchar cómo suena con distintos acordes.',
                    href: '/practice?mode=composition',
                    cta: 'Abrir composición',
                },
                {
                    type: 'practice',
                    text: 'Y para tocar encima, una base en Mi menor sirve para los modos menores.',
                    href: '/practice?mode=improvisation&trackId=new&key=E&tonality=minor',
                    cta: 'Abrir improvisación',
                },
            ],
        },
    ],
};
