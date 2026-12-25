import { describe, expect, it } from 'vitest';
import { supportsHeaderMetronome, supportsTuner } from '@/lib/practiceModes';
import { resolveCollapsed } from '@/lib/sidebar';

describe('practice room tools', () => {
    it('leaves ear training without metronome or tuner: Space is its Listen', () => {
        expect(supportsHeaderMetronome('earTraining')).toBe(false);
        expect(supportsTuner('earTraining')).toBe(false);
        expect(supportsHeaderMetronome('scales')).toBe(true);
        expect(supportsTuner('harmonization')).toBe(true);
        expect(supportsHeaderMetronome(null)).toBe(true);
    });
});

describe('app menu folded in the practice room', () => {
    it('starts folded on a narrow screen until it is unfolded there', () => {
        expect(resolveCollapsed({ saved: false, narrowRoom: true, choice: null })).toBe(true);
        expect(resolveCollapsed({ saved: false, narrowRoom: true, choice: false })).toBe(false);
    });

    it('keeps the saved choice everywhere else', () => {
        expect(resolveCollapsed({ saved: false, narrowRoom: false, choice: true })).toBe(false);
        expect(resolveCollapsed({ saved: true, narrowRoom: false, choice: null })).toBe(true);
    });
});
