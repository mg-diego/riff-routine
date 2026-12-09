// Picks a position for every chord of a looping progression so the changes are easy to play:
// the hand moves little, fingers stay on their notes or slide along a string, barres are avoided.
// The sound comes second (top note moving little, root in the bass) and only breaks near-ties.
// Everything here is pure: the chord dictionary renders the path and lets the player move chords.
import type { ChordPositionData } from './chordVoicing';
import { isCommonShape } from './commonShapes';

/** One chord of the progression: its pitch class and every position the database has. */
export interface ProgressionChord {
    rootPc: number;
    positions: ChordPositionData[];
}

/** What changes from one position to the next, for the cost and for the label between chords. */
export interface ChangeInfo {
    /** Fingers that stay on the same notes. */
    held: number;
    /** Fingers that slide along their string (same strings, another fret). */
    slid: number;
    /** Frets the hand travels (0 = same place). */
    shift: number;
}

const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4, database order (low E → high E)

interface Note { string: number; fret: number; finger: number }

interface Shape {
    /** Fretted notes (fret > 0), database string order. */
    fretted: Note[];
    /** Notes per finger 1–4 ("1" → every string the index presses: one, or a barre). */
    byFinger: Map<number, Note[]>;
    /** Fret the index finger sits at (1 = open position). */
    hand: number;
    /** Highest and lowest sounding pitch (MIDI), null if nothing sounds. */
    top: number | null;
    bassPc: number | null;
    /** Cost of the shape on its own (not depending on its neighbours). */
    own: number;
}

const shapeCache = new WeakMap<ChordPositionData, Map<number, Shape>>();

function describe(pos: ChordPositionData, rootPc: number): Shape {
    let perRoot = shapeCache.get(pos);
    if (!perRoot) { perRoot = new Map(); shapeCache.set(pos, perRoot); }
    const cached = perRoot.get(rootPc);
    if (cached) return cached;

    const frets = pos.originalFrets;
    const fretted: Note[] = [];
    const pitches: number[] = [];
    frets.forEach((f, s) => {
        if (f === 'X') return;
        pitches.push(OPEN_STRING_MIDI[s] + f);
        if (f > 0) fretted.push({ string: s, fret: f, finger: pos.fingers[s] || 0 });
    });

    const byFinger = new Map<number, Note[]>();
    fretted.forEach(n => {
        if (n.finger < 1) return;
        byFinger.set(n.finger, [...(byFinger.get(n.finger) ?? []), n]);
    });

    const sounding = frets.map(f => f !== 'X');
    const first = sounding.indexOf(true);
    const last = sounding.lastIndexOf(true);
    const innerMutes = first === -1 ? 0 : sounding.slice(first, last + 1).filter(s => !s).length;
    const opens = frets.filter(f => f === 0).length;
    const fingersUsed = byFinger.size;
    const barreStrings = Math.max(0, ...[...byFinger.values()].map(ns => ns.length));
    const fretNums = fretted.map(n => n.fret);
    const minFret = fretNums.length ? Math.min(...fretNums) : 0;
    const span = fretNums.length ? Math.max(...fretNums) - minFret : 0;
    // Where the hand sits: the lowest fret pressed, and open position for shapes that ring open
    // strings near the nut (the database fingerings vary too much to read it from the fingers).
    const hand = !fretNums.length || (opens > 0 && minFret <= 3) ? 1 : minFret;
    const bassPc = first === -1 ? null : (OPEN_STRING_MIDI[first] + (frets[first] as number)) % 12;

    let own = 0;
    own += fingersUsed * 0.35;
    // A barre costs more the more strings it holds down.
    if (barreStrings >= 5) own += 2.5;
    else if (barreStrings >= 3) own += 1.6;
    else if (barreStrings === 2) own += 0.6;
    // Barring with the index is the normal thing; with another finger, or two barres at once, is hard.
    const barreFingers = [...byFinger].filter(([, ns]) => ns.length >= 2).map(([f]) => f);
    barreFingers.forEach(f => { if (f === 3) own += 0.5; else if (f !== 1) own += 1.5; });
    if (barreFingers.length > 1) own += 1;
    if (span === 3) own += 0.5;
    else if (span > 3) own += 0.5 + (span - 3) * 1.5;
    // Stretches between neighbouring fingers: each fret past one per finger costs, most of all
    // between middle and ring (xx7699: index 6, middle 7, ring 9 is harder than a barre).
    const fingerFret = [...byFinger].map(([f, ns]) => [f, Math.min(...ns.map(n => n.fret))] as const).sort((a, b) => a[0] - b[0]);
    for (let j = 1; j < fingerFret.length; j++) {
        const [fa, ra] = fingerFret[j - 1];
        const [fb, rb] = fingerFret[j];
        const extra = rb - ra - (fb - fa);
        if (extra > 0) own += extra * (fa === 2 && fb === 3 ? 2 : 1.5);
    }
    // A muted string between sounding ones is hard to strum clean.
    own += innerMutes * 5;
    own -= opens * 0.15;
    if (pitches.length < 4) own += 0.6;
    if (hand > 10) own += (hand - 10) * 0.15;
    // Sound: the root in the bass is what anyone expects to hear by default.
    if (bassPc !== null && bassPc !== rootPc) own += 2;
    // The shapes everyone learns first (open chords, E and A barres) are worth a little more.
    if (isCommonShape(frets.map(f => (f === 'X' ? null : f)))) own -= 1.2;

    const shape: Shape = {
        fretted,
        byFinger,
        hand,
        top: pitches.length ? Math.max(...pitches) : null,
        bassPc,
        own,
    };
    perRoot.set(rootPc, shape);
    return shape;
}

/** How hard a position is on its own (fingers, barre, stretch, muted strings, bass); lower is easier. */
export const positionCost = (pos: ChordPositionData, rootPc: number) => describe(pos, rootPc).own;

const sameNotes = (a: Note[], b: Note[]) =>
    a.every(n => b.some(m => m.string === n.string && m.fret === n.fret));

function compare(a: Shape, b: Shape): ChangeInfo & { placed: number; barreIn: boolean } {
    let held = 0;
    let slid = 0;
    let placed = 0;
    b.byFinger.forEach((notesB, finger) => {
        const notesA = a.byFinger.get(finger);
        if (notesA && (sameNotes(notesB, notesA) || sameNotes(notesA, notesB))) {
            held++;
            return;
        }
        // A slide: the finger stays on the same strings and every note moves by the same frets.
        if (notesA && notesA.length === notesB.length) {
            const delta = notesB[0].fret - notesA[0].fret;
            const sameStrings = notesB.every(n => notesA.some(m => m.string === n.string && n.fret - m.fret === delta));
            if (sameStrings) { slid++; return; }
        }
        placed++;
    });
    // A barre of three strings or more is what takes effort to set up.
    const barreA = [...a.byFinger.values()].some(ns => ns.length >= 3);
    const barreB = [...b.byFinger.values()].some(ns => ns.length >= 3);
    return { held, slid, placed, shift: Math.abs(a.hand - b.hand), barreIn: barreB && !barreA };
}

/**
 * How much the change weighs against the shapes' own difficulty: closeness first, then ease (an
 * easy open chord far from the previous shape loses to a known shape right next to it).
 */
const CHANGE_WEIGHT = 1.5;

/** Where a finger sits: its fret and the middle of the strings it presses. */
const fingerSpot = (notes: Note[]) => ({ fret: notes[0].fret, string: notes.reduce((t, n) => t + n.string, 0) / notes.length });

/**
 * How far the fingers travel: each finger that plays in both shapes pays for the frets and strings
 * it crosses; a finger that comes down fresh pays a flat amount. Closeness of the shapes, finger by
 * finger, is what makes a change easy (6767xx → xx7654 keeps the hand in place but sends the index
 * from the low E to the high E).
 */
function travel(a: Shape, b: Shape): number {
    let cost = 0;
    b.byFinger.forEach((notesB, finger) => {
        const notesA = a.byFinger.get(finger);
        if (!notesA) { cost += 0.9; return; }
        const pa = fingerSpot(notesA);
        const pb = fingerSpot(notesB);
        const d = Math.abs(pa.fret - pb.fret) * 0.45 + Math.abs(pa.string - pb.string) * 0.35;
        // A finger that stays exactly where it was is a free anchor.
        cost += d === 0 && notesA.length === notesB.length ? -0.4 : d;
        // Going from a barre to a single note or back means re-forming the finger.
        if ((notesA.length > 1) !== (notesB.length > 1)) cost += 0.6;
    });
    return cost;
}

function changeCost(a: Shape, b: Shape): number {
    const c = compare(a, b);
    // A fret or two is nothing; a jump across the neck is what breaks the time.
    let cost = 0.2 * c.shift + 0.06 * c.shift * c.shift;
    cost += travel(a, b);
    if (c.barreIn) cost += 0.8;
    // Sound: a top note that barely moves makes the change sing.
    if (a.top !== null && b.top !== null) cost += Math.min(Math.abs(a.top - b.top), 12) * 0.08;
    return cost;
}

/** What the player has to do going from one position to the next (for the label between chords). */
export function describeChange(a: ChordPositionData, b: ChordPositionData): ChangeInfo {
    const { held, slid, shift } = compare(describe(a, -1), describe(b, -1));
    return { held, slid, shift };
}

/** Notes of `b` pressed by a finger that stays put from `a` (to ring them on the diagram). */
export function heldNotes(a: ChordPositionData, b: ChordPositionData): { string: number; fret: number }[] {
    const sa = describe(a, -1);
    const sb = describe(b, -1);
    const out: { string: number; fret: number }[] = [];
    sb.byFinger.forEach((notesB, finger) => {
        const notesA = sa.byFinger.get(finger);
        if (notesA && (sameNotes(notesB, notesA) || sameNotes(notesA, notesB))) {
            // Diagram strings run high E = 0 → low E = 5.
            notesB.forEach(n => out.push({ string: 5 - n.string, fret: n.fret }));
        }
    });
    return out;
}

/** Shapes and change costs of a progression, worked out once and reused while the player moves chords. */
export interface Progression {
    /** Indexes of the chords that have positions (the others are skipped). */
    playable: number[];
    sizes: number[];
    own: number[][];
    /** hands[k][p]: fret the index sits at for position p of playable chord k (1 = open position). */
    hands: number[][];
    /** change[k][q][p]: from position q of playable chord k to position p of the next one (wrapping). */
    change: number[][][];
}

export function analyzeProgression(chords: ProgressionChord[]): Progression {
    const playable = chords.map((_, i) => i).filter(i => chords[i].positions.length > 0);
    const shapes = playable.map(i => chords[i].positions.map(p => describe(p, chords[i].rootPc)));
    const change = shapes.map((from, k) => {
        const to = shapes[(k + 1) % shapes.length];
        return from.map(a => to.map(b => CHANGE_WEIGHT * changeCost(a, b)));
    });
    return {
        playable,
        sizes: shapes.map(s => s.length),
        own: shapes.map(s => s.map(x => x.own)),
        hands: shapes.map(s => s.map(x => x.hand)),
        change,
    };
}

/**
 * Best loop for each position of the playable chord `first` (rotated to the front: the loop has no
 * start). Returns, per allowed position of that chord, the total cost and the picks in chord order.
 */
function solveFrom(prog: Progression, first: number, allowed: (k: number) => number[]) {
    const n = prog.playable.length;
    const ring = Array.from({ length: n }, (_, j) => (first + j) % n);
    const results: { start: number; cost: number; picks: number[] }[] = [];
    for (const start of allowed(ring[0])) {
        let cost: number[] = [];
        cost[start] = prog.own[ring[0]][start];
        let prev = [start];
        const back: number[][] = [];
        for (let j = 1; j < n; j++) {
            const k = ring[j];
            const m = prog.change[ring[j - 1]];
            const next: number[] = [];
            const from: number[] = [];
            const cands = allowed(k);
            for (const p of cands) {
                let min = Infinity;
                let arg = -1;
                for (const q of prev) {
                    const total = cost[q] + m[q][p];
                    if (total < min) { min = total; arg = q; }
                }
                next[p] = min + prog.own[k][p];
                from[p] = arg;
            }
            back.push(from);
            cost = next;
            prev = cands;
        }
        let bestCost = Infinity;
        let bestLast = -1;
        const close = prog.change[ring[n - 1]];
        for (const p of prev) {
            const total = cost[p] + (n > 1 ? close[p][start] : 0);
            if (total < bestCost) { bestCost = total; bestLast = p; }
        }
        const picks = new Array<number>(n);
        picks[ring[n - 1]] = bestLast;
        for (let j = n - 1; j >= 1; j--) picks[ring[j - 1]] = back[j - 1][picks[ring[j]]];
        results.push({ start, cost: bestCost, picks });
    }
    return results;
}

const allowedFor = (prog: Progression, pins: Record<number, number>) => (k: number) => {
    const pin = pins[prog.playable[k]];
    return pin !== undefined && pin >= 0 && pin < prog.sizes[k] ? [pin] : Array.from({ length: prog.sizes[k] }, (_, p) => p);
};

/**
 * The easiest loop through the progression: one position index per chord (-1 for a chord without
 * positions). `pins` fixes chords the player moved (chord index → position); the rest adapt to
 * them. The change from the last chord back to the first counts too: the wheel repeats.
 */
export function bestPath(chords: ProgressionChord[], prog: Progression, pins: Record<number, number> = {}): number[] {
    const path = chords.map(() => -1);
    if (!prog.playable.length) return path;
    // Start from a pinned chord if there is one: a single start instead of trying them all.
    const pinnedK = prog.playable.findIndex(i => pins[i] !== undefined);
    const results = solveFrom(prog, Math.max(0, pinnedK), allowedFor(prog, pins));
    const best = results.reduce((a, b) => (b.cost < a.cost ? b : a));
    prog.playable.forEach((i, k) => { path[i] = best.picks[k]; });
    return path;
}

/**
 * Every position of chord `index`, best first: how easy the whole loop is with that position
 * (the other chords adapting to it, the player's other moves kept). The arrows step through this.
 */
export function rankPositions(prog: Progression, index: number, pins: Record<number, number> = {}): number[] {
    const k = prog.playable.indexOf(index);
    if (k === -1) return [];
    const others = { ...pins };
    delete others[index];
    return solveFrom(prog, k, allowedFor(prog, others))
        .sort((a, b) => a.cost - b.cost || a.start - b.start)
        .map(r => r.start);
}

/** Where the hand sits for chord `index` at `position` (1 = open position), or null without positions. */
export function handAt(prog: Progression, index: number, position: number): number | null {
    const k = prog.playable.indexOf(index);
    return k === -1 || position < 0 ? null : prog.hands[k][position] ?? null;
}

/** Extra cost per fret away from the player's zone, past a fret of slack either way. */
const ZONE_WEIGHT = 0.5;


/**
 * The position of chord `index` that follows best from the chord before it in the loop, as that
 * one is now (its own ease plus the change into it), staying near `hand` if given. The chord after
 * it is not looked at: adapting one by one walks forward from the chord the player moved.
 */
export function bestFollowing(prog: Progression, index: number, path: number[], hand?: number): number {
    const k = prog.playable.indexOf(index);
    if (k === -1) return -1;
    const n = prog.playable.length;
    const kp = (k - 1 + n) % n;
    const from = path[prog.playable[kp]];
    let best = -1;
    let min = Infinity;
    for (let p = 0; p < prog.sizes[k]; p++) {
        let cost = prog.own[k][p] + (n > 1 && from >= 0 ? prog.change[kp][from][p] : 0);
        if (hand !== undefined) cost += ZONE_WEIGHT * Math.max(0, Math.abs(prog.hands[k][p] - hand) - 1);
        if (cost < min) { min = cost; best = p; }
    }
    return best;
}
