import { describe, expect, it } from 'vitest';
import { localDayKey, practisedDays } from '@/lib/practiceDay';

const session = (started_at: string, total_duration_seconds: number | null, id?: string) => ({ id, started_at, total_duration_seconds });
const log = (created_at: string, duration_seconds: number | null, session_id: string | null = null) => ({ created_at, duration_seconds, session_id });

describe('localDayKey', () => {
    it('uses the local day, not the UTC one', () => {
        // 23:30 UTC on the 9th is 00:30 on the 10th in Madrid (winter, +1).
        expect(localDayKey('2026-01-09T23:30:00Z')).toBe('2026-01-10');
        expect(localDayKey('2026-01-09T22:30:00Z')).toBe('2026-01-09');
    });
});

describe('practisedDays', () => {
    it('counts a day from exactly two minutes', () => {
        expect([...practisedDays([session('2026-01-10T10:00:00Z', 119)])]).toEqual([]);
        expect([...practisedDays([session('2026-01-10T10:00:00Z', 120)])]).toEqual(['2026-01-10']);
    });

    it('adds up the short sessions of one day, but not across days', () => {
        expect([...practisedDays([session('2026-01-10T10:00:00Z', 60), session('2026-01-10T18:00:00Z', 60)])]).toEqual(['2026-01-10']);
        expect([...practisedDays([session('2026-01-10T10:00:00Z', 60), session('2026-01-11T10:00:00Z', 60)])]).toEqual([]);
    });

    it('does not count the logs of a finished session twice', () => {
        expect(practisedDays([session('2026-01-10T10:00:00Z', 70, 's1')], [log('2026-01-10T10:01:00Z', 70, 's1')]).size).toBe(0);
    });

    it('takes the time from the logs when the session was never finished', () => {
        expect([...practisedDays([session('2026-01-10T10:00:00Z', null, 's1')], [log('2026-01-10T10:05:00Z', 150, 's1')])]).toEqual(['2026-01-10']);
        expect(practisedDays([session('2026-01-10T10:00:00Z', null, 's1')], [log('2026-01-10T10:05:00Z', null, 's1')]).size).toBe(0);
    });

    it('counts the day of a manual entry without a time', () => {
        expect([...practisedDays([], [log('2026-01-10T10:00:00Z', null)])]).toEqual(['2026-01-10']);
    });

    it('always counts the very first session, only when the history is whole', () => {
        const sessions = [session('2026-01-11T10:00:00Z', 51), session('2026-01-10T10:00:00Z', 51), session('2026-01-09T10:00:00Z', 0)];
        expect([...practisedDays(sessions, [], { wholeHistory: true })]).toEqual(['2026-01-10']);
        expect(practisedDays(sessions).size).toBe(0);
        expect(practisedDays([], [], { wholeHistory: true }).size).toBe(0);
    });
});
