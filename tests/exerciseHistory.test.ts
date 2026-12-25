import { describe, expect, it } from 'vitest';
import { dailyPoints, tempoGain, type HistoryLog } from '@/lib/exerciseHistory';

const log = (day: string, bpm_used: number | null): HistoryLog => ({ id: day, created_at: `2026-01-${day}T10:00:00Z`, bpm_used, duration_seconds: 60, session_id: null });
const gain = (...logs: HistoryLog[]) => tempoGain(dailyPoints(logs, 'bpm'));

describe('tempoGain', () => {
    it('goes from the first tempo to the best since', () => {
        expect(gain(log('01', null), log('02', 60), log('05', 90), log('09', 84))).toEqual({ bpm: 30, since: new Date(2026, 0, 2).getTime() });
    });

    it('says nothing without two days or without a gain', () => {
        expect(gain(log('02', 60))).toBeNull();
        expect(gain(log('02', 60), log('03', 60))).toBeNull();
        expect(gain(log('02', 60), log('03', 50))).toBeNull();
    });
});
