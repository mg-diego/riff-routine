/**
 * Turns a raw entry of data/chords.json ({ positions: ['x','3','2','0','1','0'], fingerings })
 * into what the fretboard diagrams draw. Strings in the database run low E → high E; the
 * diagrams number them high E = 0 → low E = 5.
 */

import { resolveFingering } from './fingering';

/** One entry of data/chords.json: frets low E → high E ('x' = muted) and finger options. */
export interface RawChordPosition {
    positions?: (string | number)[];
    frets?: (string | number)[];
    fingerings?: (string | number)[][];
}

export interface ChordNote { string: number; fret: number; finger: number }

export interface ChordPositionData {
    activeNotesList: ChordNote[];
    absoluteBarres: number[];
    fingers: number[];
    /** Frets low E → high E as numbers, 'X' for muted strings. */
    originalFrets: (number | 'X')[];
    /** No hand can play the shape as written (the database has a few): leave it out of lists. */
    unplayable?: true;
}

const isMuted = (f: unknown) => { const s = String(f).toLowerCase(); return s === 'x' || s === '-1'; };
const fretNumber = (f: unknown) => (isMuted(f) ? -1 : parseInt(String(f), 10));

/** Stable id of a shape ("X.3.2.0.1.0"), to remember a chosen one even if the list is reordered. */
export const fretsKey = (data: ChordPositionData) => data.originalFrets.join('.');

/** Lowest fretted (non-open) fret, used to order positions up the neck. */
export function lowestFret(position: RawChordPosition): number {
    const frets: unknown[] = position.positions || position.frets || [];
    const played = frets.map(fretNumber).filter(f => f > 0);
    return played.length > 0 ? Math.min(...played) : 0;
}

/** Database positions sorted from the nut up. */
export function sortPositions<T extends RawChordPosition>(positions: T[]): T[] {
    return [...positions].sort((a, b) => lowestFret(a) - lowestFret(b));
}

const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4, database order
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Pitch classes a diagram sounds (C = 0): which notes of the chord the position plays. */
export function playedPcs(data: ChordPositionData): Set<number> {
    return new Set(data.originalFrets.flatMap((fret, dbString) => (fret === 'X' ? [] : [(OPEN_STRING_MIDI[dbString] + fret) % 12])));
}

/** The sounding notes of a diagram as Tone note names, low to high (what a strum plays). */
export function positionNotes(data: ChordPositionData): string[] {
    return data.originalFrets
        .map((fret, dbString) => (fret === 'X' ? null : OPEN_STRING_MIDI[dbString] + fret))
        .filter((m): m is number => m !== null)
        .map(m => `${NOTE_NAMES[m % 12]}${Math.floor(m / 12) - 1}`);
}

const parseFinger = (f: unknown) => (typeof f === 'string' && f.toLowerCase() === 'x' ? 0 : parseInt(String(f), 10) || 0);

export function toPositionData(position: RawChordPosition): ChordPositionData {
    const rawFrets: unknown[] = position.positions || [];
    const candidates = (position.fingerings ?? []).filter(Array.isArray).map(list => list.map(parseFinger));
    // The database's fingerings are often impossible (one finger on two frets…): use one a hand
    // can play, or work one out; keep the shape only if some fingering exists.
    const frets = rawFrets.map(f => (isMuted(f) ? null : parseInt(String(f), 10)));
    const resolved = resolveFingering(frets, candidates);
    const fingers = resolved ?? candidates[0] ?? [];

    const activeNotesList = rawFrets.reduce<ChordNote[]>((acc, fretVal, stringIndex) => {
        const fret = String(fretVal).toLowerCase() === 'x' ? -1 : parseInt(String(fretVal), 10);
        if (fret >= -1) {
            const finger = fingers[stringIndex] || 0;
            acc.push({ string: 5 - stringIndex, fret, finger: isNaN(finger) ? 0 : finger });
        }
        return acc;
    }, []);

    const originalFrets = rawFrets.map(f => (isMuted(f) ? 'X' as const : parseInt(String(f), 10)));

    // A finger pressing the same fret on two or more strings is a barre.
    const barreCandidates: Record<string, { fret: number; count: number }> = {};
    fingers.forEach((finger, stringIndex) => {
        const fret = fretNumber(rawFrets[stringIndex]);
        if (finger > 0 && fret > 0) {
            const key = `${finger}_${fret}`;
            barreCandidates[key] = { fret, count: (barreCandidates[key]?.count ?? 0) + 1 };
        }
    });
    const absoluteBarres = [...new Set(Object.values(barreCandidates).filter(c => c.count > 1).map(c => c.fret))];

    return resolved
        ? { activeNotesList, absoluteBarres, fingers, originalFrets }
        : { activeNotesList, absoluteBarres, fingers, originalFrets, unplayable: true };
}
