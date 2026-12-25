import { describe, expect, it } from 'vitest';
import { classificationColumns, getClassification, parseClassification, type TaxonomyOption } from '@/lib/taxonomy';
import { aggregatePractice, untouchedAreas } from '@/lib/practiceStats';

const options: TaxonomyOption[] = [
    { kind: 'technique', value: 'alternate_picking', label: 'Púa alterna' },
    { kind: 'format', value: 'song', label: 'Canción' },
    { kind: 'area', value: 'ear', label: 'Oído' },
];

describe('getClassification', () => {
    it('prefers the new columns and drops values it does not know', () => {
        expect(getClassification({ area: 'rhythm', techniques: ['legato', 'nope'], format: 'nope', technique: 'Song' }))
            .toEqual({ area: 'rhythm', techniques: ['legato'], format: 'exercise' });
    });

    it('falls back to the old technique text', () => {
        expect(getClassification({ technique: 'Song, Legato' })).toEqual({ area: 'repertoire', techniques: ['legato'], format: 'song' });
        expect(getClassification({ technique: 'Rhythm' }).area).toBe('rhythm');
        expect(getClassification({ title: 'sys_ear_training_title' }).area).toBe('ear');
        expect(getClassification({})).toEqual({ area: 'technique', techniques: [], format: 'exercise' });
    });

    it('writes an old text that reads back the same', () => {
        const c = { area: 'repertoire' as const, techniques: ['legato' as const, 'tapping' as const], format: 'song' as const };
        expect(getClassification({ technique: classificationColumns(c).technique })).toEqual(c);
    });
});

describe('parseClassification (list import)', () => {
    it('ignores case, accents and separators', () => {
        const read = parseClassification('PUA ALTERNA, cancion', options);
        expect(read.classification).toEqual({ area: 'repertoire', techniques: ['alternate_picking'], format: 'song' });
        expect(read).toMatchObject({ classified: true, unknown: [] });
    });

    it('lets a written area win over the one of the format', () => {
        expect(parseClassification('Canción, Oído', options).classification.area).toBe('ear');
    });

    it('returns what it cannot read', () => {
        expect(parseClassification('Legato, Zumba', options)).toMatchObject({ classified: true, unknown: ['Zumba'] });
        expect(parseClassification('Zumba', options).classified).toBe(false);
        expect(parseClassification('', options)).toMatchObject({ classified: false, unknown: [] });
    });
});

describe('aggregatePractice', () => {
    it('splits the time between the techniques and skips deleted exercises', () => {
        const stats = aggregatePractice([
            { duration_seconds: 600, exercise: { area: 'technique', techniques: ['legato', 'tapping'] } },
            { duration_seconds: 300, exercise: { area: 'ear', techniques: [] } },
            { duration_seconds: 900, exercise: null },
            { duration_seconds: null, exercise: { area: 'rhythm' } },
        ]);
        expect(stats.totalMinutes).toBe(15);
        expect(stats.byArea).toMatchObject({ technique: 10, ear: 5, rhythm: 0 });
        expect(Object.fromEntries(stats.byTechnique)).toEqual({ legato: 5, tapping: 5 });
        expect(stats.withoutTechnique).toBe(5);
        expect(untouchedAreas(stats)).toEqual(['rhythm', 'theory', 'creativity', 'repertoire']);
    });
});
