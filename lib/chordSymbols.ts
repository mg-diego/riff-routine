// Reads a chord symbol as a guitarist writes it ("Bb7#11", "F#m7b5", "Am(maj7)", "C6/9", "D/F#")
// into its notes: which are required to call it that chord and which can be left out on the
// guitar (the fifth, the ninth under an eleventh…). Used by the chord dictionary's text box and
// by the voicing generator for chords the database lacks. Pure, no dependencies.

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export interface ChordTone {
    /** Semitones above the root, 0–11. */
    pc: number;
    /** How the panel labels it: "1", "♭3", "♯11"… */
    degree: string;
    /** Without it the chord would be another one; optional tones may be dropped on the guitar. */
    required: boolean;
}

export interface ParsedChord {
    /** Root as written, capitalised ("Bb", "F#"). */
    root: string;
    rootPc: number;
    /** Everything after the root and before the bass, as written ("7#11", "m(maj7)", "" for major). */
    suffix: string;
    /** Bass note as written ("F#"), when the symbol has one. */
    bass?: string;
    /** Pitch class of the lowest note: the bass if given, else the root. */
    bassPc: number;
    tones: ChordTone[];
}

const notePcOf = (letter: string, acc: string) =>
    (LETTER_PC[letter.toUpperCase()] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12) % 12;

/** Database suffixes whose names don't say what they are. */
const DB_ALIASES: Record<string, string> = { majb5: 'b5', 'maj#11': 'maj7#11', major: '' };

/** The suffix in the spelling the token reader below expects (lowercase, words for symbols). */
function normalize(raw: string): string {
    let s = raw.replace(/[()\s]/g, '');
    if (s in DB_ALIASES) return DB_ALIASES[s];
    s = s.replace(/Δ/g, 'maj').replace(/°/g, 'dim').replace(/ø7?/g, 'm7b5');
    // Case matters only here: "M7" is major seventh, "m7" minor seventh.
    s = s.replace(/^mM/, 'mmaj').replace(/^Maj/, 'maj').replace(/^M(?=\d|$)/, 'maj');
    s = s.toLowerCase();
    s = s.replace(/^major/, '').replace(/^minor/, 'm').replace(/^min/, 'm').replace(/^mi(?!n)/, 'm').replace(/^-/, 'm');
    s = s.replace(/^\+/, 'aug').replace(/^ma(?=\d)/, 'maj').replace(/^mma(?=\d)/, 'mmaj');
    s = s.replace(/sus(?![24])/g, 'sus4');
    return s;
}

const TOKENS = ['sus2', 'sus4', 'add13', 'add11', 'add9', 'add6', 'add4', 'add2', 'bb5', 'b5', '#5', '+', 'b9', '#9', '#11', '#4', 'b13', 'b6', 'alt', 'no3', 'no5'];

/** The notes of a suffix (no root, no bass), or null if some part of it isn't a chord symbol. */
export function suffixTones(raw: string): ChordTone[] | null {
    const s = normalize(raw);
    const tones = new Map<number, ChordTone>();
    const put = (pc: number, degree: string, required: boolean) => {
        const had = tones.get(pc);
        tones.set(pc, had ? { ...had, required: had.required || required } : { pc, degree, required });
    };
    if (s === '5') {
        put(0, '1', true);
        put(7, '5', true);
        return [...tones.values()];
    }

    let i = 0;
    let quality: 'maj' | 'min' | 'dim' | 'aug' = 'maj';
    let maj7 = false;
    if (s.startsWith('mmaj')) { quality = 'min'; maj7 = true; i = 4; }
    else if (s.startsWith('m') && !s.startsWith('maj')) { quality = 'min'; i = 1; }
    else if (s.startsWith('dim')) { quality = 'dim'; i = 3; }
    else if (s.startsWith('aug')) { quality = 'aug'; i = 3; }
    if (!maj7 && s.startsWith('maj', i)) { maj7 = true; i += 3; }

    const num = s.slice(i).match(/^(69|13|11|9|7|6)/)?.[1];
    if (num) i += num.length;
    // "maj" alone is the major triad; "mmaj" alone the minor-major seventh.
    if (maj7 && !num && s.slice(i) === '' && quality === 'maj') maj7 = false;

    const mods: string[] = [];
    while (i < s.length) {
        const tok = TOKENS.find(t => s.startsWith(t, i));
        if (!tok) return null;
        mods.push(tok);
        i += tok.length;
    }

    const has = (...t: string[]) => t.some(x => mods.includes(x));
    const altered = has('b9', '#9', '#11', '#4', 'b13', 'alt');
    const n = num ? Number(num) : 0;
    const seventh = (n >= 7 && n !== 69) || maj7 || (altered && n !== 6 && n !== 69);
    /** A plain triad (or suspension) needs its fifth; with more notes it is the first to go. */
    const triad = !num && !maj7 && mods.every(t => t === 'sus2' || t === 'sus4');

    put(0, '1', true);

    // Third (suspensions replace it; under an eleventh a major third may go).
    if (has('sus2')) put(2, '2', true);
    if (has('sus4')) put(5, '4', true);
    if (!has('sus2', 'sus4', 'no3')) put(quality === 'min' || quality === 'dim' ? 3 : 4, quality === 'min' || quality === 'dim' ? '♭3' : '3', !(n === 11 && quality === 'maj'));

    // Fifth: optional unless altered.
    if (!has('no5')) {
        if (quality === 'dim' || has('b5')) put(6, '♭5', true);
        else if (quality === 'aug' || has('#5', '+', 'alt')) put(8, '♯5', true);
        else if (has('bb5')) put(5, '♭♭5', true);
        else put(7, '5', triad);
    }

    if (n === 6 || n === 69) put(9, '6', true);
    if (n === 69) put(2, '9', true);
    if (seventh) {
        if (maj7) put(11, '7', true);
        else if (quality === 'dim' && n === 7 && !has('b5')) put(9, '♭♭7', true);
        else put(10, '♭7', true);
    }
    if (n === 9) put(2, '9', true);
    if (n === 11) { put(2, '9', false); put(5, '11', true); }
    if (n === 13) {
        if (!has('b9', '#9')) put(2, '9', false);
        if (quality === 'min') put(5, '11', false);
        put(9, '13', true);
    }

    if (has('b9')) { tones.delete(2); put(1, '♭9', true); }
    if (has('#9', 'alt')) put(3, '♯9', true);
    if (has('#11', '#4')) put(6, '♯11', true);
    if (has('b13', 'b6')) put(8, '♭13', true);
    if (has('add9', 'add2')) put(2, '9', true);
    if (has('add11', 'add4')) put(5, '11', true);
    if (has('add13', 'add6')) put(9, '13', true);

    return [...tones.values()];
}

/** A full chord symbol, or null if it isn't one. */
export function parseChord(text: string): ParsedChord | null {
    const t = text.trim().replace(/♯/g, '#').replace(/♭/g, 'b');
    const m = t.match(/^([A-Ga-g])([#b]?)/);
    if (!m) return null;
    const root = m[1].toUpperCase() + m[2];
    let rest = t.slice(m[0].length);

    let bass: string | undefined;
    // "6/9" is a chord, not a bass.
    const slash = rest.replace(/6\/9/, '69').match(/\/([A-Ga-g])([#b]?)$/);
    if (slash) {
        bass = slash[1].toUpperCase() + slash[2];
        rest = rest.slice(0, rest.length - slash[0].length);
    }
    const tones = suffixTones(rest.replace(/6\/9/, '69'));
    if (!tones) return null;

    const rootPc = notePcOf(m[1], m[2]);
    const bassPc = slash ? notePcOf(slash[1], slash[2]) : rootPc;
    return { root, rootPc, suffix: rest, bass, bassPc, tones };
}

/** Which notes a suffix holds, to tell two spellings of one chord apart from two chords ("7#5" = "aug7"). */
export function toneSignature(tones: ChordTone[]): string {
    return tones.map(t => `${t.pc}${t.required ? '' : '?'}`).sort().join(',');
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const glyphs = (name: string) => name[0] + name.slice(1).replace(/#/g, '♯').replace(/b/g, '♭');

/**
 * How to write each of the twelve notes (index = pitch class, C = 0) on a diagram of this chord:
 * its notes with the letter their degree calls for (B♭7♯11 → B♭ D F A♭ E, not A♯ … G♯), a written
 * bass as written, anything else with sharps or flats like the root.
 */
export function chordNoteNames(root: string, suffix: string): string[] {
    const m = root.match(/^([A-G])([#b]?)$/);
    const names = [...(root.includes('b') ? FLAT_NAMES : SHARP_NAMES)];
    if (!m) return names;
    const rootPc = notePcOf(m[1], m[2]);

    let rest = (suffix === 'major' ? '' : suffix).replace(/6\/9/, '69');
    const bass = rest.match(/\/([A-Ga-g])([#b]?)$/);
    if (bass) {
        rest = rest.slice(0, rest.length - bass[0].length);
        names[notePcOf(bass[1], bass[2])] = glyphs(bass[1].toUpperCase() + bass[2]);
    }

    const rootLetter = LETTERS.indexOf(m[1]);
    for (const tone of suffixTones(rest) ?? []) {
        const step = (Number(tone.degree.replace(/[♭♯]/g, '')) - 1) % 7;
        const letter = LETTERS[(rootLetter + step) % 7];
        const pc = (rootPc + tone.pc) % 12;
        let acc = (pc - LETTER_PC[letter] + 12) % 12;
        if (acc > 6) acc -= 12;
        if (Math.abs(acc) > 2) continue;
        names[pc] = letter + (acc > 0 ? '♯'.repeat(acc) : '♭'.repeat(-acc));
    }
    return names;
}

/** Order of the degrees when a chord's notes are listed. */
const DEGREE_ORDER = ['1', '2', '♭3', '3', '4', '♭♭5', '♭5', '5', '♯5', '6', '♭♭7', '♭7', '7', '♭9', '9', '♯9', '11', '♯11', '♭13', '13'];

/** A note of a chord: its degree, pitch class (C = 0) and how it is written in this chord. */
export interface SpelledTone {
    degree: string;
    pc: number;
    name: string;
    /** False for notes a guitar voicing may leave out (the fifth, the ninth under an eleventh…). */
    required: boolean;
}

/** The notes of a chord in degree order (A♭m7 → A♭ 1, C♭ ♭3, E♭ 5, G♭ ♭7); a written bass is not one of them. */
export function chordTones(root: string, suffix: string): SpelledTone[] {
    const m = root.match(/^([A-G])([#b]?)$/);
    if (!m) return [];
    const rootPc = notePcOf(m[1], m[2]);
    const rest = (suffix === 'major' ? '' : suffix).replace(/6\/9/, '69').replace(/\/[A-Ga-g][#b]?$/, '');
    const names = chordNoteNames(root, suffix);
    return (suffixTones(rest) ?? [])
        .map(t => ({ degree: t.degree, pc: (rootPc + t.pc) % 12, name: names[(rootPc + t.pc) % 12], required: t.required }))
        .sort((a, b) => DEGREE_ORDER.indexOf(a.degree) - DEGREE_ORDER.indexOf(b.degree));
}

/** Degree of each pitch class in the chord (index = pitch class), to label a diagram by degrees. */
export function degreeLabels(tones: SpelledTone[]): string[] {
    const out: string[] = new Array(12).fill('');
    tones.forEach(t => { out[t.pc] = t.degree; });
    return out;
}
