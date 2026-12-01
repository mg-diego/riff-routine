// Tuner logic (pure): tunings, the string or note a reading is aimed at, and the
// smoothing that turns the worklet's raw readings ('tune' messages, ~25 per second)
// into a steady needle. Audio side: lib/onsetWorklet.ts (analyseTune), hooks/useTuner.ts.

/** Open strings as MIDI notes, low to high. Names live in `Tuner.tunings.<id>`. */
export const TUNINGS = {
    standard: [40, 45, 50, 55, 59, 64],
    dropD: [38, 45, 50, 55, 59, 64],
    halfDown: [39, 44, 49, 54, 58, 63],
    fullDown: [38, 43, 48, 53, 57, 62],
    dropCSharp: [37, 44, 49, 54, 58, 63],
    dropC: [36, 43, 48, 53, 57, 62],
    openG: [38, 43, 50, 55, 59, 62],
    openD: [38, 45, 50, 54, 57, 62],
    openE: [40, 47, 52, 56, 59, 64],
    dadgad: [38, 45, 50, 55, 57, 62],
    sevenString: [35, 40, 45, 50, 55, 59, 64],
} as const satisfies Record<string, readonly number[]>;

export type TuningId = keyof typeof TUNINGS;
/** 'chromatic': aim at the nearest semitone, whatever the tuning. */
export type TunerMode = TuningId | 'chromatic';
export const TUNER_MODES: TunerMode[] = ['chromatic', ...Object.keys(TUNINGS) as TuningId[]];

export const A4_DEFAULT = 440;
export const A4_MIN = 430;
export const A4_MAX = 450;

/** Within this many cents a string counts as in tune. */
export const IN_TUNE_CENTS = 3;
/** The needle's scale: ±50 cents (a quarter tone each way). */
export const NEEDLE_RANGE_CENTS = 50;

/** Readings the tuner trusts: a clear period (YIN dip) and some signal (≈ −54 dBFS). */
export const MAX_CLARITY = 0.2;
export const MIN_RMS = 0.002;
/** Readings kept for the median; a jump of more than this (semitones) starts a new note. */
const HISTORY = 5;
const NEW_NOTE_SEMITONES = 0.5;
/** Without a usable reading for this long the note is shown as released. */
export const HOLD_MS = 1500;

export const isTunerMode = (v: unknown): v is TunerMode => typeof v === 'string' && (TUNER_MODES as string[]).includes(v);

/** Hz → MIDI note as a float (69 = A4 at the reference). */
export const hzToMidi = (hz: number, a4 = A4_DEFAULT) => 69 + 12 * Math.log2(hz / a4);
export const midiToHz = (midi: number, a4 = A4_DEFAULT) => a4 * Math.pow(2, (midi - 69) / 12);

export interface TunerTarget {
    /** MIDI note aimed at. */
    midi: number;
    /** Index in the tuning's strings (low to high), null in chromatic mode. */
    string: number | null;
}

/**
 * What a reading is aimed at: the locked string, else the nearest string of the
 * tuning, else (chromatic) the nearest semitone.
 */
export function targetFor(midi: number, mode: TunerMode, lockedString: number | null = null): TunerTarget {
    if (mode === 'chromatic') return { midi: Math.round(midi), string: null };
    const strings = TUNINGS[mode];
    if (lockedString !== null && lockedString >= 0 && lockedString < strings.length) {
        return { midi: strings[lockedString], string: lockedString };
    }
    let best = 0;
    for (let i = 1; i < strings.length; i++) {
        if (Math.abs(strings[i] - midi) < Math.abs(strings[best] - midi)) best = i;
    }
    return { midi: strings[best], string: best };
}

/** Steady reading out of the raw ones: median of the last few that agree on the note. */
export class TunerSmoother {
    private values: number[] = [];

    /** Feeds one usable reading (MIDI float); returns the smoothed value once there are enough. */
    push(midi: number): number | null {
        const current = this.value();
        if (current !== null && Math.abs(midi - current) > NEW_NOTE_SEMITONES) this.values = [];
        this.values.push(midi);
        if (this.values.length > HISTORY) this.values.shift();
        return this.value();
    }

    /** Median of the kept readings (needs 3), null before that. */
    value(): number | null {
        if (this.values.length < 3) return null;
        const sorted = [...this.values].sort((a, b) => a - b);
        return sorted[Math.floor(sorted.length / 2)];
    }

    reset() { this.values = []; }
}

export interface TunerReading {
    /** Smoothed pitch (MIDI float, at the reference). */
    midi: number;
    hz: number;
    target: TunerTarget;
    /** Away from the target: positive = sharp (loosen), negative = flat (tighten). */
    cents: number;
    inTune: boolean;
}

export function readingFor(midi: number, a4: number, mode: TunerMode, lockedString: number | null): TunerReading {
    const target = targetFor(midi, mode, lockedString);
    const cents = (midi - target.midi) * 100;
    return { midi, hz: midiToHz(midi, a4), target, cents, inTune: Math.abs(cents) <= IN_TUNE_CENTS };
}
