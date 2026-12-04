// Where the marks of a scored Guitar Pro playback go on the rendered tab
// (pure: alphaTab's bounds lookup in, positions out).
import type { model, rendering } from '@coderline/alphatab';
import type { NoteResult, NoteStatus } from '@/lib/rhythm';
import type { BarStat, ScoreRhythmView } from '@/lib/scoreRhythm';

/** Below the tab staff: gap to the first row of marks, and between rows (one row per pass over the same bar). */
const TOP_PX = 7;
const ROW_PX = 12;
const MAX_ROWS = 4;
/** Half-width of a note's tolerance window: a share of the room to its neighbours, within these bounds. */
const WINDOW_SHARE = 0.3;
const WINDOW_MIN_PX = 4;
const WINDOW_MAX_PX = 10;
/** Furthest (in tolerances) a dot is drawn from its note, so it never reaches the neighbour's window. */
const OFF_CLAMP = 1.6;
/** Room assumed around a note with no neighbour on its line. */
const LONE_GAP_PX = 36;
/** Inset of a bar's summary from its bar lines, and its height (keep in sync with .bar in the overlay CSS). */
const BAR_INSET_PX = 3;
export const BAR_LABEL_PX = 13;

/** Room the marks need under a tab staff when bars were played up to `plays` times (rows + bar summary + a gap). */
export const marksReserve = (plays: number) => TOP_PX + clamp(plays, 1, MAX_ROWS) * ROW_PX + BAR_LABEL_PX + 4;

/** Where a note's marks go. */
interface Spot {
    /** Master bar index. */
    bar: number;
    x: number;
    y: number;
    system: number;
    row: number;
    /** Which time this beat was played in the pass (0 = first); rows stop growing at MAX_ROWS. */
    pass: number;
    /** Half-width of its tolerance window (px). */
    w: number;
}

export type ScoreMark =
    | { kind: 'note'; x: number; y: number; w: number; dx: number; status: NoteStatus; offsetMs: number | null; toleranceMs: number; required: boolean; row: number; pass: number; pitch?: NoteResult['pitch']; time: number; place?: NoteResult['place'] }
    | { kind: 'extra'; x: number; y: number }
    /** A bar's summary under its marks (x/w: its span; y: below its last row); `top`: where its staff starts, for a wash. */
    | { kind: 'bar'; x: number; y: number; w: number; top: number; stat: BarStat };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Standard notation and tab are separate staves of the same beat: the marks go under the lowest (the tab). */
const lowest = (all: rendering.BeatBounds[] | null) =>
    all?.length ? all.reduce((a, b) => (b.realBounds.y > a.realBounds.y ? b : a)) : null;

const beatX = (bb: rendering.BeatBounds) => (bb.onNotesX > 0 ? bb.onNotesX : bb.visualBounds.x + bb.visualBounds.w / 2);
const systemOf = (bb: rendering.BeatBounds) => bb.barBounds.masterBarBounds.staffSystemBounds?.index ?? -1;

/** Spot of every note (null if its beat isn't drawn), passes over the same beat stacked in rows. */
function placeNotes(
    view: ScoreRhythmView, beats: Map<number, model.Beat>, lookup: rendering.BoundsLookup,
): (Spot | null)[] {
    const passes = new Map<string, number>();
    const spots = view.notes.map((n): Spot | null => {
        const attack = n.key === undefined ? undefined : view.attacks[n.key];
        const beat = attack && beats.get(attack.beatId);
        const bb = beat ? lowest(lookup.findBeats(beat)) : null;
        if (!attack || !beat || !bb) return null;
        const system = systemOf(bb);
        let x = beatX(bb);
        if (attack.frac > 0) {
            // Tremolo: the attack sits between this beat and the next one (or the bar line).
            const next = beat.nextBeat ? lowest(lookup.findBeats(beat.nextBeat)) : null;
            const bar = bb.barBounds.visualBounds;
            const end = next && systemOf(next) === system && beatX(next) > x ? beatX(next) : bar.x + bar.w;
            x += attack.frac * (end - x);
        }
        const where = `${attack.beatId}:${attack.frac}`;
        const pass = passes.get(where) ?? 0;
        passes.set(where, pass + 1);
        const row = Math.min(MAX_ROWS - 1, pass);
        const bar = bb.barBounds.realBounds;
        return { bar: attack.bar, x, y: bar.y + bar.h + TOP_PX + row * ROW_PX, system, row, pass, w: 0 };
    });

    // Window width from the room to the previous/next note in time on the same line and row.
    spots.forEach((s, i) => {
        if (!s) return;
        let gap = Infinity;
        for (const o of [spots[i - 1], spots[i + 1]]) {
            const d = o && o.system === s.system && o.row === s.row ? Math.abs(o.x - s.x) : 0;
            if (d > 0.5) gap = Math.min(gap, d);
        }
        s.w = clamp((Number.isFinite(gap) ? gap : LONE_GAP_PX) * WINDOW_SHARE, WINDOW_MIN_PX, WINDOW_MAX_PX);
    });
    return spots;
}

/** Last index with notes[i].time <= t (-1 if none). */
function noteBefore(notes: NoteResult[], t: number): number {
    let lo = 0;
    let hi = notes.length - 1;
    let found = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (notes[mid].time <= t) { found = mid; lo = mid + 1; }
        else hi = mid - 1;
    }
    return found;
}

function layoutMarks(view: ScoreRhythmView, spots: (Spot | null)[]): ScoreMark[] {
    const { notes } = view;
    const marks: ScoreMark[] = [];
    notes.forEach((n, i) => {
        const s = spots[i];
        if (!s) return;
        const dx = n.offsetMs === null ? 0 : clamp(n.offsetMs / n.toleranceMs, -OFF_CLAMP, OFF_CLAMP) * s.w;
        marks.push({ kind: 'note', x: s.x, y: s.y, w: s.w, dx, status: n.status, offsetMs: n.offsetMs, toleranceMs: n.toleranceMs, required: n.required, row: s.row, pass: s.pass, pitch: n.pitch, time: n.time, place: n.place });
    });

    // Extra attacks where they fell: between the two notes around them, or just outside the nearer note's window.
    for (const t of view.extras) {
        const i = noteBefore(notes, t);
        const a = i >= 0 ? spots[i] : null;
        const b = i + 1 < notes.length ? spots[i + 1] : null;
        if (a && b && a.system === b.system && a.row === b.row && b.x > a.x) {
            const f = (t - notes[i].time) / Math.max(1e-6, notes[i + 1].time - notes[i].time);
            marks.push({ kind: 'extra', x: a.x + f * (b.x - a.x), y: a.y });
            continue;
        }
        const useA = a && (!b || t - notes[i].time <= notes[i + 1].time - t);
        const near = useA ? a : b;
        if (!near) continue;
        marks.push({ kind: 'extra', x: near.x + (useA ? 1 : -1) * near.w * (OFF_CLAMP + 0.7), y: near.y });
    }
    return marks;
}

/** One summary per evaluated bar, a row below the lowest marks of that bar. */
function layoutBars(view: ScoreRhythmView, spots: (Spot | null)[], lookup: rendering.BoundsLookup): ScoreMark[] {
    const lowestY = new Map<number, number>();
    for (const s of spots) if (s) lowestY.set(s.bar, Math.max(lowestY.get(s.bar) ?? -Infinity, s.y));
    const marks: ScoreMark[] = [];
    for (const stat of view.bars) {
        const y = lowestY.get(stat.bar);
        const mb = lookup.findMasterBarByIndex(stat.bar);
        if (y === undefined || !mb) continue;
        const span = mb.realBounds;
        marks.push({
            kind: 'bar', stat,
            x: span.x + BAR_INSET_PX, w: Math.max(0, span.w - 2 * BAR_INSET_PX),
            y: y + ROW_PX, top: mb.lineAlignedBounds.y,
        });
    }
    return marks;
}

/** Marks for every evaluated note, extra attack and bar of `view` (beats = the scored track's beats by id). */
export function layoutScoreMarks(view: ScoreRhythmView, beats: Map<number, model.Beat>, lookup: rendering.BoundsLookup): ScoreMark[] {
    const spots = placeNotes(view, beats, lookup);
    return [...layoutBars(view, spots, lookup), ...layoutMarks(view, spots)];
}
