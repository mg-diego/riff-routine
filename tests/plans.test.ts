import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import es from '@/messages/es.json';
import { formatPrice, PLAN_PRICES } from '@/lib/plans';

describe('formatPrice', () => {
    const plain = (text: string) => text.replace(/\s/g, ' ');
    it('writes the price the way each language does', () => {
        expect(plain(formatPrice(PLAN_PRICES.monthly, 'es'))).toBe('4,99 €');
        expect(formatPrice(PLAN_PRICES.monthly, 'en')).toBe('€4.99');
    });
    it('leaves whole amounts without decimals', () => {
        expect(plain(formatPrice(119, 'es'))).toBe('119 €');
        expect(formatPrice(0, 'en')).toBe('€0');
    });
});

describe('the plans in the texts', () => {
    // The figures come from the code that enforces them; typed in a text they go stale unnoticed.
    it('never types a limit or a price', () => {
        for (const { LandingPage: l, Pro: p } of [es, en]) {
            const texts = [...JSON.stringify(l.pricing), l.stats.c1, l.faq.a3, p.features.routinesFree, p.features.exercisesFree, p.features.statsBasic];
            expect(texts.filter(text => /\d/.test(text))).toEqual([]);
        }
    });
});
