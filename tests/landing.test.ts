import { describe, expect, it } from 'vitest';
import { HERO_NOTES, HERO_PASSES, heroPct } from '@/app/[locale]/(marketing)/landingData';

describe('the hero tab', () => {
    it('counts only the notes played so far', () => {
        expect(heroPct(0, 0)).toBe(0);
        expect(heroPct(0, 5)).toBe(100);
        expect(heroPct(0, 6)).toBe(83);
    });
    it('ends better on the second pass', () => {
        const ends = Array.from({ length: HERO_PASSES }, (_, pass) => heroPct(pass, HERO_NOTES.length));
        expect(ends).toEqual([79, 92]);
    });
});
