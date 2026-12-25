import { describe, expect, it } from 'vitest';
import { buildTodayPlan, focusAreas, isFirstWeek, lastWeekSoFarSeconds, nextDiscovery, weekDaySeconds, weekStart } from '@/lib/firstWeek';
import type { PlanCandidate } from '@/lib/autoPlan';
import { firstTempoGoal, guideSteps } from '@/lib/firstSession';
import { LEVEL_OPTIONS, withinLevel } from '@/lib/playerLevel';
import type { Exercise } from '@/lib/types';
import { formatClock, formatKpiTime, getYoutubeId } from '@/lib/utils';
import { FREE_TIER_LIMITS, getMaxStudents, isFreeTier } from '@/lib/subscription';
import { SUBSCRIPTION_TIERS } from '@/lib/constants';
import { matchesSpecialMode, resolveSpecialMode, toolOf } from '@/lib/practiceModes';

// Sunday 2026-01-18, 12:00 in Madrid.
const SUNDAY = new Date('2026-01-18T11:00:00Z');
const session = (started_at: string, total_duration_seconds: number | null) => ({ started_at, total_duration_seconds });

describe('week', () => {
    it('starts on Monday, also seen from a Sunday', () => {
        expect(weekStart(SUNDAY)).toEqual(new Date(2026, 0, 12));
        expect(weekStart(new Date(2026, 0, 12, 0, 0))).toEqual(new Date(2026, 0, 12));
    });

    it('adds the seconds to their day and ignores other weeks', () => {
        expect(weekDaySeconds([
            session('2026-01-11T23:30:00Z', 60), // Monday 00:30 in Madrid
            session('2026-01-12T10:00:00Z', 40), session('2026-01-18T09:00:00Z', 90),
            session('2026-01-11T10:00:00Z', 500), session('2026-01-14T10:00:00Z', null),
        ], SUNDAY)).toEqual([100, 0, 0, 0, 0, 0, 90]);
    });

    it('keeps the days right in the week the clocks change', () => {
        expect(weekDaySeconds([session('2026-03-29T10:00:00Z', 60)], new Date('2026-03-29T12:00:00Z'))).toEqual([0, 0, 0, 0, 0, 0, 60]);
    });

    it('compares with last week only up to the same moment', () => {
        expect(lastWeekSoFarSeconds([
            session('2026-01-05T10:00:00Z', 100), session('2026-01-11T10:00:00Z', 10), session('2026-01-11T12:00:00Z', 1000),
        ], SUNDAY)).toBe(110);
    });

    it('lasts seven days from the sign-up', () => {
        expect(isFirstWeek('2026-01-12T00:00:00Z', SUNDAY)).toBe(true);
        expect(isFirstWeek('2026-01-11T10:00:00Z', SUNDAY)).toBe(false);
        expect(isFirstWeek(null, SUNDAY)).toBe(false);
    });
});

describe('first session answers', () => {
    it('turns them into areas in taxonomy order', () => {
        expect(focusAreas(['songs', 'theory'])).toEqual(['theory', 'ear', 'creativity', 'repertoire']);
        expect(focusAreas(null)).toEqual([]);
    });

    it('shows one new thing at a time', () => {
        expect(nextDiscovery(0, {}, new Set())).toBeNull();
        expect(nextDiscovery(3, {}, new Set())).toBe('focusTool');
        expect(nextDiscovery(3, { ownScore: true }, new Set(['focusTool']))).toBe('ownRoutine');
    });
});

describe('level', () => {
    const at = (difficulty: number, over: Partial<PlanCandidate> = {}, ex: Partial<Exercise> = {}) => ({
        exercise: { id: `d${difficulty}-${JSON.stringify([over, ex])}`, title: '', user_id: null, difficulty, slug: null, ...ex } as Exercise,
        area: 'rhythm', format: 'exercise', isTool: false, lastPracticedAt: null, lastBpm: null, minutes30d: 0,
        inRotation: false, goal: null, accuracy: null, stubbornBars: 0, ...over,
    }) as PlanCandidate;
    const catalog = [1, 2, 3, 4, 5].map(d => at(d));
    const levels = (list: PlanCandidate[]) => list.map(c => c.exercise.difficulty);

    it('limits how hard the proposed exercises are', () => {
        expect(LEVEL_OPTIONS.map(l => levels(withinLevel(catalog, l)))).toEqual([[1, 2], [1, 2, 3], [1, 2, 3, 4, 5]]);
        expect(withinLevel(catalog, null)).toEqual(catalog);
    });

    it('keeps what is theirs or they already work on, and the tools', () => {
        const kept = [
            at(5, {}, { user_id: 'u' }), at(5, { lastPracticedAt: '2026-01-01' }), at(5, { goal: { currentBpm: 60, targetBpm: 90 } }),
            at(5, { isTool: true }, { slug: 'scales' }),
        ];
        expect(withinLevel([...kept, at(3, { isTool: true }, { slug: 'earTraining--chords-3' })], 'beginner')).toEqual(kept);
    });

    it('starts a new account on levels 1 and 2, also when it skipped the question', () => {
        const byId = new Map(catalog.map(c => [c.exercise.id, c.exercise.difficulty]));
        const plan = buildTodayPlan(catalog, 20, ['rhythm']);
        expect(plan.map(p => byId.get(p.exerciseId)).sort()).toEqual([1, 2]);
    });
});

describe('guide', () => {
    it('announces the steps it has', () => {
        expect(guideSteps(true)).toEqual(['listen', 'sound', 'play']);
        expect(guideSteps(false)).toEqual(['listen', 'play']);
    });

    it("sets the first goal on the score's tempo, or further when already there", () => {
        expect(firstTempoGoal(68, 90)).toEqual({ start: 68, target: 90 });
        expect(firstTempoGoal(90, 90)).toEqual({ start: 90, target: 110 });
        expect(firstTempoGoal(68, null)).toEqual({ start: 68, target: 88 });
    });
});

describe('formats', () => {
    it('writes times', () => {
        expect([125, 60, 5].map(formatClock)).toEqual(['2:05', '1:00', '0:05']);
        expect([0, 20, 51, 145, 600, 3599, 5400].map(s => formatKpiTime(s, 'min'))).toEqual(['0 min', '1 min', '1 min', '2 min', '10 min', '1h 0m', '1h 30m']);
    });

    it.each([
        ['https://www.youtube.com/watch?v=abcdefghijk', 'abcdefghijk'],
        ['https://youtu.be/abcdefghijk?t=10', 'abcdefghijk'],
        ['https://www.youtube.com/shorts/abcdefghijk', 'abcdefghijk'],
        ['https://www.youtube.com/watch?list=x&v=abcdefghijk', 'abcdefghijk'],
        ['https://example.com/video', null],
    ])('reads the video of %s', (url, id) => {
        expect(getYoutubeId(url)).toBe(id);
    });
});

describe('plans and tools', () => {
    it('treats an unknown tier as free', () => {
        expect(isFreeTier(null)).toBe(true);
        expect(isFreeTier(SUBSCRIPTION_TIERS.FREE)).toBe(true);
        expect(isFreeTier(SUBSCRIPTION_TIERS.LIFETIME)).toBe(false);
        expect(FREE_TIER_LIMITS).toEqual({ exercises: 10, routines: 3, statsDays: 30 });
        expect(getMaxStudents(SUBSCRIPTION_TIERS.LIFETIME)).toBe(Infinity);
    });

    it('opens the tool behind a preset', () => {
        expect(toolOf('earTraining--thirds')).toBe('earTraining');
        expect(resolveSpecialMode('routine', 'earTraining--thirds')).toBe('earTraining');
        expect(resolveSpecialMode('library', 'some-exercise')).toBeNull();
        expect(matchesSpecialMode('scales', 'scales')).toBe(true);
    });
});
