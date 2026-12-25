import { describe, expect, it } from 'vitest';
import { chordTones, parseChord, suffixTones, toneSignature } from '@/lib/chordSymbols';
import { chordPitchClasses, parseProgression, progressionText, romanNumeral } from '@/lib/improv';

const pcs = (symbol: string) => parseChord(symbol)?.tones.map(t => t.pc).sort((a, b) => a - b);
const names = (root: string, suffix: string) => chordTones(root, suffix).map(t => t.name);

describe('parseChord', () => {
    it.each([
        ['C', [0, 4, 7]],
        ['Am', [0, 3, 7]],
        ['Cmaj7', [0, 4, 7, 11]],
        ['CM7', [0, 4, 7, 11]],
        ['Cm7', [0, 3, 7, 10]],
        ['F#m7b5', [0, 3, 6, 10]],
        ['Bdim7', [0, 3, 6, 9]],
        ['Am(maj7)', [0, 3, 7, 11]],
        ['C6/9', [0, 2, 4, 7, 9]],
        ['Dsus4', [0, 5, 7]],
        ['E5', [0, 7]],
        ['E7#9', [0, 3, 4, 7, 10]],
    ])('%s has intervals %j', (symbol, intervals) => {
        expect(pcs(symbol)).toEqual(intervals);
    });

    it('reads a written bass, but not the one in 6/9', () => {
        expect(parseChord('D/F#')).toMatchObject({ root: 'D', bass: 'F#', bassPc: 6, suffix: '' });
        expect(parseChord('C6/9')?.bass).toBeUndefined();
        expect(parseChord('B♭7')).toMatchObject({ root: 'Bb', rootPc: 10, suffix: '7' });
    });

    it.each(['', 'H7', 'Cfoo', 'hola'])('rejects %j', text => {
        expect(parseChord(text)).toBeNull();
    });

    it('treats two spellings of one chord as the same', () => {
        expect(toneSignature(suffixTones('7#5')!)).toBe(toneSignature(suffixTones('aug7')!));
    });
});

describe('chord spelling', () => {
    it('writes each note with the letter of its degree', () => {
        expect(names('Ab', 'm7')).toEqual(['A♭', 'C♭', 'E♭', 'G♭']);
        expect(names('Bb', '7#11')).toEqual(['B♭', 'D', 'F', 'A♭', 'E']);
        expect(names('E', 'major')).toEqual(['E', 'G♯', 'B']);
    });
});

describe('parseProgression', () => {
    it('reads chords separated by spaces, bars, commas or dashes', () => {
        const read = parseProgression('Dm7 | G7, Cmaj7 - Am');
        expect(read.chords.map(c => c.note + ':' + c.type)).toEqual(['D:m7', 'G:7', 'C:maj7', 'A:m']);
        expect(read.unknown).toEqual([]);
    });

    it('reports the words it cannot read and keeps the rest', () => {
        const read = parseProgression('Am patata F');
        expect(read.chords).toHaveLength(2);
        expect(read.unknown).toEqual(['patata']);
    });

    it('survives being written back and read again', () => {
        const { chords } = parseProgression('C/E F#m7 Bb7 Asus4');
        expect(parseProgression(progressionText(chords)).chords).toEqual(chords);
    });

    it('includes a slash bass in the notes', () => {
        const [chord] = parseProgression('C/D').chords;
        expect(chordPitchClasses(chord).sort((a, b) => a - b)).toEqual([0, 2, 4, 7]);
    });

    it('numbers chords from the tonic', () => {
        const { chords } = parseProgression('C Dm G Bdim Bb');
        expect(chords.map(c => romanNumeral(c, 'C'))).toEqual(['I', 'ii', 'V', 'vii°', '♭VII']);
    });
});
