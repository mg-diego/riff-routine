import { describe, expect, it } from 'vitest';
import { openingBpm } from '@/lib/bpmGoal';
import { checkScoreFile, fileTypeOf, nameFromFile, startBpmFor } from '@/lib/scoreFile';
import { areaOfFormat, FORMATS } from '@/lib/taxonomy';

describe('score file', () => {
    it('takes Guitar Pro and PDF', () => {
        expect(checkScoreFile({ name: 'Song.GP5', size: 1 })).toBe('score');
        expect(checkScoreFile({ name: 'song.gp', size: 50_000_000 })).toBe('score');
        expect(checkScoreFile({ name: 'song.pdf', size: 5 * 1024 * 1024 })).toBe('pdf');
        expect(checkScoreFile({ name: 'song.pdf', size: 5 * 1024 * 1024 + 1 })).toBe('invalidSize');
        expect(checkScoreFile({ name: 'song.mp3', size: 1 })).toBe('invalidFormat');
        expect(checkScoreFile({ name: 'gp5', size: 1 })).toBe('invalidFormat');
        expect([fileTypeOf({ name: 'a.gpx' }), fileTypeOf({ name: 'a.PDF' })]).toEqual(['gp5', 'pdf']);
    });

    it('makes a name out of the file name', () => {
        expect(nameFromFile('luces-de-la_autopista.gp5')).toBe('Luces de la autopista');
        expect(nameFromFile('Grupo - Canción (v1.2).gpx')).toBe('Grupo - Canción (v1.2)');
    });

    it('starts at about 70 % of the goal', () => {
        expect([100, 120, 87, 40, 32].map(startBpmFor)).toEqual([70, 85, 60, 30, 30]);
        expect(startBpmFor(25)).toBe(25);
    });
});

describe('a new exercise', () => {
    it('goes to repertoire only when it is a whole piece', () => {
        expect(FORMATS.filter(f => areaOfFormat(f) === 'repertoire')).toEqual(expect.arrayContaining(['song', 'solo']));
        expect(areaOfFormat('lick')).toBe('technique');
    });

    it('opens at the tempo they said they start at; the catalog, at its score', () => {
        expect(openingBpm({ user_id: 'u', bpm_suggested: 70 }, 100)).toBe(70);
        expect(openingBpm({ user_id: 'u', bpm_suggested: null }, 100)).toBe(100);
        expect(openingBpm({ user_id: null, bpm_suggested: 70 }, 100)).toBe(100);
        expect(openingBpm(null, null)).toBeNull();
    });
});
