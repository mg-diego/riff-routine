import { describe, expect, it } from 'vitest';
import { isShortScore, scoreSeconds } from '@/lib/scoreLoop';

const bars = (n: number, ticks = 3840) => Array(n).fill(ticks);

describe('scoreLoop', () => {
    it('measures a score at its tempo', () => {
        expect(scoreSeconds(bars(4), 90)).toBeCloseTo(10.67, 1);
        expect(scoreSeconds(bars(4, 2880), 60)).toBe(12); // 3/4
    });

    it('loops up to a minute, not a whole song', () => {
        expect(isShortScore(bars(15), 60)).toBe(true);
        expect(isShortScore(bars(16), 60)).toBe(false);
    });

    it('leaves an empty score or one without a tempo alone', () => {
        expect(isShortScore([], 90)).toBe(false);
        expect(isShortScore(bars(4), 0)).toBe(false);
    });
});
