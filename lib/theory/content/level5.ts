import type { Level } from '../types';

/**
 * Nivel V — Armonía menor. Adapted (with permission) from "Escala Menor
 * Melódica", "Campo Armónico Menor" and "Análisis Melódico". Songs are reduced
 * to chords and degrees; the melodic examples are new, written for the app.
 */
export const level5: Level = {
    number: 5,
    title: 'Armonía menor',
    summary: 'La escala menor melódica, el campo armónico menor que combina las tres menores, sus funciones y cadencias, y cómo se relaciona la melodía con la armonía.',
    topics: ['Menor melódica', 'Campo armónico menor', 'Funciones y cadencias en menor', 'Análisis melódico'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '5-melodic-minor',
            title: 'La menor melódica',
            summary: 'La escala que sube de una forma y baja de otra.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'La menor melódica es otra escala **artificial**: no hay ninguna sin alteraciones accidentales. Su particularidad es que **sube con una estructura y baja con otra**. Se toma como referencia la menor natural, igual que en la armónica, pero aquí se **ascienden el 6º y el 7º grado**. Al bajar, se toca igual que la menor natural.',
                },
                {
                    type: 'noteRow',
                    notes: ['Mi', 'Fa#', 'Sol', 'La', 'Si', 'Do#', 'Re#', 'Mi'],
                    steps: ['T', 'S', 'T', 'T', 'T', 'T', 'S'],
                    highlight: [5, 6],
                    caption: 'Al subir: tono – semitono – tono – tono – tono – tono – semitono. Fórmula: T – 2 – b3 – 4 – 5 – 6 – 7.',
                },
                {
                    type: 'noteRow',
                    notes: ['Mi', 'Re', 'Do', 'Si', 'La', 'Sol', 'Fa#', 'Mi'],
                    steps: ['T', 'T', 'S', 'T', 'T', 'S', 'T'],
                    caption: 'Al bajar, como la menor natural: tono – tono – semitono – tono – tono – semitono – tono.',
                },
                {
                    type: 'staff',
                    groups: ['E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D#5', 'E5'].map(p => ({ pitches: [p] })),
                    caption: 'Mi menor melódica, subiendo.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la práctica',
                    text: 'En el jazz y en la improvisación la menor melódica se usa casi siempre **igual al subir y al bajar** (con el 6 y el 7 mayores): es la llamada "menor jazz". La versión que baja como la natural es la de la tradición clásica.',
                },
                {
                    type: 'fretboard',
                    caption: 'La menor melódica (La, Si, Do, Re, Mi, Fa#, Sol#) en el mástil.',
                    items: [
                        { root: 'A', scale: 'melodicMinor', from: 1 },
                        { root: 'A', scale: 'melodicMinor', from: 4 },
                        { root: 'A', scale: 'melodicMinor', from: 7 },
                        { root: 'A', scale: 'melodicMinor', from: 9 },
                        { root: 'A', scale: 'melodicMinor', from: 12 },
                    ],
                },
                { type: 'heading', text: 'Campo armónico menor melódico' },
                {
                    type: 'table',
                    headers: ['', 'I', 'II', 'bIII', 'IV', 'V', 'VI', 'VII'],
                    rows: [
                        ['**Tríadas**', 'Am', 'Bm', 'C+', 'D', 'E', 'F#°', 'G#°'],
                        ['**Tétradas**', 'AmMaj7', 'Bm7', 'CMaj7(#5)', 'D7', 'E7', 'F#m7(b5)', 'G#m7(b5)'],
                    ],
                    caption: 'Tiene sensible, y por tanto un V7 dominante, pero el I y el III mantienen la misma estructura inestable que en la armónica, y el VI y el VII se vuelven semidisminuidos.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'buildScale',
                    title: 'Escribe las notas de cada escala menor melódica (subiendo)',
                    items: [
                        { root: 'A', scale: 'melodicMinor' }, { root: 'D', scale: 'melodicMinor' }, { root: 'G', scale: 'melodicMinor' },
                        { root: 'B', scale: 'melodicMinor' }, { root: 'C', scale: 'melodicMinor' }, { root: 'F', scale: 'melodicMinor' },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '5-minor-field',
            title: 'El campo armónico menor',
            summary: 'Un campo que toma grados de las tres escalas menores.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Las funciones armónicas están siempre en la **tónica**, el **subdominante** y el **dominante**, tanto en mayor como en menor, pero en menor con algunas variantes en las estructuras. El campo armónico menor de referencia es el de la **menor armónica**:',
                },
                {
                    type: 'table',
                    headers: ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'VII'],
                    rows: [['Im(Maj7)', 'IIm7(b5)', 'bIIIMaj7(#5)', 'IVm7', 'V7', 'bVIMaj7', 'VII°7']],
                    caption: 'En La menor: AmMaj7, Bm7(b5), CMaj7(#5), Dm7, E7, FMaj7, G#°7.',
                },
                { type: 'heading', text: 'Sonoridades poco estables' },
                {
                    type: 'list',
                    items: [
                        'El **III** es un acorde aumentado con séptima mayor: no tiene sonoridad estable. Casi siempre aparece como **mayor con séptima mayor**, tomado de la menor natural (bIIIMaj7).',
                        'La **tónica** suele aparecer como **tríada**, porque la séptima mayor sobre un acorde menor no suena equilibrada. Si lleva séptima, normalmente será la menor: **Im7**, de la menor natural.',
                    ],
                },
                { type: 'heading', text: 'Sonoridades alternativas' },
                {
                    type: 'text',
                    text: 'El **subdominante** puede ser menor con séptima menor (**IVm7**, el más usado) o mayor con séptima menor (**IV7**), tomado de la menor melódica, que tiene el 6º grado ascendido. En ese caso se le llama **IV melódico**. El IV7 se usa en el blues, asociado al V7 o alternando con el IVm7; produce un movimiento cadencial hacia el I y da una sonoridad jazzera.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'IVm7 frente a IV7 (IV melódico) · La menor', bars: [{ c: 'Am', d: 'Im' }, { c: 'Dm7', d: 'IVm7' }, { c: 'Am', d: 'Im' }, { c: 'D7', d: 'IV7' }, { c: 'Am', d: 'Im' }] },
                    ],
                },
                {
                    type: 'text',
                    text: 'No hay un campo armónico menor totalmente estable: unos grados toman la estructura de la natural y otros de la armónica o la melódica.',
                },
                {
                    type: 'list',
                    items: [
                        'La **natural** es muy estable, armónica y melódicamente, pero no tiene **sensible**: su V es Vm7, sin tritono que empuje a la tónica, de sonido más oscuro y modal. Y su IIm7(b5) en mayor sería el II estable del campo mayor, así que no refleja bien la tonalidad menor.',
                        'La **armónica** es la más usada porque tiene el **dominante V7**, aunque su I (menor con 7ª mayor) y su III (aumentado con 7ª mayor) no son estables.',
                        'La **melódica** también tiene sensible y V7, pero su I y su III siguen igual de inestables, y su VI y VII se vuelven semidisminuidos, poco útiles.',
                    ],
                },
                {
                    type: 'table',
                    headers: ['Grado', 'Escala menor'],
                    rows: [
                        ['Im', 'natural · armónica · melódica'],
                        ['Im7', 'natural'],
                        ['IIm7(b5)', 'natural · armónica'],
                        ['bIIIMaj7', 'natural'],
                        ['IVm7', 'natural · armónica'],
                        ['IV7', 'melódica'],
                        ['bVIMaj7', 'natural · armónica'],
                        ['bVII7', 'natural'],
                        ['VII°7', 'armónica'],
                    ],
                    caption: 'Grados más utilizados en el campo armónico menor.',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo se escriben',
                    text: 'El III se escribe **bIII** por convención (en ninguna de las tres escalas está alterado). El VI y el VII se escriben **bVI** y **bVII** cuando son los de la menor natural, para diferenciarlos del VII ascendido de la armónica y del VI y VII ascendidos de la melódica.',
                },
                { type: 'heading', text: 'Un ejemplo: Summertime' },
                {
                    type: 'text',
                    text: '*Summertime* (Gershwin) es un buen ejemplo de campo armónico menor: es más difícil de analizar que uno mayor, porque no es habitual que un tema use una sola de las tres escalas. Está en **Fa menor**.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Summertime · armonía original', bars: [
                            { c: ['Fm6', 'C7'], d: ['Im6', 'V7'] }, { c: ['Fm6', 'C7'], d: ['Im6', 'V7'] }, { c: ['Fm6', 'C7'], d: ['Im6', 'V7'] }, { c: ['Fm6', 'Bb7'], d: ['Im6', 'IV7'] },
                            { c: ['Ab', 'Fm'], d: ['bIII', 'Im'] }, { c: ['Bb7', 'Ebsus4'], d: ['IV7', 'bVIIsus4'] }, { c: 'Fm', d: 'Im' },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**Compases 1–3**: el I aparece como acorde con **sexta**, una variante para no usar la tríada ni la séptima menor (aquí la melodía lo permite). El dominante es el de la menor armónica, el más usado: solo se sabrá qué escala se usa cuando el V aparezca como acorde menor.',
                        '**Compás 4**: el IV7 es un **IV melódico**.',
                        '**Compás 5**: el III y el I aparecen como tríadas.',
                        '**Compás 6**: vuelve el IV melódico. El bVII es de la menor natural, en versión con cuarta suspendida (sostiene la nota de la melodía). Como Bb está una quinta justa por encima de Eb, también podría verse como **dominante secundario del bVII**.',
                        '**Compás 7**: el Im cierra como tríada.',
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Más de un análisis posible',
                    text: 'Un acorde puede cumplir varias funciones, y que un análisis sea correcto no hace incorrecto al otro: muchas veces se escriben las dos opciones. Fijarse en **hacia dónde se dirige** el acorde da la pauta más coherente. La práctica es el mejor entrenamiento.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'degreeChord',
                    title: 'Escribe la tétrada de cada grado según la escala indicada',
                    items: [
                        { key: 'A', scale: 'harmonicMinor', degree: 5 }, { key: 'A', scale: 'melodicMinor', degree: 4 },
                        { key: 'A', scale: 'naturalMinor', degree: 3 }, { key: 'E', scale: 'harmonicMinor', degree: 7 },
                        { key: 'E', scale: 'naturalMinor', degree: 7 }, { key: 'D', scale: 'harmonicMinor', degree: 2 },
                        { key: 'D', scale: 'melodicMinor', degree: 4 }, { key: 'G', scale: 'naturalMinor', degree: 6 },
                    ],
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '5-minor-functions',
            title: 'Funciones y cadencias en menor',
            summary: 'Tónica, subdominante y dominante en menor, sus sustitutas y los tipos de cadencia.',
            minutes: 12,
            blocks: [
                {
                    type: 'table',
                    headers: ['Función', 'Grado principal', 'Variantes'],
                    rows: [
                        ['**Tónica**', 'Im (tríada; con 7ª, la menor)', '—'],
                        ['**Subdominante**', 'IVm7 (menor armónica)', 'IV7 de la melódica: función de subdominante **mayor**'],
                        ['**Dominante**', 'V7 (menor armónica)', 'Vm7 de la natural: misma modalidad, pero sin tritono no funciona como dominante'],
                    ],
                    caption: 'El más usado como subdominante es el IVm7, porque da la modalidad menor del campo.',
                },
                { type: 'heading', text: 'Funciones sustitutas' },
                {
                    type: 'table',
                    headers: ['Función', 'Sustitutas'],
                    rows: [
                        ['Tónica (Im7)', 'bIIIMaj7'],
                        ['Subdominante (IVm7)', 'IIm7(b5) · bVIMaj7 · bVII7'],
                        ['Dominante (V7)', 'VII°7 (disminuido con 7ª disminuida)'],
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'En La menor. Como en mayor, las sustitutas pueden reemplazar a la tónica, al subdominante o al dominante porque comparten notas.',
                    sections: [
                        { label: 'Tónica', bars: [{ c: 'CMaj7', d: 'bIIIMaj7' }, { c: 'Am7', d: 'Im7' }] },
                        { label: 'Subdominante', bars: [{ c: 'Bm7(b5)', d: 'IIm7(b5)' }, { c: 'FMaj7', d: 'bVIMaj7' }, { c: 'G7', d: 'bVII7' }, { c: 'Dm7', d: 'IVm7' }] },
                        { label: 'Dominante', bars: [{ c: 'G#°7', d: 'VII°7' }, { c: 'E7', d: 'V7' }] },
                    ],
                },
                {
                    type: 'text',
                    text: 'En la función subdominante, el bVIMaj7 y el bVII7 son de la menor natural; en la dominante, el VII°7 es de la armónica. **No tienen sustitutas** el IV7 (de la melódica) ni el Vm7 (de la natural). Se pueden probar sustituciones siempre que la melodía lo permita y se quiera cambiar la armonía original.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: '*Summertime* con funciones sustitutas: E°7 en lugar del dominante, AbMaj7 en lugar de la tónica, Fm directo como tríada y Bbm7 (subdominante menor) en lugar del bVIIsus4.',
                    sections: [
                        { label: 'Summertime · con sustitutas', bars: [
                            { c: ['Fm6', 'E°7'], d: ['Im6', 'VII°7'] }, { c: ['AbMaj7', 'C7'], d: ['bIIIMaj7', 'V7'] }, { c: ['Fm6', 'C7'], d: ['Im6', 'V7'] }, { c: ['Fm6', 'Bb7'], d: ['Im6', 'IV7'] },
                            { c: 'Fm', d: 'Im' }, { c: ['Bb7', 'Bbm7'], d: ['IV7', 'IVm7'] }, { c: 'Fm', d: 'Im' },
                        ] },
                    ],
                },

                { type: 'heading', text: 'Cadencias en menor' },
                {
                    type: 'text',
                    text: 'Como en mayor, la cadencia es **auténtica** si resuelve en la tónica y **rota** si resuelve en una función de tónica (en menor, el bIIIMaj7).',
                },
                {
                    type: 'table',
                    headers: ['', 'Subdominante', 'Dominante', 'Compuesta'],
                    rows: [
                        ['**Auténtica**', 'IVm7 – Im', 'V7 – Im', 'IVm7 – V7 – Im'],
                        ['**Rota**', 'IVm7 – bIIIMaj7', 'V7 – bIIIMaj7', 'IVm7 – V7 – bIIIMaj7'],
                    ],
                },
                {
                    type: 'text',
                    text: 'También se pueden **sustituir el subdominante y el dominante** por sus funciones. Como son los grados que dan nombre a la cadencia, se siguen llamando subdominante, dominante o compuesta, especificando que tienen sustituciones.',
                },
                {
                    type: 'table',
                    headers: ['Con sustitución', 'Auténtica', 'Rota'],
                    rows: [
                        ['**Subdominante**', 'IIm7(b5) – Im · bVIMaj7 – Im · bVII7 – Im', 'IIm7(b5) – bIIIMaj7 · bVIMaj7 – bIIIMaj7 · bVII7 – bIIIMaj7'],
                        ['**Dominante**', 'VII°7 – Im', 'VII°7 – bIIIMaj7'],
                        ['**Compuesta**', 'IIm7(b5) – VII°7 – Im · bVIMaj7 – VII°7 – Im · bVII7 – VII°7 – Im', 'IIm7(b5) – VII°7 – bIIIMaj7 · bVIMaj7 – VII°7 – bIIIMaj7 · bVII7 – VII°7 – bIIIMaj7'],
                    ],
                },
                { type: 'heading', text: 'Análisis de cadencias en Summertime' },
                {
                    type: 'table',
                    headers: ['Versión', 'Cadencias'],
                    rows: [
                        ['**Original**', '**C7 – Fm6** (×3): dominante auténtica · **Bb7 – Ab**: subdominante rota con subdominante mayor · **Bb7 – Ebsus4 – Fm**: subdominante auténtica, con IV7 y el bVII sustituyendo al IVm'],
                        ['**Con sustitutas**', '**E°7 – AbMaj7**: dominante rota con el V sustituido por el VII°7 · **C7 – Fm6** (×2): dominante auténtica · **Bb7 – Fm**: subdominante auténtica (subdominante mayor) · **Bbm7 – Fm**: subdominante auténtica'],
                    ],
                },
                {
                    type: 'list',
                    items: [
                        'En la cadencia **Bb7 – Ab** el subdominante es mayor. Sería el equivalente a la cadencia de subdominante alterado del modo mayor, pero como el IV7 está incluido en la menor melódica, **no se considera alterado**: se aclara que el subdominante es mayor.',
                        'En **Bb7 – Ebsus4 – Fm** están el subdominante mayor y el menor; también puede analizarse solo **bVII – Im** como cadencia subdominante auténtica.',
                        'En la versión con sustitutas, cambiar la tónica por el bIIIMaj7 convirtió la primera cadencia en **rota**, y cambiar la sustituta por la tónica convirtió la del IV7 en **auténtica**.',
                    ],
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '5-melodic-analysis',
            title: 'Análisis melódico',
            summary: 'Qué papel juega cada nota de la melodía respecto al acorde.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: 'Conocer la relación entre la **melodía** y la **armonía** es una de las herramientas más importantes para cualquier músico, tanto para componer como para improvisar: saber cómo la melodía afecta al acorde dice qué escalas o recursos convienen en cada momento y por qué.',
                },
                {
                    type: 'text',
                    text: 'Al analizar una melodía, cada nota puede cumplir uno de estos papeles:',
                },
                {
                    type: 'list',
                    ordered: true,
                    items: [
                        '**Nota del acorde**: se identifica qué intervalo es (tónica, tercera, quinta o séptima). No altera el acorde porque forma parte de él.',
                        '**Tensión**: una nota **larga** que no es del acorde. Altera su sonoridad sumándole una nota más (9ª, 11ª, 13ª…).',
                        '**Nota de paso**: nota **corta** que no es del acorde y conecta dos notas que sí lo son, por grado conjunto (segunda menor o mayor). Suele caer en contratiempos o tiempos débiles.',
                        '**Bordado**: la nota sale de una nota del acorde hacia arriba o hacia abajo y **vuelve** a ella.',
                    ],
                },
                { type: 'heading', text: 'Notas del acorde' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['D4'], label: 'Dm7: T' }, { pitches: ['F4'], label: 'b3' }, { pitches: ['A4'], label: '5' }, { pitches: ['C5'], label: 'b7' },
                        { pitches: ['B4'], label: 'G7: 3', bar: true }, { pitches: ['G4'], label: 'T' }, { pitches: ['F4'], label: 'b7' }, { pitches: ['D4'], label: '5' },
                        { pitches: ['E4'], label: 'CMaj7: 3', bar: true }, { pitches: ['G4'], label: '5' }, { pitches: ['B4'], label: '7' }, { pitches: ['C5'], label: 'T' },
                    ],
                    caption: 'Una melodía hecha solo con notas de los acordes: queda completamente ligada a la armonía.',
                    playable: true,
                },
                { type: 'heading', text: 'Tensiones' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['A4'], label: 'Gm7: 9' }, { pitches: ['D5'], label: 'C7: 9', bar: true }, { pitches: ['D5'], label: 'FMaj7: 13', bar: true },
                    ],
                    caption: 'Notas largas fuera del acorde: la novena sobre Gm7 lo convierte en Gm9; sobre C7, en C9; la trecena (o sexta) sobre FMaj7 le da su color.',
                    playable: true,
                },
                { type: 'heading', text: 'Notas de paso' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['F4'], label: 'Fm7: T' }, { pitches: ['G4'], label: '2 (paso)' }, { pitches: ['Ab4'], label: 'b3' },
                        { pitches: ['Bb4'], label: '4 (paso)' }, { pitches: ['C5'], label: '5' }, { pitches: ['D5'], label: '6 (paso)' }, { pitches: ['Eb5'], label: 'b7' },
                    ],
                    caption: 'Las notas 2, 4 y 6 conectan notas del acorde (1–3, 3–5, 5–7): las tensiones funcionan aquí como notas de paso.',
                    playable: true,
                },
                { type: 'heading', text: 'Cromatismo' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['E4'], label: 'C: 3' }, { pitches: ['F4'], label: '4 (paso)' }, { pitches: ['F#4'], label: 'cromatismo' }, { pitches: ['G4'], label: '5' },
                    ],
                    caption: 'Una nota que conecta otras dos por semitonos sin tener relación con la escala.',
                    playable: true,
                },
                { type: 'heading', text: 'Bordado' },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C5'], label: 'Am7: b3' }, { pitches: ['D5'], label: 'bordado' }, { pitches: ['C5'], label: 'b3' },
                        { pitches: ['B4'], label: 'bordado' }, { pitches: ['C5'], label: 'b3' },
                    ],
                    caption: 'Bordado superior e inferior: la melodía sale de la nota del acorde y vuelve a ella.',
                    playable: true,
                },
                {
                    type: 'intervalDrill',
                    mode: 'nameInterval',
                    title: '¿Qué intervalo forma la nota de la melodía con la tónica del acorde?',
                    items: [
                        { root: 'D', note: 'F' }, { root: 'G', note: 'F' }, { root: 'C', note: 'B' }, { root: 'F', note: 'Ab' },
                        { root: 'A', note: 'G' }, { root: 'Bb', note: 'D' }, { root: 'E', note: 'G#' }, { root: 'Eb', note: 'Db' },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Hazlo con tus temas',
                    text: 'El análisis melódico se aprende haciéndolo de forma constante. Saca la melodía de un tema que estés tocando y escribe debajo de cada nota su relación con el acorde: notarás qué notas "apoyan" y cuáles son de paso, y podrás usarlo al improvisar.',
                },
            ],
        },

        // ── 5 ────────────────────────────────────────────────────────────────
        {
            id: '5-analysis-minor-mishap',
            title: 'Análisis: Minor Mishap',
            summary: 'Un tema en menor que mezcla las tres escalas menores.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: '*Minor Mishap* (Tommy Flanagan) está en **Si bemol menor**. Es un buen ejercicio de campo armónico menor: el I y el IV son menores, el V aparece como **Vm** (menor natural) pero también tonicizado con dominantes, y en el puente aparecen acordes de la menor natural y uno de **intercambio modal**.',
                },
                {
                    type: 'table',
                    headers: ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'bVII'],
                    rows: [['Bbm7', 'C°', 'DbMaj7', 'Ebm7', 'Fm7', 'GbMaj7', 'Ab7']],
                    caption: 'Campo armónico de Si bemol menor natural, la referencia para este tema.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'A', bars: [
                            { c: ['Bbm', 'Gm7(b5)'], d: ['Im', 'IIm7(b5) rel.'] }, { c: ['C7', 'F7'], d: ['V/V', 'V7'] }, { c: ['Bbm', 'Gm7(b5)'], d: ['Im', 'IIm7(b5) rel.'] }, { c: ['C7', 'F7'], d: ['V/V', 'V7'] },
                            { c: 'Bbm', d: 'Im' }, { c: ['Ebm', 'Bbm6'], d: ['IVm', 'Im6'] }, { c: 'Gm7(b5)', d: 'IIm7(b5) rel.' }, { c: 'C7', d: 'V/V' },
                        ] },
                        { label: 'A2 · hacia el V menor', bars: [
                            { c: ['Fm', 'Dm7(b5)'], d: ['Vm', 'IIm7(b5) rel.'] }, { c: ['G7', 'C7'], d: ['V/II', 'V/V'] }, { c: ['Fm', 'Dm7(b5)'], d: ['Vm', 'IIm7(b5) rel.'] }, { c: ['G7', 'C7'], d: ['V/II', 'V/V'] },
                            { c: 'Fm', d: 'Vm' }, { c: ['Bbm', 'Fm6'], d: ['Im', 'Vm6'] }, { c: ['G7', 'C7'], d: ['V/II', 'V/V'] }, { c: 'Fm', d: 'Vm' },
                        ] },
                        { label: 'B', bars: [
                            { c: 'Fm7', d: 'Vm7' }, { c: 'Bb7', d: 'V/IV' }, { c: 'EbMaj7', d: 'IVMaj7 (int. modal)' }, { c: 'EbMaj7', d: 'IVMaj7' },
                            { c: 'Ebm7', d: 'IVm7' }, { c: 'Ab7', d: 'bVII7' }, { c: 'DbMaj7', d: 'bIIIMaj7' }, { c: ['C7', 'F7'], d: ['V/V', 'V7'] },
                        ] },
                        { label: 'A', bars: [
                            { c: ['Bbm', 'Gm7(b5)'], d: ['Im', 'IIm7(b5) rel.'] }, { c: ['C7', 'F7'], d: ['V/V', 'V7'] }, { c: ['Bbm', 'Gm7(b5)'], d: ['Im', 'IIm7(b5) rel.'] }, { c: ['C7', 'F7'], d: ['V/V', 'V7'] },
                            { c: 'Bbm', d: 'Im' }, { c: ['Ebm', 'Bbm6'], d: ['IVm', 'Im6'] }, { c: ['C7', 'F7'], d: ['V/V', 'V7'] }, { c: 'Bbm', d: 'Im' },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**Gm7(b5) – C7**: el semidisminuido está una cuarta justa por debajo de C7, así que es un **IIm7 relativo modal**. C7 es el dominante secundario del V (V/V) y F7 el dominante principal (de la menor armónica).',
                        'En la segunda sección la misma fórmula se traslada al **Fm**: Dm7(b5) – G7 – C7 – Fm. Por un momento el Fm suena como tónica (se dice que se **toniciza**), aunque sigue siendo el Vm del tema.',
                        '**Bb7 – EbMaj7**: Bb7 es el V/IV y resuelve en un IV **mayor**, que no está en ninguna de las tres escalas menores de Si bemol: viene de **intercambio modal** (Nivel VI).',
                        '**Ebm7 – Ab7 – DbMaj7**: IVm7 y bVII7 de la menor natural llevando al bIIIMaj7 (función de tónica). Ab7 también puede verse como el V/bIII.',
                        'El I aparece como tríada o con sexta (**Bbm6**), como vimos en *Summertime*.',
                    ],
                },
            ],
        },

        // ── 6 ────────────────────────────────────────────────────────────────
        {
            id: '5-analysis-misty',
            title: 'Análisis: Misty',
            summary: 'Análisis armónico y melódico de una balada.',
            minutes: 10,
            blocks: [
                {
                    type: 'text',
                    text: '*Misty* (Erroll Garner) está en **Mi bemol mayor**. Armónicamente es un repaso de IIm7 relativos y dominantes secundarios; melódicamente, un buen ejemplo de cómo una melodía apoya sus notas largas en **tensiones** y notas del acorde.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Campo armónico de Mi bemol mayor',
                    text: 'EbMaj7 (I) · Fm7 (II) · Gm7 (III) · AbMaj7 (IV) · Bb7 (V) · Cm7 (VI) · D°/Dm7(b5) (VII).',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'A', bars: [
                            { c: 'EbMaj7', d: 'I' }, { c: ['Bbm7', 'Eb7'], d: ['IIm7 rel.', 'V/IV'] }, { c: 'AbMaj7', d: 'IV' }, { c: ['Abm7', 'Db7'], d: ['IIm7 rel.', 'susV/VI'] },
                            { c: ['EbMaj7', 'Cm7'], d: ['I', 'VIm7'] }, { c: ['Fm7', 'Bb7'], d: ['IIm7', 'V7'] }, { c: ['Gm7', 'C7'], d: ['IIIm7', 'V/II'] }, { c: ['Fm7', 'Bb7'], d: ['IIm7', 'V7'] },
                        ] },
                        { label: 'B', bars: [
                            { c: 'Bbm7', d: 'IIm7 rel.' }, { c: 'Eb7(b9)', d: 'V/IV' }, { c: 'AbMaj7', d: 'IV' }, { c: 'AbMaj7', d: 'IV' },
                            { c: 'Am7', d: 'IIm7 rel.' }, { c: ['D7', 'F7'], d: ['V/III', 'V/V'] }, { c: ['Gm7(b5)', 'C7(b9)'], d: ['IIm7(b5) rel.', 'V/II'] }, { c: ['Fm7', 'Bb7'], d: ['IIm7', 'V7'] },
                        ] },
                        { label: 'A', bars: [
                            { c: 'EbMaj7', d: 'I' }, { c: ['Bbm7', 'Eb7'], d: ['IIm7 rel.', 'V/IV'] }, { c: 'AbMaj7', d: 'IV' }, { c: ['Abm7', 'Db7'], d: ['IIm7 rel.', 'susV/VI'] },
                            { c: ['EbMaj7', 'Cm7'], d: ['I', 'VIm7'] }, { c: ['Fm7', 'Bb7'], d: ['IIm7', 'V7'] }, { c: 'Eb6', d: 'I' }, { c: ['Fm7', 'Bb7'], d: ['IIm7', 'V7'] },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**Bbm7 – Eb7 – AbMaj7**: IIm7 relativo, dominante secundario del IV y resolución. Es la fórmula más típica para llegar al IV.',
                        '**Abm7 – Db7**: Db7 está medio tono por encima de Cm7, así que es el **sustituto tritonal del VI**, y Abm7 su IIm7 relativo (no diatónico). En lugar de ir al Cm7 directamente, vuelve al I, que comparte función de tónica con el VI.',
                        '**Gm7 – C7 – Fm7**: Gm7 es diatónico (III) y a la vez IIm7 relativo de C7 (V/II).',
                        'En el puente, **Gm7(b5) – C7(b9)** es un **IIm7 relativo modal**: semidisminuido, como los de la tonalidad menor, aunque resuelve en el Fm7 del campo mayor.',
                    ],
                },
                { type: 'heading', text: 'Análisis melódico' },
                {
                    type: 'list',
                    items: [
                        'Sobre **EbMaj7** la melodía arranca en la **7ª** (Re) y baja por notas del acorde: la séptima mayor larga es lo que da el color de balada.',
                        'Sobre los IIm7 relativos (**Bbm7**, **Abm7**) la melodía insiste en la **novena** y en la tercera menor: las notas repetidas de la melodía son tensiones del acorde.',
                        'En las cadencias **Fm7 – Bb7** aparecen la **11ª** sobre el Bb7 (sus4) y notas de paso que llevan a la 5ª o la tónica.',
                        'Al final, **Eb6**: la melodía termina en la tónica, sostenida sobre un acorde de sexta.',
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Pruébalo tú',
                    text: 'Busca la melodía de *Misty* (o de cualquier balada que toques), escribe debajo de cada nota larga su relación con el acorde y compárala con este resumen. Después improvisa usando como notas de apoyo las mismas tensiones.',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '5-ear',
            title: 'Entrena el oído: las tres menores',
            summary: 'Natural, armónica y melódica, y los grados del campo menor.',
            minutes: 8,
            blocks: [
                {
                    type: 'scaleListen',
                    root: 'A',
                    items: [{ scale: 'naturalMinor' }, { scale: 'harmonicMinor' }, { scale: 'melodicMinor' }],
                    caption: 'Fíjate en el 6º y el 7º grado: es lo único que cambia.',
                },
                { type: 'earQuiz', mode: 'scale', title: '¿Qué escala menor suena?', options: ['naturalMinor', 'harmonicMinor', 'melodicMinor'], rounds: 9 },
                {
                    type: 'earQuiz',
                    mode: 'progression',
                    title: '¿Qué acorde suena entre las dos tónicas menores?',
                    rounds: 8,
                    options: [
                        { label: 'IVm7', chords: ['Am', 'Dm7', 'Am'] },
                        { label: 'IV7 (IV melódico)', chords: ['Am', 'D7', 'Am'] },
                        { label: 'V7 (menor armónica)', chords: ['Am', 'E7', 'Am'] },
                        { label: 'Vm7 (menor natural)', chords: ['Am', 'Em7', 'Am'] },
                    ],
                },
            ],
        },
    ],
};
