// How much of the exercise a pass actually covered. A pass is scored only on what
// sounded, so one clean bar of a 24-bar score reads 100 %: true for that bar, false for
// the exercise. Only complete passes go to the history and the tempo goal; a partial one
// is still scored on screen (it's useful feedback), and says why it isn't kept.

import type { NoteResult } from '@/lib/rhythm';

/** Share of the target a pass has to play to count as a whole pass. */
export const COMPLETE_SHARE = 0.9;
/** Metronome runs have no end: they count from this many beats played (8 bars of 4/4). */
export const MIN_SAVE_BEATS = 32;

export interface PassScope {
    /** Share of the target played, 0–1. */
    coverage: number;
    /** Counts as a pass: saved to the history, offered to the tempo goal. */
    complete: boolean;
    /** Score passes: bars of the target (0-based, inclusive) and how many of them sounded. */
    bars?: {
        from: number;
        to: number;
        played: number;
        total: number;
        /** The target is a selected section (alphaTab's playback range), not the whole part. */
        section: boolean;
        /** The selection is exactly one of the file's named sections (lib/scoreSections.ts): its name. */
        name?: string | null;
    };
    /** Metronome runs: beats played, and the least that makes a pass. */
    beats?: { played: number; min: number };
}

/** alphaTab's playback range (a selection on the score), in MIDI ticks. */
export interface TickRange { startTick: number; endTick: number }

/**
 * Score passes: the target is the selected range, or the whole part without one; its
 * required attacks (all of them if it has none) are what has to be played. `playedKeys`
 * are the attacks the pass reached (keys of the expected notes, indexes into `attacks`).
 */
export function scoreScope(
    attacks: { tick: number; required: boolean; bar: number }[],
    playedKeys: Iterable<number | undefined>,
    range: TickRange | null,
): PassScope {
    const inRange = attacks.map((a, i) => ({ a, i }))
        .filter(({ a }) => !range || (a.tick >= range.startTick && a.tick < range.endTick));
    const required = inRange.filter(({ a }) => a.required);
    const target = required.length ? required : inRange;
    if (!target.length) return { coverage: 0, complete: false };

    const played = new Set<number>();
    for (const k of playedKeys) if (k !== undefined) played.add(k);
    const hit = target.filter(({ i }) => played.has(i));
    const coverage = hit.length / target.length;

    const bars = new Set(target.map(({ a }) => a.bar));
    const playedBars = new Set(hit.map(({ a }) => a.bar));
    const from = Math.min(...bars);
    const to = Math.max(...bars);
    const allBars = attacks.map(a => a.bar);
    const section = !!range && (from > Math.min(...allBars) || to < Math.max(...allBars));
    return {
        coverage,
        complete: coverage >= COMPLETE_SHARE,
        bars: { from, to, played: playedBars.size, total: bars.size, section },
    };
}

/**
 * Metronome runs: the beats of the run (count-in left out). Against the grid rests are
 * allowed, so only the beats between the first and the last note played count: four
 * bars played over a long run is four bars.
 */
export function metronomeScope(beatTimes: number[], notes: NoteResult[] | null, restsAllowed: boolean): PassScope {
    let played = beatTimes.length;
    if (restsAllowed && notes) {
        const heard = notes.filter(n => n.offsetMs !== null).map(n => n.time);
        if (heard.length) {
            const first = Math.min(...heard);
            const last = Math.max(...heard);
            // Half a beat of margin each side (a note played early for the first beat).
            const half = beatTimes.length > 1 ? (beatTimes[1] - beatTimes[0]) / 2 : 0.25;
            played = beatTimes.filter(t => t >= first - half && t <= last + half).length;
        } else {
            played = 0;
        }
    }
    return {
        coverage: Math.min(1, played / MIN_SAVE_BEATS),
        complete: played >= MIN_SAVE_BEATS,
        beats: { played, min: MIN_SAVE_BEATS },
    };
}
