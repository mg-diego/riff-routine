import { describe, expect, it } from 'vitest';
import {
    DEFAULT_PLAN_SETTINGS, PLAN_MINUTES, alternativeFor, areaDeficits, buildPlan, normalizePlanSettings,
    planMinutes, scoreAll, scoreCandidate, type PlanCandidate,
} from '@/lib/autoPlan';
import { AREAS, type Area } from '@/lib/taxonomy';
import type { Exercise } from '@/lib/types';
import { daysSince, sortByNeglect, type RotationEntry } from '@/lib/rotation';

const NOW = new Date('2026-01-20T12:00:00Z');
const candidate = (id: string, area: Area = 'technique', over: Partial<PlanCandidate> = {}): PlanCandidate => ({
    exercise: { id, title: id, user_id: 'u' } as Exercise, area, format: 'exercise', isTool: false,
    lastPracticedAt: null, lastBpm: null, minutes30d: 0, inRotation: false, goal: null, accuracy: null, stubbornBars: 0, ...over,
});
const library = [
    candidate('warm', 'technique', { format: 'warmup' }),
    ...AREAS.flatMap(area => [1, 2, 3].map(n => candidate(`${area}-${n}`, area))),
];
const scored = (list = library, settings = DEFAULT_PLAN_SETTINGS) => scoreAll(list, settings, NOW, () => 0);

describe('buildPlan', () => {
    it.each(PLAN_MINUTES)('fills exactly %i minutes without repeating an exercise', minutes => {
        const plan = buildPlan(scored(), { ...DEFAULT_PLAN_SETTINGS, minutes });
        expect(planMinutes(plan)).toBe(minutes);
        expect(new Set(plan.map(p => p.exerciseId)).size).toBe(plan.length);
    });

    it('starts with the warm-up, unless it is turned off', () => {
        expect(buildPlan(scored(), DEFAULT_PLAN_SETTINGS)[0]).toMatchObject({ exerciseId: 'warm', minutes: 5, reasons: [{ kind: 'warmup' }, expect.anything(), expect.anything()] });
        const without = buildPlan(scored(), { ...DEFAULT_PLAN_SETTINGS, warmup: false });
        expect(without[0].reasons[0].kind).not.toBe('warmup');
    });

    it('mixes areas instead of staying in one', () => {
        const ids = buildPlan(scored(), DEFAULT_PLAN_SETTINGS).slice(1).map(p => p.exerciseId.split('-')[0]);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('spreads the time over a library that is too small', () => {
        const plan = buildPlan(scored([candidate('a'), candidate('b', 'rhythm')]), { ...DEFAULT_PLAN_SETTINGS, minutes: 60 });
        expect(plan).toHaveLength(2);
        expect(planMinutes(plan)).toBe(60);
    });

    it('is empty without exercises', () => {
        expect(buildPlan([], DEFAULT_PLAN_SETTINGS)).toEqual([]);
    });
});

describe('scoring', () => {
    it('puts a tempo goal first and aims at its milestone', () => {
        const settings = { ...DEFAULT_PLAN_SETTINGS, warmup: false };
        const list = scored([candidate('plain', 'rhythm'), candidate('goal', 'technique', { goal: { currentBpm: 90, targetBpm: 120 }, lastBpm: 70 })], settings);
        expect(list[0].candidate.exercise.id).toBe('goal');
        expect(list[0].reasons[0]).toEqual({ kind: 'tempoGoal', bpm: 90, target: 120 });
        expect(buildPlan(list, settings).find(p => p.exerciseId === 'goal')?.targetBpm).toBe(90);
    });

    it('lowers what was already played today', () => {
        const today = scoreCandidate(candidate('a', 'technique', { lastPracticedAt: '2026-01-20T08:00:00Z' }), 0, NOW);
        const yesterday = scoreCandidate(candidate('a', 'technique', { lastPracticedAt: '2026-01-19T08:00:00Z' }), 0, NOW);
        expect(today.score).toBe(yesterday.score - 20);
    });

    it('measures how far each area is below its share', () => {
        const areas: Area[] = ['technique', 'rhythm'];
        const deficits = areaDeficits([candidate('a', 'technique', { minutes30d: 60 }), candidate('b', 'rhythm')], areas);
        expect(deficits).toMatchObject({ technique: 0, rhythm: 1, ear: 0 });
    });

    it('leaves out the areas and tools the settings exclude', () => {
        const list = scored([candidate('a'), candidate('b', 'ear'), candidate('c', 'technique', { isTool: true })],
            { ...DEFAULT_PLAN_SETTINGS, areas: ['technique'], includeTools: false });
        expect(list.map(s => s.candidate.exercise.id)).toEqual(['a']);
    });

    it('offers another exercise of the same area, never one already seen', () => {
        const all = scored();
        const plan = buildPlan(all, DEFAULT_PLAN_SETTINGS);
        const item = plan.find(p => p.exerciseId.startsWith('ear'))!;
        const other = alternativeFor(item, plan, all, new Set())!;
        expect(other.candidate.area).toBe('ear');
        expect(plan.map(p => p.exerciseId)).not.toContain(other.candidate.exercise.id);
        expect(alternativeFor(item, plan, all, new Set(all.map(s => s.candidate.exercise.id)))).toBeNull();
    });
});

describe('normalizePlanSettings', () => {
    it('repairs whatever was stored', () => {
        expect(normalizePlanSettings(null)).toEqual(DEFAULT_PLAN_SETTINGS);
        expect(normalizePlanSettings({ minutes: 7, areas: [], includeTools: 'no' })).toEqual(DEFAULT_PLAN_SETTINGS);
        expect(normalizePlanSettings({ minutes: 45, areas: ['ear', 'x'], warmup: false })).toEqual({ minutes: 45, areas: ['ear'], includeTools: true, warmup: false });
    });
});

describe('rotation', () => {
    it('puts first what was never practised, then the oldest', () => {
        const entry = (id: string, last_practiced_at: string | null, added_at = '2026-01-01') =>
            ({ id, exercise_id: id, added_at, exercise: null, last_practiced_at, last_bpm: null }) satisfies RotationEntry;
        const order = sortByNeglect([entry('new', '2026-01-19'), entry('old', '2026-01-02'), entry('never2', null, '2026-01-05'), entry('never1', null)]);
        expect(order.map(e => e.id)).toEqual(['never1', 'never2', 'old', 'new']);
    });

    it('counts calendar days, also over a clock change', () => {
        expect(daysSince('2026-01-19T22:50:00Z', new Date('2026-01-19T23:10:00Z'))).toBe(1);
        // Clocks go forward in Madrid on 2026-03-29.
        expect(daysSince('2026-03-28T12:00:00Z', new Date('2026-03-30T12:00:00Z'))).toBe(2);
    });
});
