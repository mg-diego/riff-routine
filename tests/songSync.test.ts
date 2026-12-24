import { describe, expect, it } from 'vitest';
import { audioToTab, beatGrid, buildTimeline, cleanPoints, msAtTick, startOf, tabToAudio, tickAtMs, withStart } from '@/lib/songSync';

const BAR = 4 * 960;
// Bar 1 at 120 BPM (2 s); bar 2 drops to 60 BPM halfway (1 s + 2 s).
const timeline = buildTimeline([
    { start: 0, end: BAR, tempo: 120, tempoChanges: [] },
    { start: BAR, end: 2 * BAR, tempo: 120, tempoChanges: [{ tick: BAR + BAR / 2, tempo: 60 }] },
], 120)!;

describe('tab timeline', () => {
    it('follows the tempo changes', () => {
        expect(timeline.endMs).toBeCloseTo(5000);
        expect(msAtTick(timeline, BAR)).toBeCloseTo(2000);
        expect(msAtTick(timeline, BAR + BAR * 0.75)).toBeCloseTo(4000);
    });

    it('goes back and forth between ticks and time', () => {
        for (const tick of [100, BAR - 1, BAR, BAR + BAR / 2, 2 * BAR - 10]) {
            expect(tickAtMs(timeline, msAtTick(timeline, tick)).tick).toBe(tick);
        }
        expect(tickAtMs(timeline, 2500).bar).toBe(1);
    });

    it('stays inside the tab', () => {
        expect(msAtTick(timeline, -5)).toBe(0);
        expect(msAtTick(timeline, 99 * BAR)).toBe(timeline.endMs);
        expect(tickAtMs(timeline, 99_000).tick).toBeLessThan(2 * BAR);
        expect(buildTimeline([], 120)).toBeNull();
    });

    it('accents the first beat of each bar', () => {
        const beats = beatGrid(timeline, [{ start: 0, end: BAR, numerator: 4, denominator: 4 }, { start: BAR, end: 2 * BAR, numerator: 4, denominator: 4 }]);
        expect(beats.map(b => Math.round(b.ms))).toEqual([0, 500, 1000, 1500, 2000, 2500, 3000, 4000]);
        expect(beats.map(b => b.accent)).toEqual([true, false, false, false, true, false, false, false]);
    });
});

describe('recording sync', () => {
    const anchors = [{ ms: 0, time: 5 }, { ms: 10_000, time: 25 }];

    it('interpolates between points and runs at the tab pace outside them', () => {
        expect(audioToTab(anchors, 15)).toBeCloseTo(5000);
        expect(audioToTab(anchors, 4)).toBeCloseTo(-1000);
        expect(audioToTab(anchors, 26)).toBeCloseTo(11_000);
        expect(tabToAudio(anchors, 5000)).toBeCloseTo(15);
        expect(tabToAudio(anchors, -9000)).toBe(0);
    });

    it('discards broken points and sorts the rest', () => {
        expect(cleanPoints([{ bar: 3, time: 9 }, { bar: 1, time: 2 }, { bar: 0, time: 1 }, { bar: 2, time: NaN }, null, { bar: 1.5, time: 1 }]))
            .toEqual([{ bar: 1, time: 2 }, { bar: 3, time: 9 }]);
        expect(cleanPoints('x')).toEqual([]);
    });

    it('keeps a start within its limits', () => {
        expect(withStart(-99)).toEqual([{ bar: 1, time: -10 }]);
        expect(startOf(withStart(1.234))).toBe(1.23);
        expect(startOf([])).toBe(0);
    });
});
