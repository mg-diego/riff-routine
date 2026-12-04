// Patterns a score report can point out: where, inside the beat, the timing slips.
import type { BeatPlace, NoteResult } from '@/lib/rhythm';

/** A position needs this many notes, and an average lean this big (ms, and share of its margin), to be a pattern. */
const MIN_NOTES = 6;
const MIN_LEAN_MS = 15;
const MIN_LEAN_SHARE = 0.4;

/**
 * Subdivisions a beat is folded on, by family: straight (eighths, sixteenths,
 * thirty-seconds) and in threes (triplets, sextuplets; eighths and sixteenths
 * of a compound meter). The two never share a column.
 */
const FAMILIES = [[2, 4, 8], [3, 6]];
/** The grid chosen must hold this share of the notes; fewer and the part is too mixed to fold. */
const MIN_COVER = 0.85;
/** A finer grid of the same family is only worth it if it holds this much more of the notes. */
const FINER_GAIN = 0.05;
/** How far (share of a beat) a note may sit from a grid point and still be on it. */
const ON_GRID = 0.02;

export interface BeatSlot {
    /** 1-based position of the note inside the beat (e.g. 4 = the 4th of 6). */
    position: number;
    /** Notes at this position (played or not). */
    n: number;
    /** Average and spread of the offsets of those that were played (ms, + = late). */
    meanMs: number;
    spreadMs: number;
    /** Average margin they were judged with (ms). */
    toleranceMs: number;
    /** Share on time (0–100). */
    onTimePct: number;
    /** It stands out (a lean that repeats in every beat). */
    pattern: boolean;
}

export interface BeatProfile {
    /** Columns per beat: the subdivision the part is written in (4 = sixteenths, 3 = triplets...). */
    perBeat: number;
    /** Beats with notes the profile averages over. */
    beats: number;
    /** Notes left out: off the grid chosen (a triplet in a sixteenth part, a thirty-second...). */
    skipped: number;
    /** Ids of the beats folded (a triplet beat in a sixteenth part isn't). */
    folded: Set<number>;
    slots: BeatSlot[];
}

const onGrid = (pos: number, perBeat: number) => Math.abs(pos * perBeat - Math.round(pos * perBeat)) <= ON_GRID * perBeat;

/** The coarsest subdivision that holds every note of one beat (1: all on the beat), null when none does (a quintuplet...). */
function beatGrid(positions: number[]): number | null {
    for (const perBeat of [1, 2, 3, 4, 6, 8]) if (positions.every(pos => onGrid(pos, perBeat))) return perBeat;
    return null;
}

/**
 * The subdivision to fold on, and the notes that fit it, or null when no
 * family holds enough. Each beat belongs to a family by its own notes, so an
 * eighth-note beat never lands in a triplet grid (its "and" sits on a
 * sextuplet point too) and a part half in eighths, half in triplets is too
 * mixed to fold. Beats with only the downbeat fit either family.
 */
function chooseGrid<T extends { place: BeatPlace }>(notes: T[]): { perBeat: number; fits: T[] } | null {
    const byBeat = new Map<number, T[]>();
    for (const n of notes) {
        const list = byBeat.get(n.place.beat);
        if (list) list.push(n);
        else byBeat.set(n.place.beat, [n]);
    }
    const gridOf = new Map<number, number | null>([...byBeat].map(([beat, ns]) => [beat, beatGrid(ns.map(n => n.place.pos))]));
    let best: { perBeat: number; fits: T[] } | null = null;
    for (const family of FAMILIES) {
        const eligible = notes.filter(n => {
            const g = gridOf.get(n.place.beat);
            return g === 1 || (g != null && family.includes(g));
        });
        const fits = family.map(perBeat => eligible.filter(n => onGrid(n.place.pos, perBeat)));
        const top = Math.max(...fits.map(f => f.length));
        // The coarsest grid that holds (nearly) as many notes as the finest of its family.
        const i = fits.findIndex(f => f.length >= top - FINER_GAIN * notes.length);
        if (!best || fits[i].length > best.fits.length) best = { perBeat: family[i], fits: fits[i] };
    }
    return best && best.fits.length >= MIN_COVER * notes.length ? best : null;
}

/**
 * The pass folded onto one beat: notes grouped by where they are written
 * inside the beat (from the score or the metronome, see BeatPlace), each
 * position's average offset, spread and share on time. A lean that repeats at
 * the same place every beat (the turnaround of a sweep, the last note of a
 * group) shows up here, while the note-by-note strip hides it.
 * null when there's no steady subdivision to fold on: notes only on the beat,
 * or a part that mixes straight and triplet rhythms too much.
 */
export function beatProfile(notes: NoteResult[]): BeatProfile | null {
    const placed = notes.filter((n): n is NoteResult & { place: BeatPlace } => !!n.place);
    if (placed.length < MIN_NOTES * 2) return null;
    const grid = chooseGrid(placed);
    if (!grid) return null;
    const { perBeat } = grid;
    const inGrid = [...grid.fits].sort((a, b) => a.time - b.time);
    if (inGrid.length < MIN_NOTES * 2) return null;

    const groups = Array.from({ length: perBeat }, () => ({ offsets: [] as number[], n: 0, onTime: 0, tol: 0 }));
    let beats = 0;
    let prevBeat: number | null = null;
    for (const note of inGrid) {
        const g = groups[slotIndex(perBeat, note.place)];
        g.n++;
        g.tol += note.toleranceMs;
        if (note.status === 'hit') g.onTime++;
        if (note.offsetMs !== null) g.offsets.push(note.offsetMs);
        if (note.place.beat !== prevBeat) beats++;
        prevBeat = note.place.beat;
    }
    // Everything on the beat itself: nothing inside the beat to compare.
    if (groups.filter(g => g.n > 0).length < 2) return null;

    const slots = groups.map((g, i): BeatSlot => {
        const mean = g.offsets.length ? g.offsets.reduce((s, o) => s + o, 0) / g.offsets.length : 0;
        const spread = g.offsets.length ? Math.sqrt(g.offsets.reduce((s, o) => s + (o - mean) ** 2, 0) / g.offsets.length) : 0;
        const tol = g.n ? g.tol / g.n : 0;
        return {
            position: i + 1, n: g.n, meanMs: Math.round(mean), spreadMs: Math.round(spread), toleranceMs: Math.round(tol),
            onTimePct: g.n ? Math.round((100 * g.onTime) / g.n) : 0,
            pattern: g.offsets.length >= MIN_NOTES && Math.abs(mean) >= Math.max(MIN_LEAN_MS, MIN_LEAN_SHARE * tol),
        };
    });
    return { perBeat, beats, skipped: placed.length - inGrid.length, folded: new Set(inGrid.map(n => n.place.beat)), slots };
}

const slotIndex = (perBeat: number, place: BeatPlace) => Math.round(place.pos * perBeat) % perBeat;

/** 1-based position inside the beat of a note at `place`, or null when the profile left it out (off its grid). */
export function slotOf(profile: BeatProfile, place: BeatPlace | undefined): number | null {
    if (!place || !profile.folded.has(place.beat) || !onGrid(place.pos, profile.perBeat)) return null;
    return slotIndex(profile.perBeat, place) + 1;
}

/** The positions that stand out, strongest first (at most 2). */
export function positionLeans(notes: NoteResult[]): (BeatSlot & { perBeat: number })[] {
    const profile = beatProfile(notes);
    if (!profile) return [];
    return profile.slots
        .filter(s => s.pattern)
        .sort((a, b) => Math.abs(b.meanMs) - Math.abs(a.meanMs))
        .slice(0, 2)
        .map(s => ({ ...s, perBeat: profile.perBeat }));
}
