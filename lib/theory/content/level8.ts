import type { Level } from '../types';

/**
 * Nivel VIII — Análisis y modulación. Not in the scanned material: written for
 * the app following the course's notation and analysis method (arrows,
 * brackets, V/x, susV/x), to close the harmony part of the course.
 */
export const level8: Level = {
    number: 8,
    title: 'Análisis y modulación',
    summary: 'El método completo de análisis armónico, el intercambio modal en profundidad y cómo cambian de tonalidad los temas: todo lo necesario para analizar un standard de principio a fin.',
    topics: ['Análisis armónico completo', 'Acordes disminuidos', 'Intercambio modal en profundidad', 'Modulación'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '8-harmonic-analysis',
            title: 'El análisis armónico, paso a paso',
            summary: 'Todos los pasos juntos, más los acordes disminuidos.',
            minutes: 14,
            blocks: [
                {
                    type: 'text',
                    text: 'Analizar un tema es entender **por qué funciona cada acorde**: sirve para memorizarlo, para elegir qué tocar encima al improvisar y para rearmonizarlo. Hasta aquí has ido sumando piezas (grados, dominantes, IIm7 relativos, cadencias). Esta lección las ordena en un único método y añade la que faltaba: los **acordes disminuidos**.',
                },
                { type: 'heading', text: 'El método' },
                {
                    type: 'list',
                    ordered: true,
                    items: [
                        '**Averigua la tonalidad.** Mira la armadura, el primer y el último acorde y, sobre todo, dónde están las cadencias **V7 – I**. Si un tramo cadencia en otro sitio durante varios compases, puede haber una modulación (lección 3).',
                        '**Coloca los grados diatónicos.**',
                        '**Dominantes**: flecha entera si resuelve una quinta abajo (V/x), punteada si resuelve medio tono abajo (susV/x).',
                        '**Corchetes** en los IIm7 relativos (menor séptima o semidisminuido una cuarta justa por debajo de un dominante). Si son diatónicos, escribe también su grado.',
                        '**Lo que queda fuera**: acordes que no son diatónicos ni dominantes. Casi siempre son **préstamos** del intercambio modal (bVI, IVm, bVII…) o **disminuidos**.',
                        '**Cadencias**, como último paso.',
                        '**Forma**: divide el tema en secciones (A, B…) y fíjate en qué cambia entre ellas.',
                    ],
                },
                { type: 'heading', text: 'Los acordes disminuidos' },
                {
                    type: 'text',
                    text: 'El disminuido con séptima disminuida (°7) es el único acorde que aún no sabíamos analizar. Hay tres usos, y se distinguen por **cómo resuelven**:',
                },
                {
                    type: 'table',
                    headers: ['Tipo', 'Cómo se reconoce', 'Ejemplo en Do'],
                    rows: [
                        ['**Con función dominante**', 'Resuelve **medio tono arriba**. Es un V7(b9) sin su tónica: B°7 son la 3, 5, b7 y b9 de G7.', 'B°7 → C (= G7(b9) → C) · C#°7 → Dm7 (= A7(b9) → Dm7)'],
                        ['**De paso descendente**', 'Une dos acordes diatónicos bajando por semitonos.', 'Em7 → Eb°7 → Dm7'],
                        ['**Auxiliar**', 'Tiene el **mismo bajo** que el acorde que adorna y vuelve a él.', 'C → C°7 → C'],
                    ],
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G3', 'B3', 'D4', 'F4', 'Ab4'], label: 'G7(b9)' },
                        { pitches: ['B3', 'D4', 'F4', 'Ab4'], label: 'B°7', bar: true },
                        { pitches: ['C4', 'E4', 'G4', 'C5'], label: 'C', bar: true },
                    ],
                    caption: 'Quita la tónica a G7(b9) y te queda B°7: por eso el disminuido que sube medio tono funciona como dominante.',
                    playable: true,
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo se cifran',
                    text: 'Los disminuidos con función dominante se analizan como el dominante que representan, con su flecha: C#°7 → Dm7 se escribe **VII°7/II** (o V7(b9)/II). Los de paso y los auxiliares se marcan simplemente como "dism. de paso" o "auxiliar".',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Los disminuidos ascendentes de paso (C#°7, D#°7) son en realidad dominantes del acorde siguiente.',
                    sections: [
                        { label: 'Disminuidos de paso · Do mayor', bars: [
                            { c: 'CMaj7', d: 'I' }, { c: 'C#°7', d: 'VII°7/II' }, { c: 'Dm7', d: 'IIm7' }, { c: 'D#°7', d: 'VII°7/III' },
                            { c: 'Em7', d: 'IIIm7' }, { c: 'Eb°7', d: 'dism. de paso' }, { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' },
                        ] },
                    ],
                },
                { type: 'heading', text: 'Un análisis completo' },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Una progresión en Do mayor que reúne todos los recursos del curso.',
                    sections: [
                        { bars: [
                            { c: 'CMaj7', d: 'I' }, { c: 'C#°7', d: 'VII°7/II' }, { c: 'Dm7', d: 'IIm7' }, { c: 'G7', d: 'V7' },
                            { c: ['Em7', 'A7'], d: ['IIIm7', 'V/II'] }, { c: ['Dm7', 'Db7'], d: ['IIm7', 'susV/I'] }, { c: 'CMaj7', d: 'I' }, { c: ['Gm7', 'C7'], d: ['IIm7 rel.', 'V/IV'] },
                            { c: 'FMaj7', d: 'IVMaj7' }, { c: 'Fm7', d: 'IVm7 (eólico)' }, { c: ['Em7', 'Ebm7'], d: ['IIIm7', 'bIIIm7 (paso)'] }, { c: ['Dm7', 'G7'], d: ['IIm7', 'V7'] },
                            { c: 'CMaj7', d: 'I' },
                        ] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**C#°7**: sube medio tono a Dm7, función dominante (A7(b9) sin tónica).',
                        '**Em7 – A7**: III diatónico que hace de IIm7 relativo del V/II.',
                        '**Db7**: medio tono por encima de C, sustituto tritonal del V. **Dm7 – Db7 – CMaj7** es una cadencia compuesta auténtica con sustitución.',
                        '**Gm7 – C7 – FMaj7**: IIm7 relativo no diatónico y V/IV.',
                        '**Fm7**: IV menor prestado del eólico (intercambio modal).',
                        '**Ebm7**: un menor cromático de paso entre Em7 y Dm7 (IIIm7 – bIIIm7 – IIm7), muy típico del jazz. Se puede entender como el IIm7 relativo de un Ab7 (susV/V) que se ha omitido.',
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'analysis',
                    title: 'Analiza cada acorde: grado, V/…, susV/… o préstamo (IVm, bVII…)',
                    items: [
                        { key: 'C', chords: ['A7', 'Dm7', 'Db7', 'CMaj7'] },
                        { key: 'F', chords: ['FMaj7', 'Ab7', 'Gm7', 'C7'] },
                        { key: 'G', chords: ['GMaj7', 'Cm7', 'F7', 'GMaj7'] },
                        { key: 'Bb', chords: ['BbMaj7', 'Dm7', 'G7', 'Cm7'] },
                    ],
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '8-modal-interchange',
            title: 'Intercambio modal en profundidad',
            summary: 'De qué modo sale cada préstamo, las cadencias modales y los préstamos en menor.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'En el Nivel VI viste la idea: tomar acordes de otro modo con **la misma tónica**. Para analizarlos hay que saber de dónde vienen: construye el acorde sobre la tónica del tema y busca en qué modos aparece en ese grado. Todo préstamo trae consigo alguna **nota característica** del modo del que sale.',
                },
                {
                    type: 'table',
                    headers: ['Modo', 'Préstamos en Do mayor', 'Nota que aporta'],
                    rows: [
                        ['**Eólico**', 'Cm7 (Im7) · Dm7(b5) (IIm7(b5)) · EbMaj7 (bIIIMaj7) · Fm7 (IVm7) · Gm7 (Vm7) · AbMaj7 (bVIMaj7) · Bb7 (bVII7)', 'b3, b6, b7'],
                        ['**Dórico**', 'Cm7 · EbMaj7 · F7 (IV7) · BbMaj7 (bVIIMaj7)', 'b3, b7 (con 6 mayor)'],
                        ['**Frigio**', 'DbMaj7 (bIIMaj7) · Eb7 (bIII7) · Bbm7 (bVIIm7)', 'b2'],
                        ['**Mixolidio**', 'C7 (I7) · Gm7 (Vm7) · BbMaj7 (bVIIMaj7)', 'b7'],
                        ['**Lidio**', 'D7 (II7) · F#m7(b5) (#IVm7(b5))', '#4'],
                        ['**Menor armónica**', 'Fm7 · AbMaj7 · B°7 (VII°7)', 'b6 con 7 mayor'],
                    ],
                    caption: 'Los más usados, con diferencia: IVm, bVI, bVII, bIII, IIm7(b5) y bII.',
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Préstamo o dominante',
                    text: 'Un acorde dominante fuera del campo armónico puede tener varias lecturas: en Do, **Bb7** es el bVII7 del eólico, pero también el sustituto tritonal del VI (susV/VI). Decide mirando adónde va: si vuelve a la tónica, léelo como préstamo; si va al Am7, como sustituto. Cuando las dos tengan sentido, escribe las dos.',
                },
                { type: 'heading', text: 'Cadencias modales' },
                {
                    type: 'text',
                    text: 'Muchos préstamos sustituyen al **subdominante** o al **dominante** y crean cadencias con un color distinto de la V7 – I:',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Plagal menor: IVm – I', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'FMaj7', d: 'IV' }, { c: 'Fm6', d: 'IVm6' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'IVm7 – bVII7 – I', bars: [{ c: 'CMaj7', d: 'I' }, { c: 'Fm7', d: 'IVm7' }, { c: 'Bb7', d: 'bVII7' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'bVI – bVII – I', bars: [{ c: 'C', d: 'I' }, { c: 'AbMaj7', d: 'bVIMaj7' }, { c: 'Bb7', d: 'bVII7' }, { c: 'C', d: 'I' }] },
                        { label: 'Frigia: bII – I', bars: [{ c: 'Dm7', d: 'IIm7' }, { c: 'DbMaj7', d: 'bIIMaj7' }, { c: 'CMaj7', d: 'I' }] },
                        { label: 'IIm7(b5) prestado – V7 – I', bars: [{ c: 'Dm7(b5)', d: 'IIm7(b5)' }, { c: 'G7', d: 'V7' }, { c: 'CMaj7', d: 'I' }] },
                    ],
                },
                {
                    type: 'list',
                    items: [
                        '**IVm7 – bVII7 – I** es como un IIm7 – V7 desplazado: Fm7 – Bb7 es el II – V de Mib, que en lugar de ir a Mib vuelve a Do. Es una de las cadencias más usadas en el jazz y la canción.',
                        '**bVI – bVII – I** sube por tonos enteros hasta la tónica: muy típica del rock y las bandas sonoras.',
                        '**bII – I**: el bIIMaj7 se parece al sustituto tritonal del V (Db7) y hace la misma función, con un color más suave.',
                    ],
                },
                { type: 'heading', text: 'Préstamos en tonalidad menor' },
                {
                    type: 'list',
                    items: [
                        '**I mayor** al final de un tema en menor (del jónico): la llamada **tercera de picardía**.',
                        '**IV7** del dórico (el IV melódico que ya conoces).',
                        '**bIIMaj7** del frigio: en música clásica se le llama **acorde napolitano**, y suele ir antes del V7.',
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Napolitano y picardía · La menor', bars: [{ c: 'Am', d: 'Im' }, { c: 'Dm', d: 'IVm' }, { c: 'BbMaj7', d: 'bIIMaj7' }, { c: 'E7', d: 'V7' }, { c: 'A', d: 'I (picardía)' }] },
                    ],
                },
                { type: 'heading', text: 'Dominantes de los préstamos' },
                {
                    type: 'text',
                    text: 'Un acorde prestado también puede tener su dominante secundario y su IIm7 relativo. En *Bunko* (Nivel IV), **Bbm7 – Eb7 – Ab** en Fa mayor es el IIm7 relativo y el **V/bIII** de un bIII prestado del eólico. Se analizan igual que los demás, con flecha y corchete.',
                },
                {
                    type: 'intervalDrill',
                    mode: 'degreeChord',
                    title: 'Encuentra el préstamo: escribe la tétrada del grado en el modo indicado',
                    items: [
                        { key: 'G', scale: 'aeolian', degree: 4 }, { key: 'G', scale: 'aeolian', degree: 6 },
                        { key: 'D', scale: 'aeolian', degree: 7 }, { key: 'E', scale: 'phrygian', degree: 2 },
                        { key: 'F', scale: 'mixolydian', degree: 7 }, { key: 'A', scale: 'dorian', degree: 4 },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'analysis',
                    title: 'Analiza los préstamos (escribe el grado con su alteración y calidad: IVm, bVI, bVII…)',
                    items: [
                        { key: 'C', chords: ['AbMaj7', 'Fm7', 'EbMaj7', 'DbMaj7'] },
                        { key: 'G', chords: ['EbMaj7', 'Cm7', 'Am7(b5)', 'Bb'] },
                        { key: 'D', chords: ['Gm7', 'C7', 'BbMaj7', 'Dm7'] },
                    ],
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '8-modulation',
            title: 'Modulación',
            summary: 'Cuándo un tema cambia de tonalidad y cómo lo hace.',
            minutes: 14,
            blocks: [
                {
                    type: 'text',
                    text: '**Modular** es cambiar de centro tonal y **establecer** la nueva tonalidad: con cadencias en ella y durante un tramo del tema. Conviene distinguirla de dos cosas que ya conoces:',
                },
                {
                    type: 'table',
                    headers: ['Recurso', 'Qué pasa', 'Ejemplo en Do'],
                    rows: [
                        ['**Tonicización**', 'Un acorde suena momentáneamente como tónica gracias a su dominante, y enseguida se vuelve. Se analiza con V/x.', 'A7 → Dm7 → G7 → C'],
                        ['**Intercambio modal**', 'Cambia el modo, no la tónica.', 'C – Fm – C'],
                        ['**Modulación**', 'Cambia la tónica y se confirma con cadencias.', 'C … Am7 – D7 – GMaj7 – Am7 – D7 – GMaj7…'],
                    ],
                },
                { type: 'heading', text: 'Tonalidades vecinas' },
                {
                    type: 'text',
                    text: 'Las modulaciones más suaves van a tonalidades que comparten casi todas las notas: la **relativa** (Do ↔ La menor), las que están **a una quinta** (Sol y Fa, una alteración de diferencia) y sus relativas (Mi menor y Re menor). La **homónima** (Do ↔ Do menor) comparte la tónica pero cambia tres notas. El resto son tonalidades **lejanas** y el cambio se nota mucho más.',
                },
                { type: 'heading', text: '1 · Por acorde pivote' },
                {
                    type: 'text',
                    text: 'Se usa un acorde **común a las dos tonalidades**, que se entiende en la vieja y se reinterpreta en la nueva. Entre Do y Sol son comunes CMaj7 (I = IV), Em7 (III = VI) y Am7 (VI = II).',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Am7 es el VIm7 de Do y, a la vez, el IIm7 de Sol. Se analiza con doble cifrado y desde ahí se sigue en la nueva tonalidad.',
                    sections: [
                        { label: 'Do mayor → Sol mayor', bars: [
                            { c: 'CMaj7', d: 'Do: I' }, { c: ['Dm7', 'G7'], d: ['IIm7', 'V7'] }, { c: 'CMaj7', d: 'I' }, { c: 'Am7', d: 'VIm7 = Sol: IIm7' },
                            { c: 'D7', d: 'V7' }, { c: 'GMaj7', d: 'I' }, { c: ['Am7', 'D7'], d: ['IIm7', 'V7'] }, { c: 'GMaj7', d: 'I' },
                        ] },
                    ],
                },
                { type: 'heading', text: '2 · Por dominante (II – V)' },
                {
                    type: 'text',
                    text: 'Se llega directamente con el **V7** (o el IIm7 – V7) de la nueva tonalidad, aunque no tenga nada en común con la anterior. Es la forma más habitual en el jazz: cada II – V anuncia la tonalidad a la que va.',
                },
                {
                    type: 'progression',
                    playable: true,
                    caption: 'Los primeros compases de *All the Things You Are* (Jerome Kern): de La bemol a Do sin acorde pivote, solo con el V7 de la nueva tonalidad. Y en los siguientes compases repite la jugada hacia Mi bemol.',
                    sections: [
                        { label: 'Lab mayor → Do mayor', bars: [
                            { c: 'Fm7', d: 'Lab: VIm7' }, { c: 'Bbm7', d: 'IIm7' }, { c: 'Eb7', d: 'V7' }, { c: 'AbMaj7', d: 'I' },
                            { c: 'DbMaj7', d: 'IVMaj7' }, { c: 'G7', d: 'Do: V7' }, { c: 'CMaj7', d: 'I' }, { c: 'CMaj7', d: 'I' },
                        ] },
                    ],
                },
                { type: 'heading', text: '3 · Directa' },
                {
                    type: 'text',
                    text: 'Sin preparación: la nueva tonalidad empieza de golpe, normalmente al cambiar de sección. El caso más conocido es **subir medio tono o un tono el último estribillo** de una canción para darle más energía.',
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Último estribillo medio tono arriba', bars: [
                            { c: 'C', d: 'Do: I' }, { c: 'Am', d: 'VIm' }, { c: 'F', d: 'IV' }, { c: 'G', d: 'V' },
                            { c: 'Db', d: 'Reb: I' }, { c: 'Bbm', d: 'VIm' }, { c: 'Gb', d: 'IV' }, { c: 'Ab', d: 'V' },
                        ] },
                    ],
                },
                { type: 'heading', text: '4 · A la relativa y a la homónima' },
                {
                    type: 'list',
                    items: [
                        'A la **relativa**: es casi imperceptible porque las notas son las mismas; lo que cambia es dónde caen las cadencias. *Autumn Leaves* alterna constantemente II – V – I en Sib mayor y IIm7(b5) – V7 – Im en su relativa, Sol menor.',
                        'A la **homónima**: mantiene la tónica y cambia el modo durante una sección entera (por ejemplo, una estrofa en Do menor y un estribillo en Do mayor). Si el cambio es solo de un acorde, es intercambio modal.',
                    ],
                },
                {
                    type: 'progression',
                    playable: true,
                    sections: [
                        { label: 'Sib mayor ↔ Sol menor (como en Autumn Leaves)', bars: [
                            { c: 'Cm7', d: 'Sib: IIm7' }, { c: 'F7', d: 'V7' }, { c: 'BbMaj7', d: 'I' }, { c: 'EbMaj7', d: 'IV = Solm: bVI' },
                            { c: 'Am7(b5)', d: 'IIm7(b5)' }, { c: 'D7', d: 'V7' }, { c: 'Gm', d: 'Im' }, { c: 'Gm', d: 'Im' },
                        ] },
                    ],
                },
                { type: 'heading', text: 'Cómo analizar una modulación' },
                {
                    type: 'list',
                    ordered: true,
                    items: [
                        'Busca acordes que no encajen en la tonalidad y que **se repitan** o cadencien: un solo V/x es tonicización; varias cadencias seguidas en el mismo sitio, modulación.',
                        'Busca el **acorde pivote** (si lo hay) y cífralo en las dos tonalidades.',
                        'Escribe la nueva tonalidad delante del compás donde empieza ("Sol:") y analiza desde ahí con sus grados.',
                        'Anota cómo se vuelve a la tonalidad original: muchas veces por el mismo método.',
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'findKey',
                    title: '¿En qué tonalidad cadencia cada fragmento? (escribe la tónica)',
                    items: [
                        { chords: ['Am7', 'D7', 'GMaj7'], key: 'G' },
                        { chords: ['Gm7', 'C7', 'FMaj7'], key: 'F' },
                        { chords: ['Fm7', 'Bb7', 'EbMaj7'], key: 'Eb' },
                        { chords: ['C#m7', 'F#7', 'BMaj7'], key: 'B' },
                        { chords: ['Bm7(b5)', 'E7', 'Am'], key: 'A', minor: true },
                        { chords: ['F#m7(b5)', 'B7', 'Em'], key: 'E', minor: true },
                        { chords: ['Ebm7', 'Ab7', 'DbMaj7'], key: 'Db' },
                        { chords: ['Em7(b5)', 'A7', 'Dm'], key: 'D', minor: true },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Al improvisar',
                    text: 'Cuando un tema modula, la escala cambia con él. Practica tocando la escala mayor (o menor) de cada tonalidad de *All the Things You Are* justo en el compás en que cambia: es el ejercicio que separa "tocar sobre los acordes" de "tocar en una escala".',
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '8-ear',
            title: 'Entrena el oído: préstamos',
            summary: 'Reconocer el acorde prestado entre dos tónicas.',
            minutes: 6,
            blocks: [
                {
                    type: 'text',
                    text: 'Cada pregunta toca **I – ? – I**. Escucha qué nota cambia respecto al IV mayor: el IVm trae la b6, el bVI la b6 y la b3, el bVII la b7 y el bII la b2.',
                },
                {
                    type: 'earQuiz',
                    mode: 'progression',
                    title: '¿Qué acorde suena entre las dos tónicas?',
                    rounds: 10,
                    options: [
                        { label: 'IV (diatónico)', chords: ['C', 'F', 'C'] },
                        { label: 'IVm (eólico)', chords: ['C', 'Fm', 'C'] },
                        { label: 'bVI (eólico)', chords: ['C', 'Ab', 'C'] },
                        { label: 'bVII (mixolidio)', chords: ['C', 'Bb', 'C'] },
                        { label: 'bII (frigio)', chords: ['C', 'Db', 'C'] },
                    ],
                },
            ],
        },
    ],
};
