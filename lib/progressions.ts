/**
 * The app's chord progressions, in one place so the panels that play them agree on names
 * (i18n namespace `Progressions`, keyed by id).
 *
 * Two families, because they serve different jobs:
 *  - DRILLS (harmonization → practice) are written as scale degrees, so the same drill fits
 *    any seven-note scale and can be moved around the circle of fifths: you learn the shape
 *    of the progression, not a list of chord names.
 *  - STARTERS (composition) are concrete song beginnings in major or minor, with durations
 *    and chords from outside the key (♭VII, secondary dominants, blues sevenths).
 */
import { harmonize, type ChordSize } from './harmony';
import type { Mode, Quality, SketchChord } from './composition';

// ── Drills ───────────────────────────────────────────────────────────

export interface DegreeProgression {
    id: string;
    /** 0-based scale degrees, one per chord. */
    degrees: number[];
}

/** Defined by degree, so each one fits any seven-note scale (ii–V–I in major, ii°–v–i in minor). */
export const DEGREE_PROGRESSIONS: DegreeProgression[] = [
    { id: 'basic', degrees: [0, 3, 4, 0] },
    { id: 'twoFiveOne', degrees: [1, 4, 0, 0] },
    { id: 'pop', degrees: [0, 4, 5, 3] },
    { id: 'fifties', degrees: [0, 5, 3, 4] },
    { id: 'sadPop', degrees: [5, 3, 0, 4] },
    { id: 'turnaround', degrees: [0, 5, 1, 4] },
    { id: 'descending', degrees: [0, 6, 5, 4] },
    { id: 'circle', degrees: [0, 3, 6, 2, 5, 1, 4, 0] },
];

export type TransposeMode = 'off' | 'fourths' | 'fifths';

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** Key (pitch class) of a given loop when the progression moves around the circle. */
export function keyForLoop(baseRootPc: number, loop: number, mode: TransposeMode, every: number): number {
    if (mode === 'off') return mod12(baseRootPc);
    const step = mode === 'fourths' ? 5 : 7;
    return mod12(baseRootPc + Math.floor(loop / Math.max(1, every)) * step);
}

// ── Starters ─────────────────────────────────────────────────────────

export interface Template { id: string; mode: Mode; chords: SketchChord[] }

const tpl = (id: string, mode: Mode, chords: [number, Quality, number?][]): Template =>
    ({ id, mode, chords: chords.map(([degree, quality, beats = 4]) => ({ degree, quality, beats })) });

/** Chords as semitones above the tonic + quality, so they follow the song's key. */
export const TEMPLATES: Template[] = [
    tpl('pop', 'major', [[0, 'major'], [7, 'major'], [9, 'm'], [5, 'major']]),
    tpl('fifties', 'major', [[0, 'major'], [9, 'm'], [5, 'major'], [7, 'major']]),
    tpl('emotive', 'major', [[9, 'm'], [5, 'major'], [0, 'major'], [7, 'major']]),
    tpl('rock', 'major', [[0, 'major'], [10, 'major'], [5, 'major'], [0, 'major']]),
    tpl('canon', 'major', [[0, 'major'], [7, 'major'], [9, 'm'], [4, 'm'], [5, 'major'], [0, 'major'], [5, 'major'], [7, 'major']]),
    tpl('jazz', 'major', [[2, 'm7'], [7, '7'], [0, 'maj7', 8]]),
    tpl('blues', 'major', [[0, '7'], [5, '7'], [0, '7', 8], [5, '7', 8], [0, '7', 8], [7, '7'], [5, '7'], [0, '7'], [7, '7']]),
    tpl('andalusian', 'minor', [[0, 'm'], [10, 'major'], [8, 'major'], [7, 'major']]),
    tpl('epic', 'minor', [[0, 'm'], [8, 'major'], [3, 'major'], [10, 'major']]),
    tpl('ballad', 'minor', [[0, 'm'], [5, 'm'], [10, 'major'], [3, 'major']]),
    tpl('heroic', 'minor', [[0, 'm'], [8, 'major'], [10, 'major'], [0, 'm']]),
    tpl('minorJazz', 'minor', [[2, 'm7b5'], [7, '7'], [0, 'm7', 8]]),
    tpl('minorBlues', 'minor', [[0, 'm7', 8], [0, 'm7', 8], [5, 'm7', 8], [0, 'm7', 8], [8, '7'], [7, '7'], [0, 'm7'], [7, '7']]),
];

// ── From a drill to a song ───────────────────────────────────────────

/** The harmonization scales the composition panel can write in (it only works in major / minor). */
export const COMPOSABLE_SCALES: Record<string, Mode> = { ionian: 'major', aeolian: 'minor' };
export const SCALE_FOR_MODE: Record<Mode, string> = { major: 'ionian', minor: 'aeolian' };

/** Harmonization quality names → composition ones (only what major and minor keys produce). */
const QUALITY_MAP: Record<string, Quality> = {
    'Maj': 'major', 'm': 'm', 'dim': 'dim', 'aug': 'aug',
    'Maj7': 'maj7', 'm7': 'm7', '7': '7', 'm7♭5': 'm7b5',
};

/**
 * A drill played in a key, as the chords of a song sketch. Null when the scale can't be
 * composed in or a chord has no equivalent in the composition panel.
 */
export function drillToSketchChords(
    rootPc: number, scaleKey: string, size: ChordSize, degrees: number[], beats: number,
): SketchChord[] | null {
    if (!COMPOSABLE_SCALES[scaleKey]) return null;
    const chords = harmonize(rootPc, scaleKey, size);
    const out: SketchChord[] = [];
    for (const d of degrees) {
        const chord = chords[d];
        const quality = chord && QUALITY_MAP[chord.quality];
        if (!quality) return null;
        out.push({ degree: mod12(chord.pitchClass - rootPc), quality, beats });
    }
    return out;
}
