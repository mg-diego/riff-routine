// Patterns a score report can point out: where, inside the beat, the timing slips.
import type { NoteResult } from '@/lib/rhythm';

/** A position needs this many notes, and an average lean this big (ms, and share of its margin), to be a pattern. */
const MIN_NOTES = 6;
const MIN_LEAN_MS = 15;
const MIN_LEAN_SHARE = 0.4;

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
    /** Notes per beat at that pace. */
    perBeat: number;
    /** Expected time of the first note and the beat length (s): slotOf() places any note. */
    t0: number;
    beatS: number;
    /** Beats the profile averages over. */
    beats: number;
    slots: BeatSlot[];
}

/**
 * The pass folded onto one beat: notes grouped by their position inside the
 * beat, each position's average offset, spread and share on time. A lean that
 * repeats at the same place every beat (the turnaround of a sweep, the last
 * note of a group) shows up here, while the note-by-note strip hides it.
 * null when there's no steady subdivision to fold on (2–8 notes per beat).
 */
export function beatProfile(notes: NoteResult[], bpm: number): BeatProfile | null {
    if (bpm <= 0 || notes.length < MIN_NOTES * 2) return null;
    const beat = 60 / bpm;
    const times = notes.map(n => n.time).sort((a, b) => a - b);
    const gaps = times.slice(1).map((t, i) => t - times[i]).filter(g => g > 0.01).sort((a, b) => a - b);
    if (!gaps.length) return null;
    const perBeat = Math.round(beat / gaps[gaps.length >> 1]);
    if (perBeat < 2 || perBeat > 8) return null;
    const t0 = times[0];
    const groups = Array.from({ length: perBeat }, () => ({ offsets: [] as number[], n: 0, onTime: 0, tol: 0 }));
    for (const note of notes) {
        const frac = ((((note.time - t0) / beat) % 1) + 1) % 1;
        const g = groups[Math.round(frac * perBeat) % perBeat];
        g.n++;
        g.tol += note.toleranceMs;
        if (note.status === 'hit') g.onTime++;
        if (note.offsetMs !== null) g.offsets.push(note.offsetMs);
    }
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
    return { perBeat, t0, beatS: beat, beats: Math.round(notes.length / perBeat), slots };
}

/** 1-based position inside the beat of a note expected at `time`. */
export function slotOf(profile: BeatProfile, time: number): number {
    const frac = ((((time - profile.t0) / profile.beatS) % 1) + 1) % 1;
    return (Math.round(frac * profile.perBeat) % profile.perBeat) + 1;
}

/** The positions that stand out, strongest first (at most 2). */
export function positionLeans(notes: NoteResult[], bpm: number): (BeatSlot & { perBeat: number })[] {
    const profile = beatProfile(notes, bpm);
    if (!profile) return [];
    return profile.slots
        .filter(s => s.pattern)
        .sort((a, b) => Math.abs(b.meanMs) - Math.abs(a.meanMs))
        .slice(0, 2)
        .map(s => ({ ...s, perBeat: profile.perBeat }));
}
