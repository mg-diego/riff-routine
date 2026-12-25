import { describe, expect, it } from 'vitest';
import { hzToMidi, isTunerMode, midiToHz, readingFor, targetFor, TunerSmoother } from '@/lib/tuner';

describe('tuner', () => {
    it('converts between Hz and notes, with any reference', () => {
        expect(hzToMidi(440)).toBeCloseTo(69);
        expect(hzToMidi(82.41)).toBeCloseTo(40, 2);
        expect(hzToMidi(432, 432)).toBeCloseTo(69);
        expect(midiToHz(57)).toBeCloseTo(220);
    });

    it('aims at the nearest string, the locked one or the nearest semitone', () => {
        expect(targetFor(44.6, 'standard')).toEqual({ midi: 45, string: 1 });
        expect(targetFor(39, 'dropD')).toEqual({ midi: 38, string: 0 });
        expect(targetFor(44.6, 'standard', 5)).toEqual({ midi: 64, string: 5 });
        expect(targetFor(46.4, 'chromatic')).toEqual({ midi: 46, string: null });
    });

    it('is in tune within three cents', () => {
        expect(readingFor(45.02, 440, 'standard', null).inTune).toBe(true);
        expect(readingFor(45.04, 440, 'standard', null).inTune).toBe(false);
        expect(readingFor(44.9, 440, 'standard', null).cents).toBeCloseTo(-10);
    });

    it('smooths a stray reading and starts over on a new note', () => {
        const s = new TunerSmoother();
        expect([s.push(45), s.push(45.3)]).toEqual([null, null]);
        expect(s.push(45.01)).toBe(45.01);
        expect(s.push(50)).toBeNull();
    });

    it('recognises only its own modes', () => {
        expect(isTunerMode('dropD')).toBe(true);
        expect(isTunerMode('banjo')).toBe(false);
    });
});
