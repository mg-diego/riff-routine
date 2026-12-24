import { describe, expect, it } from 'vitest';
import { bestSync, computeCalibration, evaluateRhythm, gridNotes, patternNotes, rhythmVerdict, STRICTNESS, toleranceFor, type ExpectedNote } from '@/lib/rhythm';

const STD = STRICTNESS.standard;
const every = (n: number, gap: number, over: Partial<ExpectedNote> = {}): ExpectedNote[] =>
    Array.from({ length: n }, (_, i) => ({ time: 1 + i * gap, required: true, key: i, ...over }));
const times = (notes: ExpectedNote[], offsetS = 0) => notes.map(n => n.time + offsetS);

describe('evaluateRhythm', () => {
    const notes = every(10, 0.5);

    it('gives 100 % to a pass played on time, latency removed', () => {
        const r = evaluateRhythm(times(notes, 0.08), notes, 0.08, STD);
        expect(r).toMatchObject({ pct: 100, hit: 10, missed: 0, extra: 0, meanOffsetMs: 0 });
    });

    it('tells late from early', () => {
        expect(evaluateRhythm(times(notes, 0.1), notes, 0, STD)).toMatchObject({ late: 10, early: 0, pct: 0, meanOffsetMs: 100 });
        expect(evaluateRhythm(times(notes, -0.1), notes, 0, STD)).toMatchObject({ early: 10, late: 0, meanOffsetMs: -100 });
    });

    it('counts a skipped note in the middle, but not a late start or an early stop', () => {
        const played = times(notes);
        expect(evaluateRhythm(played.filter((_, i) => i !== 4), notes, 0, STD)).toMatchObject({ missed: 1, hit: 9, pct: 90 });
        expect(evaluateRhythm(played.slice(2, 8), notes, 0, STD)).toMatchObject({ missed: 0, expected: 6, pct: 100 });
    });

    it('does not miss optional notes', () => {
        const legato = notes.map((n, i) => ({ ...n, required: i % 2 === 0 }));
        expect(evaluateRhythm(times(legato.filter(n => n.required)), legato, 0, STD)).toMatchObject({ missed: 0, pct: 100 });
    });

    it('separates an extra note from one heard twice', () => {
        expect(evaluateRhythm([...times(notes), 1.25], notes, 0, STD)).toMatchObject({ extra: 1, doubles: 0, total: 11 });
        expect(evaluateRhythm([...times(notes), 1.04], notes, 0, STD)).toMatchObject({ extra: 0, doubles: 1, pct: 100 });
    });

    it('marks a wrong pitch and folds octaves', () => {
        const a = every(10, 0.5, { pitches: [57] });
        const heard = a.map((_, i) => (i === 3 ? 60 : i === 5 ? 69 : 57));
        const r = evaluateRhythm(times(a), a, 0, STD, { pitches: heard });
        expect(r).toMatchObject({ wrong: 1, hit: 9, pitchChecked: 10, transpose: 0 });
        expect(r.notes[3]).toMatchObject({ status: 'wrong', pitch: { expected: [57], heard: 60, ok: false } });
    });

    it('makes up for a guitar tuned a semitone down', () => {
        const a = every(10, 0.5, { pitches: [57] });
        expect(evaluateRhythm(times(a), a, 0, STD, { pitches: a.map(() => 56) })).toMatchObject({ transpose: -1, wrong: 0, pct: 100 });
    });

    it('has nothing to say about silence', () => {
        expect(evaluateRhythm([], notes, 0, STD)).toMatchObject({ notes: [], pct: 0, total: 0 });
    });
});

describe('tolerance and verdict', () => {
    it('is stricter level by level and tighter on fast runs', () => {
        const at = (gap: number) => [STRICTNESS.relaxed, STRICTNESS.standard, STRICTNESS.strict].map(s => toleranceFor(s, gap));
        expect(at(0.5)).toEqual([65, 60, 45]);
        const [relaxed, standard, strict] = at(0.125);
        expect(relaxed).toBeGreaterThan(standard);
        expect(standard).toBeGreaterThan(strict);
        expect(toleranceFor(STD, 0.05)).toBeCloseTo(20);
    });

    it('needs enough notes, and the share of its level', () => {
        const run = (n: number, skip = -1) => {
            const notes = every(n, 0.5);
            return evaluateRhythm(times(notes).filter((_, i) => i !== skip), notes, 0, STD);
        };
        expect(rhythmVerdict(run(7), 'standard')).toBeNull();
        expect(rhythmVerdict(run(10), 'strict')).toBe(true);
        expect(rhythmVerdict(run(10, 4), 'standard')).toBe(true);
        expect(rhythmVerdict(run(10, 4), 'strict')).toBe(false);
    });
});

describe('expected notes from the metronome', () => {
    const clicks = [0, 1, 2].map(i => ({ time: i * 0.5, countIn: i === 0, onBeat: true, beatDur: 0.5 }));

    it('leaves the count-in out', () => {
        expect(gridNotes(clicks, 10).map(n => [n.time, n.required])).toEqual([[0.5, false], [1, false]]);
        expect(patternNotes(clicks, 10, 2).map(n => [n.time, n.required])).toEqual([[0.5, true], [0.75, true], [1, true], [1.25, true]]);
    });

    it('stops where the run stopped', () => {
        expect(patternNotes(clicks, 0.8, 2)).toHaveLength(2);
    });
});

describe('latency', () => {
    const clicks = Array.from({ length: 12 }, (_, i) => 1 + i * (60 / 90));
    const wobble = [0, 8, -8, 5, -5, 10, -10, 3, -3, 6, -6, 0].map(ms => ms / 1000);

    it('measures it from a human take', () => {
        const out = computeCalibration(clicks.map((c, i) => c + 0.12 + wobble[i]), clicks, 60 / 90);
        expect(out).toMatchObject({ ok: true, latencyMs: 120, hits: 12 });
    });

    it('explains why a take is no good', () => {
        expect(computeCalibration(clicks.slice(0, 3).map(c => c + 0.12), clicks, 60 / 90)).toMatchObject({ ok: false, reason: 'tooFew' });
        expect(computeCalibration(clicks.map(c => c + 0.12), clicks, 60 / 90)).toMatchObject({ ok: false, reason: 'hearsClick' });
    });

    it('finds the shift that puts a score pass on time', () => {
        const notes = every(10, 0.5);
        expect(bestSync(times(notes, 0.05), notes, 0, STD)).toMatchObject({ syncMs: 50, result: { pct: 100 } });
    });
});
