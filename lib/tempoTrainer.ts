/**
 * Tempo trainer: changes the metronome tempo bar by bar.
 * - ramp: starts at the set tempo and climbs `rampStep` BPM every `rampEvery` bars up to `rampTarget`, then holds.
 * - interval: alternates `intervalBars` bars slow (`slowPct` of the set tempo) and the same number at full tempo.
 */
export type TrainerMode = 'off' | 'ramp' | 'interval';

export interface TrainerSettings {
    mode: TrainerMode;
    rampTarget: number;
    rampStep: number;
    rampEvery: number;
    slowPct: number;
    intervalBars: number;
    /** Beats 2..n of the bar before a noticeable tempo change rise in pitch and level (cueClickFor). */
    cueSound: boolean;
}

export const RAMP_STEP_OPTIONS = [1, 2, 5, 10];
export const RAMP_EVERY_OPTIONS = [1, 2, 4, 8];
export const SLOW_PCT_OPTIONS = [50, 60, 70, 80, 90];
export const INTERVAL_BARS_OPTIONS = [1, 2, 4, 8];

export const DEFAULT_TRAINER: TrainerSettings = {
    mode: 'off', rampTarget: 120, rampStep: 2, rampEvery: 2, slowPct: 70, intervalBars: 2, cueSound: false,
};

/**
 * Worth announcing: at least 4 BPM or 5 % of the current tempo. Small ramp
 * steps (+1/+2) stay silent; slow/fast switches and big steps get a heads-up.
 */
export function isNoticeableChange(from: number, to: number): boolean {
    const diff = Math.abs(to - from);
    return diff > 0 && diff >= Math.max(4, from * 0.05);
}

/**
 * Notes for the countdown, read from the last beat backwards: the last beat
 * before a change is always G#6, the leading tone into the A6 downbeat
 * accent of the next bar (C#6 → E6 → G#6 → A6 in 4/4).
 */
const CUE_NOTES_FROM_END = [1661.2, 1318.5, 1108.7, 987.8, 880];

/**
 * Click for beat `beat` (1-based beats after the downbeat, 1..beatsPerMeasure-1)
 * of the bar before a noticeable tempo change: the regular click, but rising in
 * pitch and getting louder towards the change. The downbeat is never touched.
 */
export function cueClickFor(beat: number, beatsPerMeasure: number): { freq: number; peak: number } {
    const fromEnd = Math.max(0, beatsPerMeasure - 1 - beat);
    const cueBeats = Math.max(1, beatsPerMeasure - 1);
    const progress = cueBeats === 1 ? 1 : (beat - 1) / (cueBeats - 1); // 0 on beat 2 … 1 on the last beat
    return {
        freq: CUE_NOTES_FROM_END[Math.min(fromEnd, CUE_NOTES_FROM_END.length - 1)],
        peak: 0.6 + 0.3 * progress, // regular beat is 0.5
    };
}

const MIN_TRAINER_BPM = 10;

/** Tempo for a bar (0-based, counted from the first bar after the count-in). */
export function trainerBpmForBar(base: number, t: TrainerSettings, bar: number): number {
    switch (t.mode) {
        case 'ramp': {
            if (t.rampTarget <= base) return base;
            const steps = Math.floor(bar / Math.max(1, t.rampEvery));
            return Math.min(t.rampTarget, base + steps * t.rampStep);
        }
        case 'interval': {
            const slowPhase = Math.floor(bar / Math.max(1, t.intervalBars)) % 2 === 0;
            return slowPhase ? Math.max(MIN_TRAINER_BPM, Math.round((base * t.slowPct) / 100)) : base;
        }
        default:
            return base;
    }
}

/** Bars until a ramp reaches its target (0 when there is nothing to climb). */
export function rampBarsToTarget(base: number, t: Pick<TrainerSettings, 'rampTarget' | 'rampStep' | 'rampEvery'>): number {
    if (t.rampTarget <= base || t.rampStep <= 0) return 0;
    return Math.ceil((t.rampTarget - base) / t.rampStep) * Math.max(1, t.rampEvery);
}

/** Sanitises stored values so a bad localStorage entry can't break the scheduler. */
export function normalizeTrainer(raw: Partial<TrainerSettings> | undefined): TrainerSettings {
    const pick = (v: unknown, options: number[], fallback: number) =>
        typeof v === 'number' && options.includes(v) ? v : fallback;
    return {
        ...DEFAULT_TRAINER,
        rampStep: pick(raw?.rampStep, RAMP_STEP_OPTIONS, DEFAULT_TRAINER.rampStep),
        rampEvery: pick(raw?.rampEvery, RAMP_EVERY_OPTIONS, DEFAULT_TRAINER.rampEvery),
        slowPct: pick(raw?.slowPct, SLOW_PCT_OPTIONS, DEFAULT_TRAINER.slowPct),
        intervalBars: pick(raw?.intervalBars, INTERVAL_BARS_OPTIONS, DEFAULT_TRAINER.intervalBars),
        cueSound: typeof raw?.cueSound === 'boolean' ? raw.cueSound : DEFAULT_TRAINER.cueSound,
    };
}
