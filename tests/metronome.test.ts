import { describe, expect, it } from 'vitest';
import { DEFAULT_TRAINER, cueClickFor, isNoticeableChange, normalizeTrainer, rampBarsToTarget, trainerBpmForBar, type TrainerSettings } from '@/lib/tempoTrainer';

const trainer = (over: Partial<TrainerSettings>): TrainerSettings => ({ ...DEFAULT_TRAINER, ...over });
const bars = (n: number, base: number, t: TrainerSettings) => Array.from({ length: n }, (_, i) => trainerBpmForBar(base, t, i));

describe('tempo trainer', () => {
    it('climbs step by step and holds the target', () => {
        const ramp = trainer({ mode: 'ramp', rampTarget: 105, rampStep: 2, rampEvery: 2 });
        expect(bars(8, 100, ramp)).toEqual([100, 100, 102, 102, 104, 104, 105, 105]);
        expect(rampBarsToTarget(100, ramp)).toBe(6);
    });

    it('never slows down for a target below the tempo', () => {
        const ramp = trainer({ mode: 'ramp', rampTarget: 90 });
        expect(trainerBpmForBar(100, ramp, 20)).toBe(100);
        expect(rampBarsToTarget(100, ramp)).toBe(0);
    });

    it('alternates slow and full tempo, slow first', () => {
        expect(bars(5, 100, trainer({ mode: 'interval', slowPct: 70, intervalBars: 2 }))).toEqual([70, 70, 100, 100, 70]);
    });

    it('stays put when it is off', () => {
        expect(bars(3, 100, DEFAULT_TRAINER)).toEqual([100, 100, 100]);
    });

    it('announces only changes that can be heard', () => {
        expect(isNoticeableChange(100, 102)).toBe(false);
        expect(isNoticeableChange(100, 105)).toBe(true);
        expect(isNoticeableChange(60, 64)).toBe(true);
        expect(isNoticeableChange(100, 100)).toBe(false);
    });

    it('rises in pitch and level towards the change', () => {
        const cues = [1, 2, 3].map(beat => cueClickFor(beat, 4));
        expect(cues.map(c => c.freq)).toEqual([1108.7, 1318.5, 1661.2]);
        expect(cues[0].peak).toBeLessThan(cues[2].peak);
    });

    it('replaces stored values it does not know', () => {
        expect(normalizeTrainer({ rampStep: 999, slowPct: 60, cueSound: 'yes' as unknown as boolean })).toEqual({ ...DEFAULT_TRAINER, slowPct: 60 });
        expect(normalizeTrainer(undefined)).toEqual(DEFAULT_TRAINER);
    });
});
