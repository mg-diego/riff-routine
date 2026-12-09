// Works out guitar positions for a chord the database lacks (Bb7#11, Cm7b9…): every shape in
// standard tuning that holds the chord's required notes with the right bass, fits four fingers
// (a barre counts as one) within four frets, and is easy enough to strum. The easiest ones are
// kept, in the database's format so the panels draw and play them like any other.
import { toPositionData, type RawChordPosition } from './chordVoicing';
import type { ChordTone } from './chordSymbols';
import { positionCost } from './voiceLeading';

const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64]; // low E → high E, the database's order
/** Lowest fret of the four-fret windows tried (frets 1–4 … 12–15). */
const LAST_WINDOW = 12;
const MAX_RESULTS = 24;

type Fret = number | null; // null = muted

/** Finger per string (0 = open or muted), or null if four fingers and one barre can't hold it. */
function fingering(frets: Fret[]): number[] | null {
    const fretted = frets
        .map((f, s) => ({ s, f }))
        .filter((n): n is { s: number; f: number } => n.f !== null && n.f > 0);
    const fingers = frets.map(() => 0);
    if (!fretted.length) return fingers;
    // Lower frets take lower fingers; on one fret the lower string goes first.
    const order = [...fretted].sort((a, b) => a.f - b.f || a.s - b.s);
    if (order.length <= 4) {
        order.forEach((n, i) => { fingers[n.s] = i + 1; });
        return fingers;
    }
    // Five or six fretted notes: the index bars the lowest fret from its lowest string up to the
    // top sounding string. Nothing under it may be open or muted (it would sound the barred fret).
    const min = order[0].f;
    const barreFrom = Math.min(...fretted.filter(n => n.f === min).map(n => n.s));
    const topString = Math.max(...frets.map((f, s) => (f === null ? -1 : s)));
    for (let s = barreFrom; s <= topString; s++) {
        const f = frets[s];
        if (f === null || f < min) return null;
    }
    const rest = order.filter(n => n.f > min);
    if (rest.length > 3) return null;
    fretted.filter(n => n.f === min && n.s >= barreFrom).forEach(n => { fingers[n.s] = 1; });
    rest.forEach((n, i) => { fingers[n.s] = i + 2; });
    return fingers;
}

/**
 * Positions for a chord given as tones above `rootPc`, with `bassPc` as the lowest note (the root,
 * or a slash chord's bass). Easiest first; empty if no shape holds the required notes.
 */
export function generateVoicings(rootPc: number, bassPc: number, tones: ChordTone[]): RawChordPosition[] {
    const allowed = new Set(tones.map(t => (rootPc + t.pc) % 12));
    allowed.add(bassPc);
    const required = [...new Set([...tones.filter(t => t.required).map(t => (rootPc + t.pc) % 12), bassPc])];
    // Four strings at least (a triad doubles a note): thinner shapes sound poor strummed.
    const minStrings = required.length <= 2 ? 2 : 4;

    const found = new Map<string, RawChordPosition>();
    const frets: Fret[] = new Array(6).fill(null);

    const consider = () => {
        const sounding = frets.filter(f => f !== null).length;
        if (sounding < minStrings) return;
        const first = frets.findIndex(f => f !== null);
        const pcs = new Set(frets.map((f, s) => (f === null ? -1 : (OPEN_STRING_MIDI[s] + f) % 12)));
        if (!required.every(pc => pcs.has(pc))) return;
        const last = frets.length - 1 - [...frets].reverse().findIndex(f => f !== null);
        const innerMutes = frets.slice(first, last + 1).filter(f => f === null).length;
        if (innerMutes > 1) return;
        const fingers = fingering(frets);
        if (!fingers) return;
        const key = frets.map(f => (f === null ? 'x' : f)).join('.');
        if (found.has(key)) return;
        found.set(key, {
            positions: frets.map(f => (f === null ? 'x' : String(f))),
            fingerings: [fingers.map(String)],
        });
    };

    // String by string, low to high, each muted or on a chord note inside the window (or open).
    const walk = (s: number, lo: number, hi: number, bassSet: boolean) => {
        if (s === 6) { consider(); return; }
        frets[s] = null;
        walk(s + 1, lo, hi, bassSet);
        // Open strings near the nut; higher up only as the bass (x07550), not ringing between fretted notes.
        const options = lo <= 3 || !bassSet ? [0] : [];
        for (let f = lo; f <= hi; f++) options.push(f);
        for (const f of options) {
            const pc = (OPEN_STRING_MIDI[s] + f) % 12;
            if (!allowed.has(pc)) continue;
            // The lowest sounding string must play the bass.
            if (!bassSet && pc !== bassPc) continue;
            frets[s] = f;
            walk(s + 1, lo, hi, true);
        }
        frets[s] = null;
    };

    for (let lo = 1; lo <= LAST_WINDOW; lo++) walk(0, lo, lo + 3, false);

    return [...found.values()]
        .map(raw => ({ raw, data: toPositionData(raw) }))
        .filter(r => !r.data.unplayable)
        .map(r => ({ raw: r.raw, cost: positionCost(r.data, bassPc) }))
        .sort((a, b) => a.cost - b.cost)
        .slice(0, MAX_RESULTS)
        .map(r => r.raw);
}
