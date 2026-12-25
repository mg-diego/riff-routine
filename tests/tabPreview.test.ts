import { describe, expect, it } from 'vitest';
import * as at from '@coderline/alphatab';
import previews from '@/lib/catalog/previews.json';
import collections from '@/lib/catalog/collections.json';
import { exerciseArt, loadTabPreview, parseBar, previewNotes, sheetRows, type PreviewSource } from '@/lib/tabPreview';
import { previewOfStaff } from '@/lib/tabNotes.mjs';

const COVER = 'https://is1-ssl.mzstatic.com/image/thumb/a.jpg';
const staffOf = (tex: string) => {
    const importer = new at.importer.AlphaTexImporter();
    importer.initFromString(tex, new at.Settings());
    return importer.readScore().tracks[0].staves[0];
};

describe('the picture of an exercise', () => {
    it('is its album cover before its tab, and its tab before the glyph', () => {
        expect(exerciseArt(COVER, true)).toBe('cover');
        expect(exerciseArt(COVER, false)).toBe('cover');
        expect(exerciseArt('', true)).toBe('tab');
        expect(exerciseArt(null, true)).toBe('tab');
        expect(exerciseArt('https://example.com/a.jpg', false)).toBe('glyph');
    });
});

describe('previewOfStaff', () => {
    it('writes fret and string (1 = highest), chords, rests and lengths when they change', () => {
        const p = previewOfStaff(staffOf('. :8 5.6 7.6 (5.5 7.4) r :4 3.1 r'));
        expect(p).toEqual({ strings: 6, bars: ['5.6*24 7.6 5.5+7.4 r 3.1*48 r'], total: 1 });
    });

    it('starts at the first bar with notes and keeps the length of the whole score', () => {
        const p = previewOfStaff(staffOf('. :1 r | r | 5.6 | 7.6 | 8.6'), 2);
        expect(p).toMatchObject({ bars: ['5.6*192', '7.6*192'], total: 5 });
    });

    it('says the tuning only when it is not the standard one', () => {
        expect(previewOfStaff(staffOf('\\tuning E4 B3 G3 D3 A2 D2 . :1 0.6'))?.tuning).toEqual([64, 59, 55, 50, 45, 38]);
    });

    it('gives nothing without notes', () => {
        expect(previewOfStaff(staffOf('. :1 r | r'))).toBeNull();
        expect(previewOfStaff(null)).toBeNull();
    });
});

describe('reading a preview', () => {
    it('parses beats with their lengths', () => {
        expect(parseBar('5.6*24 x.5+10.4 r*48')).toEqual([
            { notes: [{ string: 6, fret: '5' }], quarters: 0.5 },
            { notes: [{ string: 5, fret: 'x' }, { string: 4, fret: '10' }], quarters: 0.5 },
            { notes: [], quarters: 1 },
        ]);
    });

    it('turns it into timed notes, leaving out the dead ones', () => {
        const bars = [parseBar('0.6*48 x.6'), parseBar('5.1*24')];
        expect(previewNotes({}, bars, 60)).toEqual([{ midi: 40, at: 0, length: 1 }, { midi: 69, at: 2, length: 0.5 }]);
    });

    it('fills rows by beats and stops at the last one', () => {
        const bar = (n: number) => Array.from({ length: n }, () => ({ notes: [], quarters: 1 }));
        const bars = [bar(8), bar(8), bar(40), bar(4), bar(16)];
        expect(sheetRows(bars, 16, 2).map(r => r.length)).toEqual([2, 1]);
        expect(sheetRows(bars, 16, 9).map(r => r.length)).toEqual([2, 1, 1, 1]);
        expect(sheetRows([], 16, 2)).toEqual([]);
    });
});

describe('the catalog', () => {
    it('has a preview for every score', () => {
        const scores = collections.flatMap(c => c.exercises).filter(slug => !slug.includes('--'));
        expect(scores.filter(slug => !(slug in previews))).toEqual([]);
    });

    it('uses it without reading the file; tools and PDFs have none', async () => {
        const ex: PreviewSource = { id: '1', user_id: null, kind: 'score', slug: 'ap-02-chromatic', file_url: 'http://x.invalid/a.gp', file_type: 'gp5' };
        expect((await loadTabPreview(ex))?.bars[0]).toMatch(/^5\.6\*12 6\.6 7\.6 8\.6/);
        expect(await loadTabPreview({ ...ex, kind: 'tool' })).toBeNull();
        expect(await loadTabPreview({ ...ex, user_id: 'u', file_type: 'pdf' })).toBeNull();
    });
});
