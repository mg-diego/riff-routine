// A practice coach: simple rules that can always be checked on a scored pass,
// each turned into one plain-language tip, most important first. Pure: the UI
// maps each tip id to a sentence.
import { isSingleTone, type NoteResult, type RhythmResult } from '@/lib/rhythm';
import { positionLeans } from '@/lib/rhythmInsights';

export type CoachTip =
    | { id: 'drift'; dir: 'late' | 'early'; fromMs: number; toMs: number }
    | { id: 'pattern'; position: number; dir: 'late' | 'early'; ms: number; position2?: number; dir2?: 'late' | 'early'; ms2?: number }
    | { id: 'strings'; crossPct: number; samePct: number }
    | { id: 'fast'; fastPct: number; restPct: number }
    | { id: 'section'; from: number; to: number; pct: number }
    | { id: 'wrongPitch'; note: number; heard: number | null }
    | { id: 'extras'; count: number }
    | { id: 'lean'; dir: 'late' | 'early'; ms: number }
    | { id: 'uneven'; ms: number }
    | { id: 'missed'; count: number }
    | { id: 'steady'; ms: number }
    | { id: 'tempoUp' }
    | { id: 'tempoDown' };

export interface CoachInput {
    result: RhythmResult;
    /** Tempo played (BPM), for patterns inside the beat. */
    bpm: number;
    /** Score passes: the string each note is played on (single notes). */
    stringOf?: (n: NoteResult) => number | null | undefined;
    /** Score passes: the weakest run of bars (0-based), if any. */
    weakest?: { from: number; to: number; pct: number } | null;
    /** The share a clean run needs. */
    cleanPct: number;
}

/** Each group needs this many notes for a comparison, and this gap in share on time (points). */
const MIN_GROUP = 6;
const MIN_PCT_GAP = 15;

const onTimePct = (ns: NoteResult[]) => (ns.length ? Math.round((100 * ns.filter(n => n.status === 'hit').length) / ns.length) : 0);
const meanOf = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

/** Tips, most important first (at most `max`); the tempo tip, if any, comes last. */
export function coachTips({ result: r, bpm, stringOf, weakest, cleanPct }: CoachInput, max = 3): CoachTip[] {
    const notes = [...r.notes].sort((a, b) => a.time - b.time);
    const timed = notes.filter(n => n.offsetMs !== null);
    const tol = meanOf(notes.map(n => n.toleranceMs)) || 35;
    const scored: { tip: CoachTip; weight: number }[] = [];
    const add = (tip: CoachTip, weight: number) => scored.push({ tip, weight });

    // Drifting: the last third of the pass sits clearly later (or earlier) than the first.
    let drift = false;
    if (timed.length >= 12) {
        const third = Math.floor(timed.length / 3);
        const first = meanOf(timed.slice(0, third).map(n => n.offsetMs!));
        const mid = meanOf(timed.slice(third, 2 * third).map(n => n.offsetMs!));
        const last = meanOf(timed.slice(2 * third).map(n => n.offsetMs!));
        const diff = last - first;
        const steadyWay = (diff > 0 && mid >= first - 5 && mid <= last + 5) || (diff < 0 && mid <= first + 5 && mid >= last - 5);
        if (Math.abs(diff) >= Math.max(30, 0.7 * tol) && steadyWay) {
            drift = true;
            add({ id: 'drift', dir: diff > 0 ? 'late' : 'early', fromMs: Math.round(first), toMs: Math.round(last) }, Math.abs(diff) / tol);
        }
    }

    // The same place in every beat slips (a sweep's turnaround, the last note of a group).
    const leans = positionLeans(r.notes, bpm);
    if (leans.length) {
        const [a, b] = leans;
        add({
            id: 'pattern', position: a.position, dir: a.meanMs > 0 ? 'late' : 'early', ms: a.meanMs,
            ...(b && { position2: b.position, dir2: b.meanMs > 0 ? 'late' as const : 'early' as const, ms2: b.meanMs }),
        }, (1.2 * Math.abs(a.meanMs)) / tol);
    }

    // String changes vs staying on the string (single notes with a known string).
    if (stringOf) {
        const cross: NoteResult[] = [];
        const same: NoteResult[] = [];
        let prev: number | null | undefined;
        for (const n of notes) {
            const s = stringOf(n);
            if (s != null && prev != null) (s === prev ? same : cross).push(n);
            prev = s;
        }
        const pc = onTimePct(cross);
        const ps = onTimePct(same);
        if (cross.length >= MIN_GROUP && same.length >= MIN_GROUP && ps - pc >= MIN_PCT_GAP) add({ id: 'strings', crossPct: pc, samePct: ps }, (ps - pc) / 25);
    }

    // Fast passages vs the rest (by the gap to the neighbouring notes).
    if (notes.length >= 2 * MIN_GROUP) {
        const gapOf = notes.map((n, i) => Math.min(i > 0 ? n.time - notes[i - 1].time : Infinity, i < notes.length - 1 ? notes[i + 1].time - n.time : Infinity));
        const sorted = gapOf.filter(Number.isFinite).sort((x, y) => x - y);
        const med = sorted[sorted.length >> 1];
        const fast = notes.filter((_, i) => gapOf[i] <= med * 0.7);
        const rest = notes.filter((_, i) => gapOf[i] >= med * 0.95);
        const pf = onTimePct(fast);
        const pr = onTimePct(rest);
        if (fast.length >= MIN_GROUP && rest.length >= MIN_GROUP && pr - pf >= MIN_PCT_GAP) add({ id: 'fast', fastPct: pf, restPct: pr }, (pr - pf) / 25);
    }

    // The weakest bars.
    if (weakest && weakest.pct < 70) add({ id: 'section', ...weakest }, (100 - weakest.pct) / 60);

    // One note that comes out wrong most of the time.
    const byPitch = new Map<number, { total: number; wrong: NoteResult[] }>();
    for (const n of notes) {
        const tones = n.pitch?.expected;
        if (!tones || !isSingleTone(tones)) continue;
        const g = byPitch.get(tones[0]) ?? { total: 0, wrong: [] };
        g.total++;
        if (n.status === 'wrong') g.wrong.push(n);
        byPitch.set(tones[0], g);
    }
    let worstPitch: { note: number; heard: number | null; count: number } | null = null;
    for (const [note, g] of byPitch) {
        if (g.wrong.length >= 2 && g.wrong.length / g.total >= 0.5 && (!worstPitch || g.wrong.length > worstPitch.count)) {
            const heard = g.wrong.map(n => n.pitch?.heard).find(h => h != null) ?? null;
            worstPitch = { note, heard, count: g.wrong.length };
        }
    }
    if (worstPitch) add({ id: 'wrongPitch', note: worstPitch.note, heard: worstPitch.heard }, worstPitch.count / 3);

    // Noise between the notes.
    if (r.extra >= 3 && r.extra >= 0.1 * notes.length) add({ id: 'extras', count: r.extra }, (5 * r.extra) / notes.length);

    // A constant lean (when it isn't a drift) or plain unevenness (when there's no clearer cause).
    if (!drift && Math.abs(r.meanOffsetMs) >= Math.max(15, 0.4 * tol)) {
        add({ id: 'lean', dir: r.meanOffsetMs > 0 ? 'late' : 'early', ms: r.meanOffsetMs }, Math.abs(r.meanOffsetMs) / tol);
    } else if (!drift && !leans.length && r.spreadMs >= 0.6 * tol) {
        add({ id: 'uneven', ms: r.spreadMs }, r.spreadMs / tol);
    }

    if (r.missed >= 3) add({ id: 'missed', count: r.missed }, (4 * r.missed) / notes.length);

    const tips = scored.sort((a, b) => b.weight - a.weight).map(s => s.tip);
    // Something that went well, when there isn't much to fix.
    if (tips.length < 2 && r.pct >= 70 && r.spreadMs <= 0.4 * tol && timed.length >= MIN_GROUP) tips.push({ id: 'steady', ms: r.spreadMs });
    const out = tips.slice(0, max);
    if (r.pct >= cleanPct) out.push({ id: 'tempoUp' });
    else if (r.pct < 60) out.push({ id: 'tempoDown' });
    return out.slice(0, max + 1);
}
