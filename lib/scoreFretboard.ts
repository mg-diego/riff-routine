import { useSyncExternalStore } from 'react';
import type { model } from '@coderline/alphatab';
import { CHROMATIC_NOTES, FLAT_NOTES } from '@/lib/constants';

/**
 * The fretboard under the score: lights on the neck the notes the score plays, over the
 * notes of the current bar or of the whole track (dimmed), so the shape shows. Whether it is
 * open and what it shows underneath are kept in this browser, like the zoom and the sheet colour.
 */

/** What shows dimmed under the lit notes. */
export type FretboardScope = 'bar' | 'all';
type Prefs = { open: boolean; scope: FretboardScope };

const KEY = 'rr.scoreFretboard';
const DEFAULTS: Prefs = { open: false, scope: 'bar' };
const listeners = new Set<() => void>();
let cache: Prefs | null = null;

export function getScoreFretboardPrefs(): Prefs {
    if (cache) return cache;
    try {
        const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<Prefs> | null;
        cache = {
            open: typeof raw?.open === 'boolean' ? raw.open : DEFAULTS.open,
            scope: raw?.scope === 'all' || raw?.scope === 'bar' ? raw.scope : DEFAULTS.scope,
        };
    } catch {
        cache = DEFAULTS;
    }
    return cache;
}

export function setScoreFretboardPrefs(patch: Partial<Prefs>) {
    cache = { ...getScoreFretboardPrefs(), ...patch };
    try { window.localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* storage blocked: this visit only */ }
    listeners.forEach(l => l());
}

export const toggleScoreFretboard = () => setScoreFretboardPrefs({ open: !getScoreFretboardPrefs().open });

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
};

export const useScoreFretboardPrefs = () => useSyncExternalStore(subscribe, getScoreFretboardPrefs, () => DEFAULTS);


// ── From the score to the neck ──────────────────────────────────────────────

/** One spot on the neck. `row` 0 is the highest string (the top line of the tab). */
export type NeckPos = {
    row: number;
    /** Fret on the neck, capo included (0 = open string). */
    fret: number;
    note: string;
    dead: boolean;
};

export type Neck = {
    /** Open-string pitches (MIDI), top row first; the capo is not included. */
    tuning: number[];
    capo: number;
    /** Every distinct spot the track uses. */
    all: NeckPos[];
    /** The distinct spots of each bar (by bar index). */
    byBar: Map<number, NeckPos[]>;
    /** Highest fret the track uses (capo included). */
    maxFret: number;
};

export const posKey = (p: { row: number; fret: number }) => `${p.row}:${p.fret}`;
export const noteName = (midi: number, flats = false) => (flats ? FLAT_NOTES : CHROMATIC_NOTES)[((midi % 12) + 12) % 12];

/** The first staff with a tablature (tuning) in the track, or null (drums, piano, slash…). */
export function stringedStaff(track: model.Track | undefined | null): model.Staff | null {
    if (!track) return null;
    return track.staves.find(s => s.isStringed && !s.isPercussion && s.tuning.length > 0) ?? null;
}

/** Where a note of `staff` sits on the neck. alphaTab's string 1 is the lowest one. */
export function notePos(staff: model.Staff, note: model.Note): NeckPos | null {
    const strings = staff.tuning.length;
    if (note.string < 1 || note.string > strings || note.fret < 0) return null;
    const row = strings - note.string;
    const fret = note.fret + staff.capo;
    // Written with the accidentals of the bar's key signature (negative = flats).
    const flats = Number(note.beat?.voice?.bar?.keySignature ?? 0) < 0;
    return { row, fret, note: noteName(staff.tuning[row] + fret, flats), dead: note.isDead };
}

/** The neck of `staff`: tuning, capo and the spots its notes use, per bar and overall. */
export function buildNeck(staff: model.Staff): Neck {
    const all = new Map<string, NeckPos>();
    const byBar = new Map<number, NeckPos[]>();
    let maxFret = 0;
    for (const bar of staff.bars) {
        const inBar = new Map<string, NeckPos>();
        for (const voice of bar.voices) {
            for (const beat of voice.beats) {
                if (beat.isRest) continue;
                for (const n of beat.notes) {
                    if (n.isTieDestination) continue;
                    const pos = notePos(staff, n);
                    if (!pos) continue;
                    const key = posKey(pos);
                    inBar.set(key, pos);
                    all.set(key, pos);
                    if (pos.fret > maxFret) maxFret = pos.fret;
                }
            }
        }
        byBar.set(bar.index, [...inBar.values()]);
    }
    return { tuning: [...staff.tuning], capo: staff.capo, all: [...all.values()], byBar, maxFret };
}

/** The spots of the beats sounding now that belong to `staff`. */
export function activePositions(staff: model.Staff, beats: model.Beat[]): NeckPos[] {
    const out = new Map<string, NeckPos>();
    for (const beat of beats) {
        if (beat.isRest || beat.voice.bar.staff !== staff) continue;
        for (const n of beat.notes) {
            const pos = notePos(staff, n);
            if (pos) out.set(posKey(pos), pos);
        }
    }
    return [...out.values()];
}
