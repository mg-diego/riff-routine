/**
 * Spelled notes and intervals (letter + accidental), so answers keep correct
 * theory spelling: Gb + minor 2nd = Abb, C# + augmented 4th = F##.
 *
 * Interval codes follow the course notation: "2m" (minor 2nd), "3" (major 3rd),
 * "4" (perfect 4th), "4aum" (augmented 4th), "5dism" (diminished 5th), "8" (octave)…
 */

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export type Letter = typeof LETTERS[number];

/** Semitones of each natural note above C. */
const NATURAL_SEMITONES: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const SOLFEGE: Record<string, Letter> = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };

export interface Note {
    letter: Letter;
    /** -2 = double flat … +2 = double sharp. */
    accidental: number;
}

/** Parses "Eb", "F#", "Fx", "F##", "Abb", "Mib", "sol#", "F♯"… (case-insensitive). */
export function parseNote(input: string): Note | null {
    const s = input.trim().replace(/♯/g, '#').replace(/♭/g, 'b').replace(/𝄪/g, '##').replace(/𝄫/g, 'bb');
    const m = /^(do|re|mi|fa|sol|la|si|[a-g])(#{1,2}|x|b{1,2})?$/i.exec(s);
    if (!m) return null;
    const name = m[1].toLowerCase();
    const letter = (SOLFEGE[name] ?? name.toUpperCase()) as Letter;
    const acc = m[2] ?? '';
    const accidental = acc === 'x' || acc.toLowerCase() === 'x' ? 2 : acc.startsWith('#') ? acc.length : -acc.length;
    return { letter, accidental };
}

export const ACCIDENTAL_TEXT: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' };
export const ACCIDENTAL_GLYPH: Record<number, string> = { [-2]: '𝄫', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' };

export const formatNote = (n: Note) => `${n.letter}${ACCIDENTAL_TEXT[n.accidental] ?? ''}`;
export const noteEquals = (a: Note, b: Note) => a.letter === b.letter && a.accidental === b.accidental;
const pitchClass = (n: Note) => (((NATURAL_SEMITONES[n.letter] + n.accidental) % 12) + 12) % 12;

// ── Intervals ────────────────────────────────────────────────────────────────

export const INTERVALS = [
    '2m', '2', '2aum', '3m', '3', '4dism', '4', '4aum', '5dism', '5', '5aum', '6m', '6', '7dism', '7m', '7', '8',
] as const;
export type IntervalCode = typeof INTERVALS[number];

/** Number (2nd, 3rd…) and size in semitones of each interval. */
export const INTERVAL_INFO: Record<IntervalCode, { number: number; semitones: number }> = {
    '2m': { number: 2, semitones: 1 }, '2': { number: 2, semitones: 2 }, '2aum': { number: 2, semitones: 3 },
    '3m': { number: 3, semitones: 3 }, '3': { number: 3, semitones: 4 },
    '4dism': { number: 4, semitones: 4 }, '4': { number: 4, semitones: 5 }, '4aum': { number: 4, semitones: 6 },
    '5dism': { number: 5, semitones: 6 }, '5': { number: 5, semitones: 7 }, '5aum': { number: 5, semitones: 8 },
    '6m': { number: 6, semitones: 8 }, '6': { number: 6, semitones: 9 },
    '7dism': { number: 7, semitones: 9 }, '7m': { number: 7, semitones: 10 }, '7': { number: 7, semitones: 11 },
    '8': { number: 8, semitones: 12 },
};

/** Inversion of an interval (3m ↔ 6, 2aum ↔ 7dism): going down by `i` = going up by its inversion. */
export function invertInterval(i: IntervalCode): IntervalCode | null {
    const { number, semitones } = INTERVAL_INFO[i];
    return INTERVALS.find(c => INTERVAL_INFO[c].number === 9 - number && INTERVAL_INFO[c].semitones === 12 - semitones) ?? null;
}

/** The note an interval above `root` lands on, correctly spelled. */
export function transpose(root: Note, interval: IntervalCode): Note | null {
    const { number, semitones } = INTERVAL_INFO[interval];
    const rootIdx = LETTERS.indexOf(root.letter);
    const letter = LETTERS[(rootIdx + number - 1) % 7];
    const wanted = (pitchClass(root) + semitones) % 12;
    let accidental = wanted - NATURAL_SEMITONES[letter];
    accidental = ((accidental + 6) % 12 + 12) % 12 - 6; // nearest: -6..5
    if (Math.abs(accidental) > 2) return null; // would need triple accidentals
    return { letter, accidental };
}

/** Interval from `root` up to `other` (within an octave), or null if not one of the course intervals. */
export function intervalBetween(root: Note, other: Note): IntervalCode | null {
    const number = ((LETTERS.indexOf(other.letter) - LETTERS.indexOf(root.letter) + 7) % 7) + 1;
    const semitones = ((pitchClass(other) - pitchClass(root)) % 12 + 12) % 12;
    const n = number === 1 && semitones === 0 ? 8 : number;
    return INTERVALS.find(c => INTERVAL_INFO[c].number === n && INTERVAL_INFO[c].semitones % 12 === semitones % 12) ?? null;
}

// ── Pitches with octave (for the staff and audio) ────────────────────────────

/** "C4", "F#3", "Bb4": scientific pitch notation. */
export interface Pitch extends Note { octave: number; }

export function parsePitch(input: string): Pitch | null {
    const m = /^(.+?)(-?\d)$/.exec(input.trim());
    if (!m) return null;
    const note = parseNote(m[1]);
    return note ? { ...note, octave: parseInt(m[2], 10) } : null;
}

/** MIDI number (C4 = 60). */
export const midiOf = (p: Pitch) => 12 * (p.octave + 1) + NATURAL_SEMITONES[p.letter] + p.accidental;

/** Diatonic step from C0, ignoring accidentals (for staff placement). */
export const diatonicStep = (p: Pitch) => p.octave * 7 + LETTERS.indexOf(p.letter);

// ── Scales and chords ────────────────────────────────────────────────────────

const MAJOR_SCALE_STEPS: IntervalCode[] = ['2', '3', '4', '5', '6', '7'];

/** The seven notes of the major scale on `root`, correctly spelled. */
export function majorScale(root: Note): Note[] {
    return [root, ...MAJOR_SCALE_STEPS.map(i => transpose(root, i)!)];
}

/** Note `number` steps above `note` inside the major key of `key` (3 = diatonic third). */
export function diatonicAbove(key: Note, note: Note, number: number): Note | null {
    const scale = majorScale(key);
    const idx = scale.findIndex(n => noteEquals(n, note));
    return idx === -1 ? null : scale[(idx + number - 1) % 7];
}

export const CHORD_TYPES = ['maj', 'm', 'aug', 'dim', 'maj7', 'm7', '7', 'm7b5', 'dim7', 'mMaj7', 'maj7#5', '6', 'm6', 'sus4', '7sus4'] as const;
export type ChordType = typeof CHORD_TYPES[number];

/** Intervals above the root of each chord type. */
export const CHORD_FORMULAS: Record<ChordType, IntervalCode[]> = {
    maj: ['3', '5'], m: ['3m', '5'], aug: ['3', '5aum'], dim: ['3m', '5dism'],
    maj7: ['3', '5', '7'], m7: ['3m', '5', '7m'], '7': ['3', '5', '7m'], m7b5: ['3m', '5dism', '7m'], dim7: ['3m', '5dism', '7dism'],
    mMaj7: ['3m', '5', '7'], 'maj7#5': ['3', '5aum', '7'],
    '6': ['3', '5', '6'], m6: ['3m', '5', '6'], sus4: ['4', '5'], '7sus4': ['4', '5', '7m'],
};

/** Chord symbol suffix as written in the course: B, Em, F+, A°, CMaj7, Cm7, C7, Cm7(b5), C°7. */
export const CHORD_SUFFIX: Record<ChordType, string> = {
    maj: '', m: 'm', aug: '+', dim: '°', maj7: 'Maj7', m7: 'm7', '7': '7', m7b5: 'm7(b5)', dim7: '°7',
    mMaj7: 'mMaj7', 'maj7#5': 'Maj7(#5)', '6': '6', m6: 'm6', sus4: 'sus4', '7sus4': '7sus4',
};

/** Root plus chord tones, correctly spelled (null if one would need a triple accidental). */
export function chordNotes(root: Note, type: ChordType): Note[] | null {
    const tones = CHORD_FORMULAS[type].map(i => transpose(root, i));
    return tones.every(Boolean) ? [root, ...(tones as Note[])] : null;
}

/** Interval code whose size matches `semitones` inside a chord type (for labelling frets). */
export function chordToneFor(type: ChordType, semitones: number): IntervalCode | 'T' | null {
    const s = ((semitones % 12) + 12) % 12;
    if (s === 0) return 'T';
    return CHORD_FORMULAS[type].find(i => INTERVAL_INFO[i].semitones % 12 === s) ?? null;
}

/** Semitones from `root` up to `other` (0–11). */
export const semitonesBetween = (root: Note, other: Note) => ((pitchClass(other) - pitchClass(root)) % 12 + 12) % 12;

/** Standard tuning, low to high (open strings as MIDI numbers). */
export const STANDARD_TUNING_MIDI = [40, 45, 50, 55, 59, 64];
/** Semitones above `root` of a fret on a string (0 = 6th string, low E). */
export const fretSemitones = (root: Note, stringIdx: number, fret: number) =>
    (((STANDARD_TUNING_MIDI[stringIdx] + fret) - pitchClass(root)) % 12 + 12) % 12;

// ── Scale catalogue, harmonic fields and chord symbols ───────────────────────

/** Intervals above the root (root excluded). Heptatonic scales use one letter per degree. */
export const SCALES = {
    major: ['2', '3', '4', '5', '6', '7'],
    naturalMinor: ['2', '3m', '4', '5', '6m', '7m'],
    harmonicMinor: ['2', '3m', '4', '5', '6m', '7'],
    melodicMinor: ['2', '3m', '4', '5', '6', '7'],
    dorian: ['2', '3m', '4', '5', '6', '7m'],
    phrygian: ['2m', '3m', '4', '5', '6m', '7m'],
    lydian: ['2', '3', '4aum', '5', '6', '7'],
    mixolydian: ['2', '3', '4', '5', '6', '7m'],
    aeolian: ['2', '3m', '4', '5', '6m', '7m'],
    locrian: ['2m', '3m', '4', '5dism', '6m', '7m'],
    pentatonicMinor: ['3m', '4', '5', '7m'],
    pentatonicMajor: ['2', '3', '5', '6'],
    hirajoshi: ['2', '3m', '5', '6m'],
    blues: ['3m', '4', '5dism', '5', '7m'],
    majorBlues: ['2', '3m', '3', '5', '6'],
    // modes of the harmonic minor
    locrianNat6: ['2m', '3m', '4', '5dism', '6', '7m'],
    ionianAug: ['2', '3', '4', '5aum', '6', '7'],
    dorianSharp4: ['2', '3m', '4aum', '5', '6', '7m'],
    phrygianDominant: ['2m', '3', '4', '5', '6m', '7m'],
    lydianSharp2: ['2aum', '3', '4aum', '5', '6', '7'],
    superlocrianBb7: ['2m', '3m', '4dism', '5dism', '6m', '7dism'],
    // modes of the melodic minor
    dorianB2: ['2m', '3m', '4', '5', '6', '7m'],
    lydianAug: ['2', '3', '4aum', '5aum', '6', '7'],
    lydianDominant: ['2', '3', '4aum', '5', '6', '7m'],
    mixolydianB6: ['2', '3', '4', '5', '6m', '7m'],
    locrianNat2: ['2', '3m', '4', '5dism', '6m', '7m'],
    altered: ['2m', '3m', '4dism', '5dism', '6m', '7m'],
    // modes of the Hirajoshi
    iwato: ['2m', '4', '5dism', '7m'],
    hirajoshi3: ['3', '4', '6', '7'],
    inScale: ['2m', '4', '5', '6m'],
    hirajoshi5: ['3', '4aum', '5', '7'],
} as const satisfies Record<string, readonly IntervalCode[]>;
export type ScaleName = keyof typeof SCALES;

export function scaleNotes(root: Note, scale: ScaleName): Note[] {
    return [root, ...SCALES[scale].map(i => transpose(root, i as IntervalCode)!)];
}

/** Chord type from the intervals above its root, or null when it isn't one we name. */
export function chordTypeOf(intervals: IntervalCode[]): ChordType | null {
    const key = [...intervals].sort().join(',');
    return CHORD_TYPES.find(t => [...CHORD_FORMULAS[t]].sort().join(',') === key) ?? null;
}

/** Chords built by stacking scale thirds on every degree (tetrads or triads). */
export function harmonicField(root: Note, scale: ScaleName, tetrads = true): { root: Note; type: ChordType | null }[] {
    const notes = scaleNotes(root, scale);
    return notes.map((n, i) => {
        const tones = (tetrads ? [2, 4, 6] : [2, 4]).map(step => notes[(i + step) % notes.length]);
        const intervals = tones.map(t => intervalBetween(n, t)).filter((x): x is IntervalCode => !!x);
        return { root: n, type: intervals.length === tones.length ? chordTypeOf(intervals) : null };
    });
}

const SUFFIX_ALIASES: [RegExp, ChordType][] = [
    [/^(maj7\(?#5\)?|maj7\+5|\+maj7)$/i, 'maj7#5'],
    [/^(mMaj7|mmaj7|mM7|m\(maj7\)|-Maj7)$/, 'mMaj7'],
    [/^(Maj7|maj7|M7|ma7|Δ7?)$/, 'maj7'],
    [/^(m7\(?b5\)?|ø7?|-7b5)$/, 'm7b5'],
    [/^(°7|o7|dim7)$/, 'dim7'],
    [/^(m7|-7|min7)$/, 'm7'],
    [/^7$/, '7'],
    [/^(m6|-6|min6)$/, 'm6'],
    [/^6$/, '6'],
    [/^7sus4?$/, '7sus4'],
    [/^sus4?$/, 'sus4'],
    [/^(m|-|min)$/, 'm'],
    [/^(\+|aug)$/, 'aug'],
    [/^(°|o|dim)$/, 'dim'],
    [/^(maj|M)?$/, 'maj'],
];

/** "Dm7", "BbMaj7", "F#m7(b5)", "G7", "C°" → root + type. */
export function parseChordSymbol(input: string): { root: Note; type: ChordType } | null {
    const m = /^\s*([A-Ga-g](?:#{1,2}|x|b{1,2})?)(.*?)\s*$/.exec(input.replace(/♯/g, '#').replace(/♭/g, 'b'));
    if (!m) return null;
    const root = parseNote(m[1]);
    if (!root) return null;
    const suffix = m[2].replace(/\s+/g, '');
    const type = SUFFIX_ALIASES.find(([re]) => re.test(suffix))?.[1];
    return type ? { root, type } : null;
}

/** Like parseChordSymbol, but ignores a slash bass and tensions in brackets: "C7(b9)", "Am/G" → C7, Am. */
export function parseChordLoose(input: string): { root: Note; type: ChordType } | null {
    const base = input.split('/')[0];
    return parseChordSymbol(base) ?? parseChordSymbol(base.replace(/\(.*\)$|alt$|\(?#11\)?$/, ''));
}

/** Each mode, the scale it comes from and the degree (1-based) it starts on. */
export const MODE_OF = {
    major: ['major', 1], dorian: ['major', 2], phrygian: ['major', 3], lydian: ['major', 4],
    mixolydian: ['major', 5], aeolian: ['major', 6], naturalMinor: ['major', 6], locrian: ['major', 7],
    harmonicMinor: ['harmonicMinor', 1], locrianNat6: ['harmonicMinor', 2], ionianAug: ['harmonicMinor', 3], dorianSharp4: ['harmonicMinor', 4],
    phrygianDominant: ['harmonicMinor', 5], lydianSharp2: ['harmonicMinor', 6], superlocrianBb7: ['harmonicMinor', 7],
    melodicMinor: ['melodicMinor', 1], dorianB2: ['melodicMinor', 2], lydianAug: ['melodicMinor', 3], lydianDominant: ['melodicMinor', 4],
    mixolydianB6: ['melodicMinor', 5], locrianNat2: ['melodicMinor', 6], altered: ['melodicMinor', 7],
    hirajoshi: ['hirajoshi', 1], iwato: ['hirajoshi', 2], hirajoshi3: ['hirajoshi', 3], inScale: ['hirajoshi', 4], hirajoshi5: ['hirajoshi', 5],
} as const satisfies Record<string, readonly [ScaleName, number]>;
export type ModeName = keyof typeof MODE_OF;

/** Scale a mode comes from and its tonic: D dorian → C major, B altered → C melodic minor. */
export function parentOf(root: Note, mode: ModeName): { root: Note; scale: ScaleName } | null {
    const [scale, degree] = MODE_OF[mode];
    if (degree === 1) return { root, scale };
    const up = invertInterval(SCALES[scale][degree - 2] as IntervalCode);
    const parent = up ? transpose(root, up) : null;
    return parent ? { root: parent, scale } : null;
}

/** Major scale a mode of the major scale comes from: D dorian → C, A phrygian → F. */
export const parentMajor = (root: Note, mode: ModeName): Note | null => parentOf(root, mode)?.root ?? null;

/** Pitches to play a chord: root in octave 3 and the other tones stacked above it. */
export function chordPitches(root: Note, type: ChordType, octave = 3): string[] {
    const notes = chordNotes(root, type);
    if (!notes) return [];
    const rootMidi = 12 * (octave + 1) + pitchClass(root);
    return notes.map((n, i) => {
        const midi = i === 0 ? rootMidi : rootMidi + ((pitchClass(n) - pitchClass(root) + 12) % 12 || 12);
        const oct = Math.floor((midi - pitchClass(n)) / 12) - 1;
        return `${formatNote(n)}${oct}`;
    });
}

// ── Functional analysis (major keys) ─────────────────────────────────────────

const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** Triad/tetrad pairs that count as "the same" diatonic chord when analysing. */
const SAME_FUNCTION: Partial<Record<ChordType, ChordType[]>> = {
    maj: ['maj7', '7', '6'], m: ['m7', 'm6'], dim: ['m7b5', 'dim7'], maj7: ['maj', '6'], m7: ['m', 'm6'], m7b5: ['dim'], '7': ['maj'],
    mMaj7: ['m', 'm6'], dim7: ['dim'],
};
const sameChord = (field: ChordType | null, chord: ChordType) => field === chord || !!(field && SAME_FUNCTION[field]?.includes(chord));

/** Modes a major key borrows from (modal interchange), most common first. */
export const BORROW_FROM: ScaleName[] = ['aeolian', 'dorian', 'mixolydian', 'phrygian', 'lydian', 'locrian', 'harmonicMinor', 'melodicMinor'];

/** Quality mark used to compare analyses: m (minor), ° (diminished), ø (half-diminished) or nothing. */
function qualityOf(type: ChordType): string {
    if (type === 'm7b5') return 'ø';
    if (type === 'dim' || type === 'dim7') return '°';
    return type === 'm' || type === 'm7' || type === 'm6' || type === 'mMaj7' ? 'm' : '';
}

export interface ChordAnalysis {
    /** How it is written in the course: "IIIm7", "V/II", "bVIIMaj7", "bVII7 · susV/VI". */
    display: string;
    /** Normalized answers that count as right (see normalizeAnalysis). */
    accept: string[];
    /** Modes a borrowed chord can come from. */
    from: ScaleName[];
}

/**
 * Full analysis of a chord in a major key: diatonic degree, secondary
 * dominant (V/x, also towards borrowed chords: V/bIII), tritone substitute
 * (susV/x) or modal interchange (IVm7, bVIMaj7, bVII7…, with the modes it
 * can come from). Ambiguous dominants accept every valid reading.
 */
export function analyzeChordFull(key: Note, symbol: string): ChordAnalysis | null {
    const chord = parseChordLoose(symbol);
    if (!chord) return null;
    const scale = majorScale(key);
    const field = harmonicField(key, 'major');
    const stepOf = (n: Note) => (LETTERS.indexOf(n.letter) - LETTERS.indexOf(key.letter) + 7) % 7;
    const romanOf = (n: Note) => {
        const step = stepOf(n);
        const acc = n.accidental - scale[step].accidental;
        return acc === 0 ? ROMANS[step] : acc === -1 ? `b${ROMANS[step]}` : acc === 1 ? `#${ROMANS[step]}` : null;
    };
    const diatonicDegree = (n: Note) => field.findIndex(c => noteEquals(c.root, n));
    // dominants only borrow (or point to borrowed chords) from the common minor modes: bVII7, IV7, V/bIII, V/bVI…
    const DOMINANT_BORROW: ScaleName[] = ['aeolian', 'dorian'];
    const borrowedRoot = (n: Note) => DOMINANT_BORROW.some(m => harmonicField(key, m).some(c => noteEquals(c.root, n)));

    const roman = romanOf(chord.root);
    if (!roman) return null;
    const step = stepOf(chord.root);
    const q = qualityOf(chord.type);
    const d = diatonicDegree(chord.root);

    if (d >= 0 && sameChord(field[d].type, chord.type) && !(chord.type === '7' && d !== 4)) {
        const accept = [ROMANS[d], ROMANS[d] + q];
        if (q === 'ø' || q === '°') accept.push(`${ROMANS[d]}m`);
        return { display: `${ROMANS[d]}${CHORD_SUFFIX[chord.type]}`, accept, from: [] };
    }

    const readings: string[] = [];
    const accept: string[] = [];
    if (chord.type === '7' || chord.type === '7sus4') {
        const target = transpose(chord.root, '4')!;
        const td = diatonicDegree(target);
        if (td >= 0 && td !== 6) { readings.push(`V/${ROMANS[td]}`); accept.push(`V/${ROMANS[td]}`); }
        else if (borrowedRoot(target) && romanOf(target)) { readings.push(`V/${romanOf(target)}`); accept.push(`V/${romanOf(target)}`); }
        const half = transpose(chord.root, '7')!;
        const hd = diatonicDegree(half);
        if (hd >= 0 && hd !== 6) { readings.push(`susV/${ROMANS[hd]}`); accept.push(`susV/${ROMANS[hd]}`); }
    }
    const hasSecondary = readings.some(r => /^V\/[IV]+$/.test(r));
    const modes = chord.type === '7' || chord.type === '7sus4' ? DOMINANT_BORROW : BORROW_FROM;
    const from = hasSecondary ? [] : modes.filter(m => {
        const c = harmonicField(key, m)[step];
        return noteEquals(c.root, chord.root) && sameChord(c.type, chord.type);
    });
    if (from.length) {
        readings.unshift(`${roman}${CHORD_SUFFIX[chord.type]}`);
        accept.push(roman + q);
    }
    return readings.length ? { display: readings.join(' · '), accept, from } : null;
}

/** Short analysis of a chord in a major key ("III", "V/II", "susV/I", "IVm7"), or null. */
export function analyzeChord(key: Note, symbol: string): string | null {
    const a = analyzeChordFull(key, symbol);
    return a ? a.display : null;
}

/**
 * Canonical form of a typed analysis. Secondary dominants keep degrees only
 * ("V7/IIm7" → "V/II"); a single degree keeps its quality mark ("IVm7" →
 * "IVm", "bVIMaj7" → "bVI", "IIm7(b5)" → "IIø", "vii°" → "VII°", "iv" → "IVm").
 */
export function normalizeAnalysis(input: string): string {
    const parts = input.replace(/♭/g, 'b').replace(/♯/g, '#').split('/');
    return parts.map(part => {
        const m = /^\s*(sus)?\s*([b#]?)\s*([ivIV]+)(.*)$/i.exec(part.replace(/sub/i, 'sus'));
        if (!m) return part.trim().toUpperCase();
        const head = `${m[1] ? 'sus' : ''}${m[2]}${m[3].toUpperCase()}`;
        if (parts.length > 1) return head;
        const rest = m[4].trim();
        const q = /ø|b5/.test(rest) ? 'ø' : /^(°|o|dim)/.test(rest) ? '°' : /^(m(?!aj)|-|min)/.test(rest) ? 'm'
            : !rest && m[3] === m[3].toLowerCase() ? 'm' : '';
        return head + q;
    }).join('/');
}
