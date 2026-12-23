/**
 * Diatonic harmony for the harmonization panel: spells a key's scale, builds the chord on
 * each degree by stacking thirds inside the scale, names it (symbol, roman numeral, tonal
 * function) and turns it into notes the guitar sampler can strum.
 *
 * Only seven-note scales are harmonized: each degree then takes the next letter, so the
 * spelling (F# in G major, B natural in A harmonic minor) falls out of the scale itself.
 */
import { CHORD_INTERVALS, CHROMATIC_NOTES, ROOTS, SCALES, SHARP_NOTES, FLAT_NOTES } from './constants';

export type ChordSize = 'triads' | 'tetrads';
export type HarmonicFunction = 'tonic' | 'subdominant' | 'dominant';

export interface ChordTone {
    /** Spelled note, ASCII accidentals ("Bb", "F#", "Ebb"). */
    note: string;
    /** Interval above the chord root ("1", "♭3", "5", "♭7"). */
    interval: string;
}

export interface DiatonicChord {
    /** 0-based degree of the scale. */
    degree: number;
    /** Roman numeral with case and quality marks ("ii7", "♭VII", "viiø7"). */
    roman: string;
    /** Spelled chord root, ASCII accidentals. */
    root: string;
    pitchClass: number;
    /** Quality as named in CHORD_INTERVALS ("Maj7", "m7♭5"). */
    quality: string;
    /** Display symbol, ASCII accidentals ("Bbmaj7", "F#m7♭5"). */
    name: string;
    /** Semitones above the root, low to high. */
    intervals: number[];
    tones: ChordTone[];
    /** Tonal function, only for scales that work tonally (major, minor). */
    fn: HarmonicFunction | null;
}

/** Scales the panel can harmonize: the seven-note ones. */
export const HARMONIZABLE_SCALES = Object.keys(SCALES).filter(k => SCALES[k].intervals?.length === 7);

/** Scales with a tonal centre where tonic / subdominant / dominant applies. */
const FUNCTIONAL_SCALES = new Set(['ionian', 'aeolian', 'harmonic-minor', 'melodic-minor', 'harmonic-major']);

/** Classic degree → function map (I iii vi tonic, ii IV subdominant, V vii dominant). */
const DEGREE_FUNCTION: HarmonicFunction[] = ['tonic', 'subdominant', 'tonic', 'subdominant', 'dominant', 'tonic', 'dominant'];

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const mod12 = (n: number) => ((n % 12) + 12) % 12;
/** Signed distance in semitones, folded into -6..5. */
const signedDiff = (n: number) => { const m = mod12(n); return m > 6 ? m - 12 : m; };

const ACCIDENTALS: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' };

/** Spells the pitch class with the given letter, or falls back to a plain sharp name. */
function spell(pitchClass: number, letter: string): string {
    const diff = signedDiff(pitchClass - LETTER_PC[letter]);
    const acc = ACCIDENTALS[diff];
    return acc === undefined ? SHARP_NOTES[mod12(pitchClass)] : letter + acc;
}

export function pitchClassOf(note: string): number {
    const letter = note.charAt(0).toUpperCase();
    let pc = LETTER_PC[letter] ?? 0;
    for (const ch of note.slice(1)) {
        if (ch === '#' || ch === '♯') pc += 1;
        else if (ch === 'b' || ch === '♭') pc -= 1;
    }
    return mod12(pc);
}

const accidentalCount = (note: string) => note.length - 1;

/** Letters above the root for each interval of scales that don't take one letter per note (b5, not #4: A C D Eb E G). */
const LETTER_STEPS = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
const letterSteps = (intervals: number[]) =>
    intervals.length === 7 ? intervals.map((_, i) => i) : intervals.map(iv => LETTER_STEPS[mod12(iv)]);

/** Black keys usually written as flats when both spellings need as many accidentals (Eb minor). */
const FLAT_ON_TIE = new Set(['D#', 'A#']);

/** The scale spelled from a given root name (letter + accidentals). */
function spellFrom(rootName: string, intervals: number[]): string[] {
    const rootPc = pitchClassOf(rootName);
    const letterIdx = ROOTS.indexOf(rootName.charAt(0));
    const steps = letterSteps(intervals);
    return intervals.map((iv, i) => spell(rootPc + iv, ROOTS[(letterIdx + steps[i]) % 7]));
}

/**
 * Spells a scale on a pitch class, choosing between the sharp and flat name of a black key
 * by whichever needs fewer accidentals (Db major, but C# minor).
 */
export function spellScale(rootPc: number, scaleKey: string): string[] {
    const intervals: number[] = SCALES[scaleKey]?.intervals ?? [];
    const sharp = SHARP_NOTES[mod12(rootPc)];
    const flat = FLAT_NOTES[mod12(rootPc)];
    if (sharp === flat) return spellFrom(sharp, intervals);
    const a = spellFrom(sharp, intervals);
    const b = spellFrom(flat, intervals);
    const cost = (s: string[]) => s.reduce((n, note) => n + accidentalCount(note), 0);
    return cost(b) < cost(a) || (cost(b) === cost(a) && FLAT_ON_TIE.has(sharp)) ? b : a;
}

/**
 * How to write each pitch class (index 0 = C) over a scale: its own notes as the key spells them
 * (Eb in C minor, F# in G major) and the rest with the same kind of accidental. For display only:
 * the tools compare notes by their sharp names (CHROMATIC_NOTES).
 */
export function noteNamesFor(root: string, scaleKey: string): string[] {
    const rootPc = pitchClassOf(root);
    const intervals: number[] = SCALES[scaleKey]?.intervals ?? [];
    const spelled = spellScale(rootPc, scaleKey);
    const flats = spelled.some(n => n.slice(1).startsWith('b'));
    const names = [...(flats ? FLAT_NOTES : SHARP_NOTES)];
    // A double accidental (F## in G# harmonic minor) reads worse on a fretboard dot than the plain name.
    intervals.forEach((iv, i) => { if (spelled[i].length <= 2) names[mod12(rootPc + iv)] = spelled[i]; });
    return names;
}

/** A key's tonic as it is written: "A#" minor is Bb minor, "C#" minor stays C# minor. */
export const keyRootName = (root: string, tonality?: string | null): string =>
    noteNamesFor(root, tonality === 'minor' ? 'aeolian' : 'ionian')[pitchClassOf(root)];

/** Interval name from its size in semitones and in letter steps (2 = a third). */
function intervalLabel(semitones: number, letterSteps: number): string {
    const natural = MAJOR_STEPS[letterSteps % 7];
    const diff = signedDiff(semitones - natural);
    const number = String((letterSteps % 7) + 1);
    // Fourths and fifths are perfect: a lowered one is diminished (♭5), not "minor".
    const marks: Record<number, string> = { [-2]: '♭♭', [-1]: '♭', 0: '', 1: '♯', 2: '♯♯' };
    return (marks[diff] ?? '') + number;
}

/** The key's scale as spelled notes with their degree ("1", "2", "♭3"…). */
export function scaleDegrees(rootPc: number, scaleKey: string): ChordTone[] {
    const intervals: number[] = SCALES[scaleKey]?.intervals ?? [];
    const notes = spellScale(rootPc, scaleKey);
    return intervals.map((iv, i) => ({ note: notes[i], interval: intervalLabel(iv, i) }));
}

const findQuality = (intervals: number[], fallback: string | undefined): string => {
    const key = intervals.join(',');
    const match = Object.entries(CHORD_INTERVALS).find(([, ivs]) => ivs.join(',') === key);
    return match?.[0] ?? fallback ?? 'Maj';
};

/** How each quality reads after the root name. */
const SYMBOL_SUFFIX: Record<string, string> = {
    'Maj': '', 'm': 'm', 'dim': 'dim', 'aug': 'aug', '5': '5',
    'Maj7': 'maj7', 'm7': 'm7', '7': '7', 'm7♭5': 'm7♭5', 'dim7': 'dim7',
    'mMaj7': 'm(maj7)', 'Maj7#5': 'maj7♯5', '7#5': '7♯5', '7♭5': '7♭5',
    'mMaj7♭5': 'm(maj7)♭5', 'mMaj7#5': 'm(maj7)♯5', 'Maj7♭5': 'maj7♭5', 'Maj7#3': 'maj7sus4',
};

/** How each quality reads after a roman numeral (the case already says major/minor). */
const ROMAN_SUFFIX: Record<string, string> = {
    'Maj': '', 'm': '', 'dim': '°', 'aug': '+', '5': '5',
    'Maj7': 'maj7', 'm7': '7', '7': '7', 'm7♭5': 'ø7', 'dim7': '°7',
    'mMaj7': '(maj7)', 'Maj7#5': '+maj7', '7#5': '+7', '7♭5': '7♭5',
    'mMaj7♭5': '°(maj7)', 'mMaj7#5': '+(maj7)', 'Maj7♭5': 'maj7♭5', 'Maj7#3': 'maj7sus4',
};

/** Chord-database suffix for each quality (data/chords.json keys: "Cmaj7", "Cm7b5"). */
const DB_SUFFIX: Record<string, string> = {
    'Maj': 'major', 'm': 'm', 'dim': 'dim', 'aug': 'aug', '5': '5',
    'Maj7': 'maj7', 'm7': 'm7', '7': '7', 'm7♭5': 'm7b5', 'dim7': 'dim7',
    'mMaj7': 'mmaj7', 'Maj7#5': 'augmaj7', '7#5': 'aug7', '7♭5': '7b5',
    'mMaj7♭5': 'mmaj7b5', 'mMaj7#5': 'mmaj7#5', 'Maj7♭5': 'maj7b5', 'Maj7#3': 'maj7sus4',
};

/** Root + suffix to look the chord up in the voicing database (any enharmonic root exists there). */
export function chordDbKey(chord: DiatonicChord): { root: string; suffix: string } {
    return { root: SHARP_NOTES[chord.pitchClass], suffix: DB_SUFFIX[chord.quality] ?? 'major' };
}

/** All chords of a seven-note scale on the given key. */
export function harmonize(rootPc: number, scaleKey: string, size: ChordSize): DiatonicChord[] {
    const scale = SCALES[scaleKey];
    const intervals: number[] = scale?.intervals ?? [];
    if (intervals.length !== 7) return [];
    const notes = spellScale(rootPc, scaleKey);
    const voices = size === 'tetrads' ? 4 : 3;
    const functional = FUNCTIONAL_SCALES.has(scaleKey);

    return intervals.map((iv, degree) => {
        const stack = Array.from({ length: voices }, (_, v) => (degree + v * 2) % 7);
        const chordIntervals = stack.map(d => mod12(intervals[d] - iv));
        const quality = findQuality(chordIntervals, scale[size]?.[degree]);
        const root = notes[degree];
        // Minor-family qualities ("m…", "dim…") take a lowercase numeral; "Maj…" is uppercase.
        const minorThird = quality.startsWith('m') || quality.startsWith('dim');

        const accidental = { [-2]: '♭♭', [-1]: '♭', 0: '', 1: '♯', 2: '♯♯' }[signedDiff(iv - MAJOR_STEPS[degree])] ?? '';
        const numeral = minorThird ? ROMANS[degree].toLowerCase() : ROMANS[degree];

        return {
            degree,
            roman: accidental + numeral + (ROMAN_SUFFIX[quality] ?? ''),
            root,
            pitchClass: mod12(rootPc + iv),
            quality,
            name: root + (SYMBOL_SUFFIX[quality] ?? quality),
            intervals: chordIntervals,
            tones: stack.map((d, v) => ({
                note: notes[d],
                interval: intervalLabel(chordIntervals[v], v * 2),
            })),
            fn: functional ? DEGREE_FUNCTION[degree] : null,
        };
    });
}

/** Typographic accidentals for display ("Bb" → "B♭", "F#" → "F♯"); the root letter is kept. */
export function prettyNote(text: string): string {
    return text.replace(/^([A-G])(#{1,2}|b{1,2})/, (_, letter: string, acc: string) =>
        letter + acc.replace(/#/g, '♯').replace(/b/g, '♭'));
}

/**
 * A strummable voicing for the sampler: the root low (E2–D#3) and the chord in close
 * position an octave above. Returned as Tone note names, low to high.
 */
export function strumVoicing(chord: DiatonicChord): string[] {
    const E2 = 40;
    const bass = E2 + mod12(chord.pitchClass - 4);
    const midis = [bass, ...chord.intervals.map(iv => bass + 12 + iv)];
    // Triads get the root doubled on top so they ring as full as a four-note chord.
    if (chord.intervals.length === 3) midis.push(bass + 24);
    return midis.map(m => `${CHROMATIC_NOTES[m % 12]}${Math.floor(m / 12) - 1}`);
}
