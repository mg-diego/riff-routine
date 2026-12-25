import { describe, expect, it } from 'vitest';
import { passDays, recentAccuracy, stubbornBars, tempoLadder, type PassRow } from '@/lib/passHistory';
import { metronomeScope, scoreScope } from '@/lib/passScope';

const pass = (created_at: string, pct: number, over: Partial<PassRow> = {}): PassRow => ({
    id: created_at, exercise_id: 'e', created_at, source: 'score', per_beat: null, bpm: 100, speed_pct: 100, trainer_on: false,
    strictness: 'standard', pct, clean: pct >= 90, total: 10, hit: 0, early: 0, late: 0, missed: 0, wrong: 0, extra: 0,
    mean_offset_ms: 0, spread_ms: 0, bars: null, ...over,
});

describe('pass history', () => {
    it('groups by local day and reads the form from the last three passes', () => {
        const days = passDays([
            pass('2026-01-09T23:30:00Z', 40), // already the 10th in Madrid
            pass('2026-01-10T10:00:00Z', 70), pass('2026-01-10T10:05:00Z', 80), pass('2026-01-10T10:10:00Z', 90),
        ]);
        expect(days).toHaveLength(1);
        expect(days[0]).toMatchObject({ day: '2026-01-10', passes: 4, best: 90, form: 80, clean: 1 });
    });

    it('leaves passes of a single section out of the accuracy', () => {
        expect(recentAccuracy([pass('2026-01-10T10:00:00Z', 60), pass('2026-01-10T11:00:00Z', 100, { bar_from: 2, bar_to: 4 })])).toBe(60);
        expect(recentAccuracy([])).toBeNull();
    });

    it('uses the tempo that actually sounded, and skips the tempo trainer', () => {
        const steps = tempoLadder([pass('1', 80, { speed_pct: 50 }), pass('2', 90), pass('3', 70), pass('4', 99, { trainer_on: true })]);
        expect(steps.map(s => [s.bpm, s.passes, s.best])).toEqual([[50, 1, 80], [100, 2, 90]]);
    });

    it('finds the bars that keep failing, not the ones that failed once', () => {
        const bars = (...pcts: number[]) => ({ bars: pcts.map((p, b) => ({ b, p, n: 4 })) });
        const list = stubbornBars([pass('1', 70, bars(100, 40, 50)), pass('2', 70, bars(100, 50, 90)), pass('3', 70, bars(100, 90, 90))]);
        expect(list).toEqual([{ bar: 1, avgPct: 60, weakIn: 2, playedIn: 3 }]);
    });
});

describe('pass scope', () => {
    const attacks = Array.from({ length: 20 }, (_, i) => ({ tick: i * 960, required: true, bar: Math.floor(i / 4) }));
    const keys = (n: number) => Array.from({ length: n }, (_, i) => i);

    it('is complete from 90 % of the part', () => {
        expect(scoreScope(attacks, keys(18), null)).toMatchObject({ coverage: 0.9, complete: true });
        expect(scoreScope(attacks, keys(17), null).complete).toBe(false);
        expect(scoreScope([], [], null)).toEqual({ coverage: 0, complete: false });
    });

    it('measures a selected section against itself', () => {
        const scope = scoreScope(attacks, [4, 5, 6, 7], { startTick: 4 * 960, endTick: 8 * 960 });
        expect(scope).toMatchObject({ complete: true, bars: { from: 1, to: 1, played: 1, total: 1, section: true } });
    });

    it('asks a metronome run for eight bars', () => {
        const beats = (n: number) => Array.from({ length: n }, (_, i) => i * 0.5);
        expect(metronomeScope(beats(31), null, false).complete).toBe(false);
        expect(metronomeScope(beats(32), null, false).complete).toBe(true);
        expect(metronomeScope(beats(40), [], true)).toMatchObject({ complete: false, beats: { played: 0 } });
    });
});
