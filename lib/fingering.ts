/**
 * Which finger presses each note of a chord shape, checked against what a hand can do. The chord
 * database's fingerings are often wrong (one finger on two frets, a barre over an open string), so
 * positions are validated here and re-fingered, or dropped when no hand could play them.
 *
 * Frets and fingers run low E → high E (database order); fret null = muted, 0 = open.
 */

type Fret = number | null;

const fretted = (frets: Fret[]) =>
    frets.flatMap((f, s) => (f !== null && f > 0 ? [{ s, f }] : []));

/** Whether a hand can press `frets` with `fingers` (1 index … 4 pinky, 0 = no finger). */
export function isPlayable(frets: Fret[], fingers: number[]): boolean {
    const notes = fretted(frets);
    const fretOf = new Map<number, number>();
    const strings = new Map<number, number[]>();
    for (const { s, f } of notes) {
        const finger = fingers[s];
        if (!(finger >= 1 && finger <= 4)) return false;
        // One finger, one fret.
        if (fretOf.has(finger) && fretOf.get(finger) !== f) return false;
        fretOf.set(finger, f);
        strings.set(finger, [...(strings.get(finger) ?? []), s]);
    }
    // A finger across several strings bars everything between them: nothing there may be open,
    // muted or lower. Only the index can bar under other fingers; any other finger bars flat (every
    // string it crosses on its own fret), as the ring does in the A shape.
    for (const [finger, ss] of strings) {
        if (ss.length < 2) continue;
        const b = fretOf.get(finger)!;
        for (let s = Math.min(...ss); s <= Math.max(...ss); s++) {
            const f = frets[s];
            if (f === null || f < b || (finger !== 1 && f !== b)) return false;
        }
    }
    // Fingers do not cross: a higher finger never sits on a lower fret, except the next finger one
    // fret back on a treble string (353434: ring on A5, pinky on high E4). Each step from one finger
    // to the next reaches at most two frets.
    const used = [...fretOf.keys()].sort((a, b) => a - b);
    for (let i = 0; i < used.length; i++) {
        for (let j = i + 1; j < used.length; j++) {
            const gap = fretOf.get(used[j])! - fretOf.get(used[i])!;
            if (gap > used[j] - used[i] + 1) return false;
            if (gap < 0) {
                const a = strings.get(used[i])!;
                const b = strings.get(used[j])!;
                const tuck = gap === -1 && used[j] === used[i] + 1 && a.length === 1 && b.length === 1 && b[0] > a[0];
                if (!tuck) return false;
            }
        }
    }
    return true;
}

/** How natural a valid fingering is (lower is better): fingers used, barres, one finger per fret. */
function awkwardness(frets: Fret[], fingers: number[]): number {
    const fretOf = new Map<number, number>();
    const count = new Map<number, number>();
    fretted(frets).forEach(({ s, f }) => {
        fretOf.set(fingers[s], f);
        count.set(fingers[s], (count.get(fingers[s]) ?? 0) + 1);
    });
    let cost = fretOf.size;
    count.forEach((n, finger) => {
        if (n < 2) return;
        cost += finger === 1 ? 0.5 : finger === 3 ? 1.5 : 2;
    });
    const base = Math.min(...fretOf.values());
    const first = Math.min(...fretOf.keys());
    fretOf.forEach((f, finger) => { cost += Math.abs(f - (base + finger - first)) * 0.3; });
    // The pinky sits on the treble side of the ring finger (353434: ring on A, pinky on high E).
    const stringOf = (finger: number) => frets.findIndex((f, s) => f !== null && f > 0 && fingers[s] === finger);
    if (count.get(3) === 1 && count.get(4) === 1 && stringOf(4) < stringOf(3)) cost += 0.25;
    return cost;
}

/** The most natural playable fingering of a shape, or null if no hand can play it. */
export function findFingering(frets: Fret[]): number[] | null {
    const notes = fretted(frets);
    const fingers = frets.map(() => 0);
    if (!notes.length) return fingers;
    let best: number[] | null = null;
    let bestCost = Infinity;
    const walk = (k: number) => {
        if (k === notes.length) {
            if (!isPlayable(frets, fingers)) return;
            const cost = awkwardness(frets, fingers);
            if (cost < bestCost) { bestCost = cost; best = [...fingers]; }
            return;
        }
        for (let finger = 1; finger <= 4; finger++) {
            fingers[notes[k].s] = finger;
            walk(k + 1);
        }
        fingers[notes[k].s] = 0;
    };
    walk(0);
    return best;
}

/**
 * The fingering to show and score for a shape: the most natural one a hand can play, keeping the
 * database's when it is as good (353434 comes with the pinky on A and the ring on the high E: the
 * usual ring-on-A wins). Null if the shape cannot be played as written.
 */
export function resolveFingering(frets: Fret[], candidates: number[][]): number[] | null {
    const best = findFingering(frets);
    if (!best) return null;
    const bestCost = awkwardness(frets, best);
    const given = candidates.find(fingers =>
        fingers.length === frets.length && isPlayable(frets, fingers) && awkwardness(frets, fingers) <= bestCost + 1e-9);
    return given ?? best;
}
