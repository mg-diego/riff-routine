import { describe, expect, it } from 'vitest';
import { harmonize, keyRootName, noteNamesFor, pitchClassOf, prettyNote, spellScale, strumVoicing } from '@/lib/harmony';

const scale = (root: string, key: string) => spellScale(pitchClassOf(root), key).join(' ');

describe('key spelling', () => {
    it.each([
        ['C', 'ionian', 'C D E F G A B'],
        ['G', 'ionian', 'G A B C D E F#'],
        ['F', 'ionian', 'F G A Bb C D E'],
        ['A#', 'ionian', 'Bb C D Eb F G A'],
        ['C#', 'ionian', 'Db Eb F Gb Ab Bb C'],
        ['C', 'aeolian', 'C D Eb F G Ab Bb'],
        ['C#', 'aeolian', 'C# D# E F# G# A B'],
        ['D#', 'aeolian', 'Eb F Gb Ab Bb Cb Db'],
        ['A', 'harmonic-minor', 'A B C D E F G#'],
        ['C', 'blues', 'C Eb F Gb G Bb'],
    ])('%s %s is %s', (root, key, notes) => {
        expect(scale(root, key)).toBe(notes);
    });

    it('names the notes outside the key with the same kind of accidental', () => {
        const cMinor = noteNamesFor('C', 'aeolian');
        expect(cMinor[pitchClassOf('Db')]).toBe('Db');
        expect(cMinor[pitchClassOf('D#')]).toBe('Eb');
        expect(noteNamesFor('G', 'ionian')[pitchClassOf('Bb')]).toBe('A#');
    });

    it('never puts a double accidental on the fretboard', () => {
        expect(noteNamesFor('G#', 'harmonic-minor').every(n => n.length <= 2)).toBe(true);
    });

    it('writes the tonic as the key is usually named', () => {
        expect(keyRootName('A#', 'minor')).toBe('Bb');
        expect(keyRootName('C#', 'minor')).toBe('C#');
        expect(keyRootName('D#', 'major')).toBe('Eb');
    });

    it('prints typographic accidentals and keeps the rest of the name', () => {
        expect(prettyNote('Bb')).toBe('B♭');
        expect(prettyNote('F#m7')).toBe('F♯m7');
        expect(prettyNote('B')).toBe('B');
    });
});

describe('harmonize', () => {
    it('builds the triads of C major', () => {
        const chords = harmonize(0, 'ionian', 'triads');
        expect(chords.map(c => c.name)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
        expect(chords.map(c => c.roman)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    });

    it('builds the seventh chords of B flat major', () => {
        expect(harmonize(10, 'ionian', 'tetrads').map(c => c.name)).toEqual(['Bbmaj7', 'Cm7', 'Dm7', 'Ebmaj7', 'F7', 'Gm7', 'Am7♭5']);
    });

    it('raises the seventh degree in harmonic minor', () => {
        const chords = harmonize(9, 'harmonic-minor', 'triads');
        expect(chords[4].name).toBe('E');
        expect(chords[4].tones.map(t => t.note)).toEqual(['E', 'G#', 'B']);
        expect(chords[4].fn).toBe('dominant');
    });

    it('does not harmonize scales without seven notes', () => {
        expect(harmonize(0, 'pentatonic-minor', 'triads')).toEqual([]);
    });

    it('strums the root low and the chord above it', () => {
        expect(strumVoicing(harmonize(0, 'ionian', 'triads')[0])).toEqual(['C3', 'C4', 'E4', 'G4', 'C5']);
    });
});
