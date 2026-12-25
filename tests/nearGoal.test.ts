import { describe, expect, it } from 'vitest';
import { nearGoals } from '@/lib/nearGoal';

const NOW = Date.parse('2026-01-20T12:00:00Z');
const ex = (id: string, bpm_goal: number | null) => ({ id, title: id.toUpperCase(), bpm_goal });
const log = (exercise_id: string, bpm_used: number, day = '20') => ({ exercise_id, bpm_used, created_at: `2026-01-${day}T10:00:00Z` });

describe('nearGoals', () => {
    it('puts the nearest first, by the last tempo played', () => {
        const near = nearGoals([ex('a', 100), ex('b', 120)], [log('a', 80), log('b', 114), log('a', 99, '10')], NOW);
        expect(near).toEqual([
            { exerciseId: 'b', title: 'B', bpm: 114, goal: 120, pct: 95 },
            { exerciseId: 'a', title: 'A', bpm: 80, goal: 100, pct: 80 },
        ]);
    });

    it('prefers one played lately over one left weeks ago', () => {
        expect(nearGoals([ex('a', 100), ex('b', 100)], [log('b', 88), log('a', 90, '02')], NOW).map(n => n.exerciseId)).toEqual(['b', 'a']);
    });

    it('leaves out the reached, the far, and those without a goal or a tempo', () => {
        expect(nearGoals([ex('a', 100), ex('b', 100), ex('c', null), ex('d', 100)], [log('a', 100), log('b', 50), log('c', 90)], NOW)).toEqual([]);
    });

    it('never says 100 % before the goal', () => {
        expect(nearGoals([ex('a', 300)], [log('a', 299)], NOW)[0].pct).toBe(99);
    });
});
