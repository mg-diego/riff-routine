import { describe, expect, it } from 'vitest';
import { averageRise, bpmRises, goalsReached, type RiseLog } from '@/lib/bpmRise';
import { formatMinutes } from '@/lib/utils';

let n = 0;
const log = (exercise_id: string, day: string, bpm_used: number | null, minutes = 5): RiseLog =>
    ({ id: String(n++), exercise_id, created_at: `2026-01-${day}T10:00:00Z`, bpm_used, duration_seconds: minutes * 60, session_id: null });

describe('bpmRises', () => {
    it('goes from the first tempo to the best since, most practised first', () => {
        const rises = bpmRises([log('a', '09', 90), log('a', '02', 60), log('a', '12', 84), log('b', '01', 100, 30), log('b', '03', 100, 30)]);
        expect(rises.map(r => [r.exerciseId, r.from, r.to])).toEqual([['b', 100, 100], ['a', 60, 90]]);
        expect(averageRise(rises)).toEqual({ bpm: 15, since: new Date(2026, 0, 1).getTime() });
    });

    it('needs a tempo on two days', () => {
        expect(bpmRises([log('a', '02', 60), log('a', '02', 70), log('b', '02', null), log('b', '03', 80)])).toEqual([]);
        expect(averageRise([])).toBeNull();
    });

    it('keeps the four most practised', () => {
        const logs = ['a', 'b', 'c', 'd', 'e'].flatMap((id, i) => [log(id, '01', 60, i + 1), log(id, '02', 70, i + 1)]);
        expect(bpmRises(logs).map(r => r.exerciseId)).toEqual(['e', 'd', 'c', 'b']);
    });
});

describe('goalsReached', () => {
    it('counts the exercises whose best tempo is at the goal', () => {
        const goals = [{ id: 'a', bpm_goal: 90 }, { id: 'b', bpm_goal: 120 }, { id: 'c', bpm_goal: null }, { id: 'd', bpm_goal: 60 }];
        expect(goalsReached(goals, [log('a', '01', 95), log('a', '02', 70), log('b', '01', 119), log('c', '01', 200)])).toBe(1);
    });
});

describe('formatMinutes', () => {
    it('stays in hours and minutes, the same in both languages', () => {
        expect([0, 45, 60, 1064, 6000].map(formatMinutes)).toEqual(['0 min', '45 min', '1 h', '17 h 44 min', '100 h']);
    });
});
