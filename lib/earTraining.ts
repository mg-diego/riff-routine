/**
 * Ear-training drills: what each mode asks, its levels, and how a question is built.
 * Pure data and logic; the panel turns questions into sound with the guitar sampler.
 */
import { CHROMATIC_NOTES } from './constants';
import { harmonize, prettyNote, type DiatonicChord } from './harmony';

export type EarMode = 'intervals' | 'chords' | 'degrees';
export const EAR_MODES: EarMode[] = ['intervals', 'chords', 'degrees'];

/** How an interval is played: one note after the other (up/down) or both at once. */
export type IntervalDirection = 'up' | 'down' | 'together';

// ── Intervals ────────────────────────────────────────────────
export const INTERVAL_SEMITONES: Record<string, number> = {
    m2: 1, M2: 2, m3: 3, M3: 4, P4: 5, TT: 6, P5: 7, m6: 8, M6: 9, m7: 10, M7: 11, P8: 12,
};

// ── Chord qualities (data/chords.json suffixes) ─────────────
export const CHORD_QUALITY_INTERVALS: Record<string, number[]> = {
    major: [0, 4, 7], m: [0, 3, 7], sus2: [0, 2, 7], sus4: [0, 5, 7], '5': [0, 7, 12],
    '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
    dim: [0, 3, 6], aug: [0, 4, 8], m7b5: [0, 3, 6, 10],
};

export interface EarLevel {
    id: number;
    /** Answers offered: interval ids, chord suffixes or 0-based degrees (as strings). */
    options: string[];
}

export const EAR_LEVELS: Record<EarMode, EarLevel[]> = {
    intervals: [
        { id: 1, options: ['m3', 'M3', 'P5', 'P8'] },
        { id: 2, options: ['M2', 'm3', 'M3', 'P4', 'P5', 'P8'] },
        { id: 3, options: ['m2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'P8'] },
        { id: 4, options: Object.keys(INTERVAL_SEMITONES) },
    ],
    chords: [
        { id: 1, options: ['major', 'm'] },
        { id: 2, options: ['major', 'm', 'sus2', 'sus4', '5'] },
        { id: 3, options: ['major', 'm', '7', 'm7', 'maj7', 'sus4'] },
        { id: 4, options: ['major', 'm', '7', 'm7', 'maj7', 'dim', 'aug', 'm7b5'] },
    ],
    degrees: [
        { id: 1, options: ['0', '3', '4'] },
        { id: 2, options: ['0', '3', '4', '5'] },
        { id: 3, options: ['0', '1', '3', '4', '5'] },
        { id: 4, options: ['0', '1', '2', '3', '4', '5', '6'] },
    ],
};

/** A question: the answer plus what is needed to play it (and to play the other options for comparison). */
export interface EarQuestion {
    mode: EarMode;
    answer: string;
    /** intervals: lower note (MIDI). chords: root pitch class. degrees: key pitch class. */
    base: number;
}

const randomOf = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

/** A new question, never the exact same one twice in a row. */
export function newQuestion(mode: EarMode, level: EarLevel, previous: EarQuestion | null): EarQuestion {
    for (let tries = 0; tries < 8; tries++) {
        const answer = randomOf(level.options);
        // Intervals sit in the guitar's middle register (C3–C4 for the lower note).
        const base = mode === 'intervals' ? 48 + Math.floor(Math.random() * 13) : Math.floor(Math.random() * 12);
        const q = { mode, answer, base };
        if (!previous || previous.answer !== q.answer || previous.base !== q.base) return q;
    }
    return { mode, answer: randomOf(level.options), base: Math.floor(Math.random() * 12) };
}

export const midiToNote = (midi: number) => `${CHROMATIC_NOTES[midi % 12]}${Math.floor(midi / 12) - 1}`;

/** Notes of a chord quality on a root, voiced from the low register (fallback when there is no diagram). */
export function qualityVoicing(rootPc: number, quality: string): string[] {
    const bass = 40 + ((rootPc - 4 + 12) % 12); // E2–D#3
    const ivs = CHORD_QUALITY_INTERVALS[quality] ?? [0, 4, 7];
    return [bass, ...ivs.map(iv => bass + 12 + iv)].map(midiToNote);
}

/** The diatonic triads of a major key, for the degree drill. */
export const degreeChords = (keyPc: number): DiatonicChord[] => harmonize(keyPc, 'ionian', 'triads');

/** Display name of a pitch class as a key ("D♭", "F♯" by fewer accidentals). */
export const keyName = (keyPc: number) => prettyNote(degreeChords(keyPc)[0]?.root ?? CHROMATIC_NOTES[keyPc]);

// ── Session stats ────────────────────────────────────────────
export interface OptionStats { asked: number; correct: number }
export type SessionStats = Record<string, OptionStats>;

/** Records an answer against the option that was actually played. */
export function recordAnswer(stats: SessionStats, answer: string, isCorrect: boolean): SessionStats {
    const prev = stats[answer] ?? { asked: 0, correct: 0 };
    return { ...stats, [answer]: { asked: prev.asked + 1, correct: prev.correct + (isCorrect ? 1 : 0) } };
}
