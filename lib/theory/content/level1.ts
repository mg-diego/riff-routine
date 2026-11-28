import type { Level } from '../types';

/**
 * Nivel I — Fundamentos. Adapted (with permission) from the course
 * "Armonía y composición — Nivel I". Order and explanations follow the
 * original; guitar callouts and listening examples are additions.
 */
export const level1: Level = {
    number: 1,
    title: 'Fundamentos',
    summary: 'Qué es el sonido, cómo se escribe la música y cómo se miden las distancias entre notas: la base de todo lo que viene después.',
    topics: ['Sonido y música', 'Escritura musical', 'Notas, tonos y semitonos', 'Intervalos'],
    lessons: [
        // ── 1 ────────────────────────────────────────────────────────────────
        {
            id: '1-sound',
            title: 'Sonido y música',
            summary: 'De dónde sale el sonido, sus cuatro propiedades y los tres elementos de la música.',
            minutes: 6,
            blocks: [
                { type: 'heading', text: 'Sonido y ruido' },
                {
                    type: 'text',
                    text: 'Sonido es todo lo que nos llega al oído. Para que exista hacen falta tres cosas: **algo que vibre** (el *cuerpo sonoro*, sea o no un instrumento), **algo que lo transmita** (el aire, el agua o un sólido) y **algo que lo reciba** (nuestro oído). La vibración genera ondas en el aire que llegan hasta el tímpano.',
                },
                { type: 'text', text: 'No todos los cuerpos sonoros son instrumentos, así que dentro del sonido distinguimos dos grupos:' },
                {
                    type: 'table',
                    headers: ['', 'Qué es', 'Forma de onda'],
                    rows: [
                        ['**Sonido musical**', 'El que emiten los instrumentos: vibra el aire en un instrumento de viento, una cuerda o una membrana de percusión.', 'Regular, sinusoidal, sin cambios bruscos.'],
                        ['**Ruido**', 'Sonidos sin armonía, como el motor de un coche.', 'Despareja y con muchos picos.'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'tip',
                    title: 'Un dato interesante',
                    text: 'El agua transmite el sonido más rápido que el aire, y un sólido (una tubería de hierro, por ejemplo) aún más rápido. El único medio que no lo transmite es el **vacío**: las explosiones de naves en el espacio que oímos en las películas son una licencia poética.',
                },

                { type: 'heading', text: 'Propiedades del sonido' },
                {
                    type: 'table',
                    headers: ['Propiedad', 'Qué indica'],
                    rows: [
                        ['**Altura**', 'Si un sonido es agudo, medio o grave: su afinación. Decir que algo suena "alto" o "bajo" significa que está desafinado hacia el agudo o hacia el grave respecto a otro sonido.'],
                        ['**Duración**', 'El tiempo que se mantiene. Los instrumentos de arco pueden sostenerlo lo que quieran; los de viento dependen del aire y los de percusión del golpe.'],
                        ['**Intensidad**', 'El volumen: un sonido puede ser débil o fuerte.'],
                        ['**Timbre**', 'El "color" del sonido. Es lo que nos permite distinguir dos instrumentos, o dos guitarras: una más dulce, otra más metálica, opaca o brillante.'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la guitarra',
                    text: 'Como el piano, la guitarra necesita "golpear" la cuerda (con la púa o los dedos) y el sonido solo dura mientras la cuerda vibra. Por eso técnicas como el **vibrato** o el **sustain** del amplificador son tan importantes para alargar las notas.',
                },

                { type: 'heading', text: 'Los tres elementos de la música' },
                {
                    type: 'text',
                    text: 'La música es el arte de combinar los sonidos **sucesiva y simultáneamente** para transmitir o evocar sentimientos. Cada sistema de composición da lugar a un estilo distinto, pero todos se apoyan en tres elementos:',
                },
                {
                    type: 'list',
                    items: [
                        '**Melodía**: los sonidos combinados uno detrás de otro. Es lo que cantamos o tarareamos; no podemos cantar dos notas a la vez. Por eso a la flauta o al saxo se les llama instrumentos *melódicos*.',
                        '**Armonía**: los sonidos combinados a la vez. Da la base que acompaña a la melodía y crea el clima: melancolía, tensión, alegría, calma… La guitarra y el piano son instrumentos *armónicos* porque pueden tocar varias notas a la vez.',
                        '**Ritmo**: el pulso o tiempo a intervalos constantes, el que marcamos con el pie sin darnos cuenta. Hay ritmos rápidos (el rock and roll) y lentos (las baladas), y se dividen sobre todo en **binarios** y **ternarios** (como el vals).',
                    ],
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4'] }, { pitches: ['E4'] }, { pitches: ['G4'] }, { pitches: ['C5'] },
                        { pitches: ['C4', 'E4', 'G4', 'C5'], bar: true, label: 'a la vez' },
                    ],
                    caption: 'Las mismas notas como melodía (una tras otra) y como armonía (a la vez).',
                    playable: true,
                },
            ],
        },

        // ── 2 ────────────────────────────────────────────────────────────────
        {
            id: '1-notation',
            title: 'La escritura musical',
            summary: 'Pentagrama, claves, compases y figuras: cómo se escribe la música.',
            minutes: 8,
            blocks: [
                { type: 'heading', text: 'El pentagrama' },
                {
                    type: 'text',
                    text: 'Es donde se escriben las notas y el resto de signos. Tiene **cinco líneas y cuatro espacios**, que se cuentan de abajo arriba. Como en él solo caben nueve notas, se añaden **líneas y espacios adicionales** por encima y por debajo. Su uso es limitado: más allá de cuatro o cinco líneas adicionales la lectura se complica.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['E4'], label: '1ª línea' }, { pitches: ['G4'], label: '2ª' }, { pitches: ['B4'], label: '3ª' },
                        { pitches: ['D5'], label: '4ª' }, { pitches: ['F5'], label: '5ª' },
                        { pitches: ['C4'], label: 'adicional', bar: true }, { pitches: ['A5'], label: 'adicional' },
                    ],
                    caption: 'Las cinco líneas (Mi, Sol, Si, Re, Fa en clave de sol) y dos notas en líneas adicionales.',
                },

                { type: 'heading', text: 'Las claves' },
                {
                    type: 'text',
                    text: 'La clave es el primer signo de cada pentagrama y da **nombre y altura** a las notas: la nota que está en la línea de la clave recibe su nombre. Hay tres claves, que pueden ir en distintas líneas:',
                },
                {
                    type: 'table',
                    headers: ['Clave', 'Qué nota fija', 'Dónde se usa'],
                    rows: [
                        ['**Sol** (2ª línea)', 'Sol en la 2ª línea', 'Guitarra, voz, violín… la más usada.'],
                        ['**Fa en 4ª**', 'Fa en la 4ª línea', 'Pentagrama inferior del piano, bajo.'],
                        ['Fa en 3ª', 'Fa en la 3ª línea', 'Poco habitual.'],
                        ['Do en 1ª, 2ª, 3ª o 4ª', 'Do en esa línea', 'Viola, chelo, trombón (según la línea).'],
                    ],
                },
                {
                    type: 'text',
                    text: 'En total son siete posiciones de clave, así que un mismo sonido puede recibir siete nombres distintos según la clave. Para orientarse se toma como referencia el **Do central**: la clave de Fa en 4ª continúa hacia el grave las notas que vienen de la clave de Sol.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['G5'] }, { pitches: ['E5'] }, { pitches: ['C5'] }, { pitches: ['A4'] },
                        { pitches: ['F4'] }, { pitches: ['D4'] }, { pitches: ['C4'], label: 'Do central' },
                    ],
                    caption: 'Bajando por la clave de Sol hasta el Do central, donde empezaría la clave de Fa.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la guitarra',
                    text: 'La guitarra se escribe en **clave de Sol**, pero suena **una octava más grave** de lo escrito. Así se evitan las muchas líneas adicionales que harían falta para sus notas graves. La tablatura es otra forma de escritura, propia de la guitarra, que indica cuerda y traste en lugar de altura.',
                },

                { type: 'heading', text: 'Los compases' },
                {
                    type: 'text',
                    text: 'Los compases ordenan la música: dividen el pentagrama en casillas con **la misma cantidad de tiempos**, lo que facilita la lectura. En un vals marcamos tres tiempos, así que cada compás tiene tres tiempos durante todo el tema. Cada compás se separa del siguiente con una **línea divisoria** o **barra de compás**.',
                },
                { type: 'text', text: 'La **doble barra** (dos líneas verticales juntas) avisa de que algo cambia. Se usa para:' },
                {
                    type: 'list',
                    ordered: true,
                    items: ['Separar las partes de un tema (primera, segunda…).', 'Anunciar un cambio de tonalidad.', 'Resaltar cualquier otro cambio a partir de ese punto.'],
                },
                { type: 'text', text: 'Al final de la obra se escribe la **barra final**, con la segunda línea más gruesa.' },

                { type: 'heading', text: 'La duración: figuras y silencios' },
                {
                    type: 'text',
                    text: 'Sin un sistema que codifique la duración sería imposible reproducir un tema tal como lo pensó su autor, o tocar música de otros países sin importar el idioma: por eso la música es un lenguaje universal. Las **figuras** indican cuánto dura cada sonido y los **silencios**, cuánto duran las pausas. Cada figura tiene su silencio y hay siete, de mayor a menor valor:',
                },
                {
                    type: 'table',
                    headers: ['Figura', 'Equivale a', 'Tiempos en 4/4'],
                    rows: [
                        ['Redonda', '2 blancas', '4'],
                        ['Blanca', '2 negras', '2'],
                        ['Negra', '2 corcheas', '1'],
                        ['Corchea', '2 semicorcheas', '½'],
                        ['Semicorchea', '2 fusas', '¼'],
                        ['Fusa', '2 semifusas', '⅛'],
                        ['Semifusa', '—', '1/16'],
                    ],
                    caption: 'Cada figura dura la mitad que la anterior. Los silencios de redonda y blanca son los únicos con posición fija en el pentagrama.',
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Conecta con el metrónomo',
                    text: 'Las subdivisiones del metrónomo de la app son estas mismas figuras: con el pulso en negras, "corcheas" toca 2 clics por tiempo y "semicorcheas", 4.',
                },
            ],
        },


        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '1-rhythm',
            title: 'Leer ritmo: pulso y compás',
            summary: 'Contar en voz alta negras, blancas, redondas, corcheas y sus silencios.',
            minutes: 8,
            blocks: [
                {
                    type: 'text',
                    text: 'El **pulso** es el latido regular de la música, lo que marcas con el pie. El **compás** agrupa los pulsos: en un **4/4** cuentas "1 2 3 4" y vuelves a empezar; en un **3/4**, "1 2 3". El número de arriba dice cuántos tiempos tiene el compás; el de abajo, qué figura vale un tiempo (4 = negra).',
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Cómo leer un ritmo',
                    text: 'Cuenta **en voz alta y sin parar** los tiempos del compás y toca solo donde empieza cada figura. Las figuras largas se sostienen mientras sigues contando; los silencios se cuentan igual, pero sin tocar. Debajo de cada ejemplo tienes el conteo.',
                },
                { type: 'heading', text: 'Negras, blancas y redondas' },
                { type: 'rhythm', notes: 'q q q q | h h | w', bpm: 80, caption: 'Una negra por tiempo, una blanca cada dos, una redonda por compás.' },
                { type: 'rhythm', notes: 'h q q | q q h | q h q | w', bpm: 80 },
                { type: 'heading', text: 'Silencios' },
                { type: 'rhythm', notes: 'q rq q rq | h rh | rq q q q | w', bpm: 80, caption: 'El silencio también se cuenta: el tiempo sigue pasando aunque no suene nada.' },
                { type: 'heading', text: 'Corcheas: dividir el tiempo en dos' },
                {
                    type: 'text',
                    text: 'Dos corcheas ocupan un tiempo. Se cuentan **"1 y 2 y 3 y 4 y"**: el número cae con el pie abajo y la "y" con el pie arriba. En la guitarra, la púa baja en el número y sube en la "y".',
                },
                { type: 'rhythm', notes: 'e e e e e e e e | q e e q e e | e e q h', bpm: 72 },
                { type: 'rhythm', notes: 're e re e re e re e | q re e q q', bpm: 72, caption: 'Corcheas a contratiempo: tocas solo en las "y". Es la base del reggae y del ska.' },
                { type: 'heading', text: 'En 3/4' },
                { type: 'rhythm', notes: 'q q q | h q | e e q q | h.', time: '3/4', bpm: 90, caption: 'El último compás es una **blanca con puntillo**: el puntillo suma la mitad de su valor (2 + 1 = 3 tiempos). Lo verás en detalle en el Nivel II.' },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'Practícalo con la guitarra',
                    text: 'Elige un acorde o una sola nota y toca cada ejemplo con el metrónomo, contando en voz alta. Empieza lento (60 ppm) y no subas hasta que no falle ninguna repetición.',
                },
            ],
        },

        // ── 3 ────────────────────────────────────────────────────────────────
        {
            id: '1-notes',
            title: 'Notas, tonos y semitonos',
            summary: 'Los doce sonidos de la música occidental y las dos distancias básicas entre ellos.',
            minutes: 6,
            blocks: [
                { type: 'heading', text: 'Las notas' },
                {
                    type: 'text',
                    text: 'En la música occidental se usan **doce sonidos**: siete naturales y cinco alterados. Al llegar al duodécimo se vuelven a repetir en el mismo orden a lo largo del registro de cada instrumento. Cada repetición de los doce sonidos se llama **octava**.',
                },
                {
                    type: 'table',
                    headers: ['', 'Notas'],
                    rows: [
                        ['**Naturales**', 'Do – Re – Mi – Fa – Sol – La – Si'],
                        ['**Alteradas**', 'Do#/Reb – Re#/Mib – Fa#/Solb – Sol#/Lab – La#/Sib'],
                    ],
                    caption: 'Cifrado americano: C D E F G A B (Do = C, Re = D… La = A, Si = B).',
                },
                { type: 'text', text: 'Para encontrar la octava de una nota contamos desde ella hasta su repetición. Por ejemplo, desde Mi:' },
                {
                    type: 'noteRow',
                    notes: ['Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si', 'Do', 'Do#', 'Re', 'Re#', 'Mi'],
                    highlight: [0, 12],
                    caption: 'Doce semitonos y volvemos a Mi, una octava más aguda.',
                },

                { type: 'heading', text: 'Tonos y semitonos' },
                {
                    type: 'text',
                    text: 'Son las distancias básicas entre dos notas seguidas. El **semitono** es la menor distancia y es la mitad de un **tono** (un tono = dos semitonos). En la música oriental existen distancias menores, como el cuarto de tono; también las notamos cuando un instrumento está "algo" desafinado sin llegar a un semitono.',
                },
                { type: 'text', text: 'Todas las notas naturales están separadas por un tono, **excepto Mi–Fa y Si–Do**, que están a un semitono:' },
                {
                    type: 'noteRow',
                    notes: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'],
                    steps: ['T', 'T', 'S', 'T', 'T', 'T', 'S'],
                    highlight: [2, 3, 6, 7],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la guitarra',
                    text: 'En el mástil **cada traste es un semitono** y dos trastes son un tono. Pruébalo en la 6ª cuerda: Mi al aire, Fa en el traste 1 (semitono), Sol en el 3 (tono)… y Mi otra vez en el traste 12, una octava más aguda.',
                },
                {
                    type: 'listen',
                    items: [
                        { label: 'Semitono: Mi–Fa', pitches: ['E4', 'F4'] },
                        { label: 'Tono: Fa–Sol', pitches: ['F4', 'G4'] },
                        { label: 'Octava: Mi–Mi', pitches: ['E3', 'E4'] },
                    ],
                },
                {
                    type: 'practice',
                    text: 'Localiza las notas naturales en el mástil con el mapa de escalas (escala mayor de Do).',
                    href: '/practice?mode=scales',
                    cta: 'Abrir el mapa de escalas',
                },
            ],
        },

        // ── 4 ────────────────────────────────────────────────────────────────
        {
            id: '1-intervals',
            title: 'Intervalos',
            summary: 'Cómo se nombra y se clasifica la distancia entre dos notas.',
            minutes: 10,
            blocks: [
                { type: 'heading', text: 'Qué es un intervalo' },
                {
                    type: 'text',
                    text: 'Un intervalo es la **distancia entre dos sonidos**. Se nombra en dos pasos: primero el **número**, contando las notas que hay entre la primera y la segunda (ambas incluidas), y luego la **clasificación**, que sale de sumar los tonos y semitonos de esa distancia.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'E4'], label: 'Do–Mi' },
                        { pitches: ['E4', 'A4'], label: 'Mi–La', bar: true },
                    ],
                    caption: 'Do–Re–Mi: tres notas, una tercera. Mi–Fa–Sol–La: cuatro notas, una cuarta.',
                    playable: true,
                },
                {
                    type: 'text',
                    text: 'Según su clasificación, los intervalos pueden ser **mayores, menores, justos, aumentados y disminuidos** (y, en teoría, superaumentados y subdisminuidos).',
                },

                { type: 'heading', text: 'El truco de la escala mayor' },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Regla',
                    text: 'Entre la tónica y cada grado de su escala mayor solo hay intervalos **mayores** (2ª, 3ª, 6ª y 7ª) y **justos** (4ª, 5ª y 8ª). Las cuartas, quintas y octavas nunca son mayores ni menores.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'D4'], label: '2ª M' }, { pitches: ['C4', 'E4'], label: '3ª M' },
                        { pitches: ['C4', 'F4'], label: '4ª J' }, { pitches: ['C4', 'G4'], label: '5ª J' },
                        { pitches: ['C4', 'A4'], label: '6ª M' }, { pitches: ['C4', 'B4'], label: '7ª M' },
                        { pitches: ['C4', 'C5'], label: '8ª J' },
                    ],
                    caption: 'Los intervalos de la escala de Do mayor desde la tónica.',
                    playable: true,
                },
                {
                    type: 'text',
                    text: 'Así, para clasificar cualquier intervalo tomamos la nota más grave como tónica de una escala mayor. **Si la nota de arriba pertenece a esa escala**, el intervalo es mayor (2ª, 3ª, 6ª, 7ª) o justo (4ª, 5ª, 8ª). Por ejemplo, Sol# pertenece a Mi mayor, así que Mi–Sol# es una **3ª mayor**; Sib pertenece a Fa mayor, así que Fa–Sib es una **4ª justa**.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['E4', 'G#4'], label: '3ª M' },
                        { pitches: ['F4', 'Bb4'], label: '4ª J', bar: true },
                    ],
                    playable: true,
                },
                { type: 'text', text: 'Si la nota de arriba **no** pertenece a la escala, estará medio tono por encima o por debajo, y el intervalo crece o se achica:' },
                {
                    type: 'table',
                    headers: ['Si a un intervalo…', '…le sumas ½ tono', '…le restas ½ tono'],
                    rows: [
                        ['**Justo** (4ª, 5ª, 8ª)', 'aumentado', 'disminuido'],
                        ['**Mayor** (2ª, 3ª, 6ª, 7ª)', 'aumentado', 'menor'],
                    ],
                    caption: 'Los superaumentados son aumentados con medio tono más y los subdisminuidos, disminuidos con medio tono menos.',
                },

                { type: 'heading', text: 'Cuadro de intervalos' },
                {
                    type: 'table',
                    headers: ['Intervalo', 'Distancia', 'Desde Do'],
                    rows: [
                        ['2ª menor', '½ tono', 'Do#/Reb'],
                        ['2ª mayor', '1 tono', 'Re'],
                        ['3ª menor', '1 tono y ½', 'Re#/Mib'],
                        ['3ª mayor', '2 tonos', 'Mi'],
                        ['4ª justa', '2 tonos y ½', 'Fa'],
                        ['4ª aumentada', '3 tonos', 'Fa#'],
                        ['5ª disminuida', '3 tonos', 'Solb'],
                        ['5ª justa', '3 tonos y ½', 'Sol'],
                        ['5ª aumentada', '4 tonos', 'Sol#'],
                        ['6ª menor', '4 tonos', 'Lab'],
                        ['6ª mayor', '4 tonos y ½', 'La'],
                        ['7ª menor', '5 tonos', 'La#/Sib'],
                        ['7ª mayor', '5 tonos y ½', 'Si'],
                        ['8ª justa', '6 tonos', 'Do'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'rule',
                    title: 'Primero el número',
                    text: 'Dos intervalos pueden medir lo mismo y ser distintos. La **4ª aumentada** (Do–Fa#) y la **5ª disminuida** (Do–Solb) miden 3 tonos, pero de Do a Fa hay cuatro notas y de Do a Sol, cinco. Fa# y Solb son **enarmónicos**: suenan igual y se escriben distinto según la armonía. Por eso siempre se pone primero el número del intervalo.',
                },
                {
                    type: 'staff',
                    groups: [
                        { pitches: ['C4', 'F#4'], label: '4ª aum' }, { pitches: ['C4', 'Gb4'], label: '5ª dism' },
                        { pitches: ['C4', 'G#4'], label: '5ª aum', bar: true }, { pitches: ['C4', 'Ab4'], label: '6ª m' },
                    ],
                    playable: true,
                },

                { type: 'heading', text: 'Melódicos, armónicos y compuestos' },
                {
                    type: 'text',
                    text: 'Un intervalo es **melódico** cuando sus notas suenan una detrás de otra y **armónico** cuando suenan a la vez. Los que superan la octava (novenas, décimas, oncenas, trecenas…) se clasifican igual: basta con bajar una octava la nota de arriba. En la práctica, la 9ª, la 11ª y la 13ª se estudiarán como **tensiones** de los acordes más que como intervalos compuestos.',
                },
                {
                    type: 'listen',
                    items: [
                        { label: '3ª mayor melódica', pitches: ['C4', 'E4'] },
                        { label: '3ª mayor armónica', pitches: ['C4', 'E4'], harmonic: true },
                    ],
                },

                { type: 'heading', text: 'Unísono, homónimo y enarmonía' },
                {
                    type: 'table',
                    headers: ['', 'Qué es', 'Ejemplo'],
                    rows: [
                        ['**Unísono**', 'Dos notas iguales a la misma altura: no hay distancia.', 'Do–Do'],
                        ['**Homónimo**', 'Mismo nombre, distinto sonido (cambia la alteración).', 'Do–Do#'],
                        ['**Enarmonía**', 'Distinto nombre, mismo sonido.', 'Do#–Reb'],
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la guitarra',
                    text: 'Un unísono es muy fácil de encontrar: el traste 5 de una cuerda suena igual que la cuerda siguiente al aire (salvo entre la 3ª y la 2ª, donde es el traste 4). Es justo lo que usamos para afinar de oído.',
                },
            ],
        },

        // ── 5 ────────────────────────────────────────────────────────────────
        {
            id: '1-intervals-practice',
            title: 'Los intervalos en la práctica',
            summary: 'Qué papel juega cada intervalo en escalas, acordes y armonía, y cómo suena.',
            minutes: 6,
            blocks: [
                {
                    type: 'text',
                    text: 'Toda la música se mueve por intervalos: cada nota de una melodía, las notas de cualquier acorde y la línea del bajo, que conviene escuchar para sacar temas de oído. Por eso hay que asociar los intervalos a **cómo suenan**, no solo a distancias que medir. Escucha cada uno mientras lees para qué sirve.',
                },
                {
                    type: 'table',
                    headers: ['Intervalo', 'Para qué sirve'],
                    rows: [
                        ['**Segundas**', 'Mayores (1 tono) y menores (½ tono) son la base de casi todas las escalas: sus grados se mueven por segundas.'],
                        ['**Terceras**', 'Definen si una escala o un acorde es **mayor** (3ª mayor, 2 tonos) o **menor** (3ª menor).'],
                        ['**Cuartas**', 'El 4º grado es una de las tres funciones armónicas del sistema tonal (tónica, **subdominante**, dominante). También aparece en los acordes con cuarta, donde suele resolver en la tercera.'],
                        ['**Quintas**', 'El 5º grado es la función de **dominante** y tiende a resolver en la tónica. Junto con una tercera forma las tríadas mayores y menores.'],
                        ['**Sextas**', 'Aparecen en los acordes con sexta y deciden el tipo de escala menor: natural o armónica (6ª menor) o melódica (6ª mayor).'],
                        ['**Séptimas**', 'Forman los acordes con séptima; pueden ser mayores, menores o disminuidas.'],
                    ],
                },
                {
                    type: 'listen',
                    both: true,
                    caption: 'Cada intervalo desde Do, primero melódico y luego armónico.',
                    items: [
                        { label: '2ª menor', pitches: ['C4', 'Db4'] },
                        { label: '2ª mayor', pitches: ['C4', 'D4'] },
                        { label: '3ª menor', pitches: ['C4', 'Eb4'] },
                        { label: '3ª mayor', pitches: ['C4', 'E4'] },
                        { label: '4ª justa', pitches: ['C4', 'F4'] },
                        { label: '5ª justa', pitches: ['C4', 'G4'] },
                        { label: '6ª menor', pitches: ['C4', 'Ab4'] },
                        { label: '6ª mayor', pitches: ['C4', 'A4'] },
                        { label: '7ª menor', pitches: ['C4', 'Bb4'] },
                        { label: '7ª mayor', pitches: ['C4', 'B4'] },
                        { label: '8ª justa', pitches: ['C4', 'C5'] },
                    ],
                },
                {
                    type: 'callout',
                    tone: 'guitar',
                    title: 'En la guitarra',
                    text: 'El **power chord** que usas en el rock es justo una **5ª**: tónica y quinta, sin tercera. Por eso no es ni mayor ni menor, y encaja en cualquier tonalidad.',
                },
            ],
        },

        // ── 6 ────────────────────────────────────────────────────────────────
        {
            id: '1-intervals-drill',
            title: 'Ejercitación con intervalos',
            summary: 'Encuentra notas a partir de intervalos y nombra intervalos a partir de notas.',
            minutes: 12,
            blocks: [
                {
                    type: 'text',
                    text: 'Usa el truco de la escala mayor: toma la primera nota como tónica, busca la nota del grado y súbela o bájala medio tono si hace falta. Respeta la escritura: el número del intervalo manda (a veces la respuesta lleva doble bemol **bb** o doble sostenido **##**). Puedes escribir las notas en cifrado americano (Eb) o en español (Mib).',
                },
                {
                    type: 'intervalDrill',
                    mode: 'findNote',
                    title: '1. Escribe la nota correspondiente a cada intervalo',
                    items: [
                        { root: 'D', interval: '2m' }, { root: 'D', interval: '4' }, { root: 'D', interval: '5' }, { root: 'D', interval: '6m' },
                        { root: 'A', interval: '3m' }, { root: 'A', interval: '4' }, { root: 'A', interval: '7' }, { root: 'A', interval: '6' },
                        { root: 'B', interval: '3' }, { root: 'B', interval: '5dism' }, { root: 'B', interval: '7m' }, { root: 'B', interval: '6' },
                        { root: 'Gb', interval: '4aum' }, { root: 'Gb', interval: '3' }, { root: 'Gb', interval: '8' }, { root: 'Gb', interval: '2m' },
                        { root: 'F#', interval: '2' }, { root: 'F#', interval: '4' }, { root: 'F#', interval: '5' }, { root: 'F#', interval: '7' },
                        { root: 'C#', interval: '4aum' }, { root: 'C#', interval: '7m' }, { root: 'C#', interval: '5' }, { root: 'C#', interval: '2m' },
                    ],
                },
                {
                    type: 'intervalDrill',
                    mode: 'nameInterval',
                    title: '2. Elige el intervalo que forman las dos notas',
                    items: [
                        { root: 'E', note: 'A' }, { root: 'E', note: 'B' }, { root: 'E', note: 'D' }, { root: 'E', note: 'C' },
                        { root: 'G', note: 'B' }, { root: 'G', note: 'D' }, { root: 'G', note: 'F' }, { root: 'G', note: 'F#' },
                        { root: 'F', note: 'C' }, { root: 'F', note: 'D' }, { root: 'F', note: 'Ab' }, { root: 'F', note: 'Gb' },
                        { root: 'Db', note: 'Gb' }, { root: 'Db', note: 'Ab' }, { root: 'Db', note: 'F' }, { root: 'Db', note: 'G' },
                        { root: 'A#', note: 'C#' }, { root: 'A#', note: 'F#' }, { root: 'A#', note: 'B' }, { root: 'A#', note: 'D#' },
                        { root: 'C', note: 'E' }, { root: 'C', note: 'B' }, { root: 'C', note: 'G' }, { root: 'C', note: 'Eb' },
                    ],
                },
            ],
        },

        // ── + ────────────────────────────────────────────────────────────────
        {
            id: '1-ear',
            title: 'Entrena el oído: intervalos',
            summary: 'Reconocer de oído los intervalos del nivel.',
            minutes: 6,
            blocks: [
                {
                    type: 'text',
                    text: 'Reconocer intervalos de oído te permite sacar melodías y entender lo que suena. El truco clásico es asociar cada intervalo al **comienzo de una melodía** que conozcas.',
                },
                {
                    type: 'table',
                    headers: ['Intervalo', 'Suena como el comienzo de…'],
                    rows: [
                        ['2ª menor', 'el tema de *Tiburón*'],
                        ['2ª mayor', '*Cumpleaños feliz* (2ª y 3ª nota)'],
                        ['3ª menor', '*Greensleeves*'],
                        ['3ª mayor', '*Oh When the Saints*'],
                        ['4ª justa', 'la *Marcha nupcial*'],
                        ['5ª justa', 'el tema de *Star Wars*'],
                        ['8ª justa', '*Somewhere Over the Rainbow*'],
                    ],
                },
                {
                    type: 'listen',
                    caption: 'Escúchalos antes de empezar.',
                    items: [
                        { label: '2ª menor', pitches: ['C4', 'Db4'] }, { label: '2ª mayor', pitches: ['C4', 'D4'] },
                        { label: '3ª menor', pitches: ['C4', 'Eb4'] }, { label: '3ª mayor', pitches: ['C4', 'E4'] },
                        { label: '4ª justa', pitches: ['C4', 'F4'] }, { label: '5ª justa', pitches: ['C4', 'G4'] },
                        { label: '8ª justa', pitches: ['C4', 'C5'] },
                    ],
                },
                { type: 'earQuiz', mode: 'interval', title: '¿Qué intervalo suena?', options: ['2m', '2', '3m', '3', '4', '5', '8'], rounds: 10 },
            ],
        },
    ],
};
