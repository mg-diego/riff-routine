import { describe, expect, it } from 'vitest';
import { focusAreas, isFirstWeek, lastWeekSoFarSeconds, nextDiscovery, weekDaySeconds, weekStart } from '@/lib/firstWeek';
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
