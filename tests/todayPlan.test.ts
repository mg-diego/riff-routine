import { describe, expect, it } from 'vitest';
import type { PlanCandidate } from '@/lib/autoPlan';
import { isPlanCurrent, isPlanDone, type PlanRequest, type StoredPlan } from '@/lib/todayPlan';
import type { Exercise } from '@/lib/types';

const NOW = new Date('2026-01-20T12:00:00Z');
const candidate = (id: string, lastPracticedAt: string | null = null) => ({ exercise: { id } as Exercise, lastPracticedAt }) as PlanCandidate;
const request: PlanRequest = { userId: 'u', minutes: 10, focus: ['rhythm', 'songs'], level: null };
const stored: StoredPlan = {
    ...request, createdAt: '2026-01-20T10:00:00Z',
    plan: ['a', 'b'].map(exerciseId => ({ exerciseId, minutes: 5, targetBpm: null, reasons: [] })),
};
const library = [candidate('a'), candidate('b', '2026-01-19T10:00:00Z'), candidate('c')];

describe('today plan', () => {
    it('stays the same during the day', () => {
        expect(isPlanCurrent(stored, request, library, NOW)).toBe(true);
        expect(isPlanCurrent(stored, { ...request, focus: ['songs', 'rhythm'] }, library, NOW)).toBe(true);
    });

    it('stays when only part of it is done, and ends when all of it is', () => {
        const half = [candidate('a', '2026-01-20T11:00:00Z'), candidate('b')];
        expect(isPlanCurrent(stored, request, half, NOW)).toBe(true);
        const all = [candidate('a', '2026-01-20T11:00:00Z'), candidate('b', '2026-01-20T11:05:00Z')];
        expect(isPlanDone(stored, all)).toBe(true);
        expect(isPlanCurrent(stored, request, all, NOW)).toBe(false);
    });

    it.each([
        ['another day', stored, request, library, new Date('2026-01-21T12:00:00Z')],
        ['another user', stored, { ...request, userId: 'x' }, library, NOW],
        ['another level', stored, { ...request, level: 'advanced' as const }, library, NOW],
        ['another length', stored, { ...request, minutes: 20 }, library, NOW],
        ['another focus', stored, { ...request, focus: null }, library, NOW],
        ['an exercise that is gone', stored, request, [candidate('a')], NOW],
        ['nothing stored', null, request, library, NOW],
        ['an empty plan', { ...stored, plan: [] }, request, library, NOW],
    ])('is built again with %s', (_, s, r, c, now) => {
        expect(isPlanCurrent(s, r, c, now)).toBe(false);
    });
});
