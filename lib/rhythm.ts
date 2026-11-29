// Rhythm evaluation: detected attacks against the notes the player should play
// (pure, no audio here). All times are seconds on the AudioContext clock;
// results are in milliseconds.
//
// Where the expected notes come from decides what the score means:
//  - metronome grid (PDF, free practice): every subdivision point, all optional,
//    so rests are fine and the score is "how well you sit on the grid";
//  - known pattern (speed tab): N notes per beat, all required, so skipping a
//    note counts as missed;
//  - Guitar Pro score: one note per beat of the score, legato notes optional.

export type Strictness = 'relaxed' | 'standard' | 'strict';
export const STRICTNESS_LEVELS: Strictness[] = ['relaxed', 'standard', 'strict'];

/** How close to the click a note must land, and the score a clean run needs. */
export const STRICTNESS: Record<Strictness, { toleranceMs: number; cleanPct: number }> = {
    relaxed: { toleranceMs: 45, cleanPct: 80 },
    standard: { toleranceMs: 35, cleanPct: 90 },
    strict: { toleranceMs: 25, cleanPct: 95 },
};

/** Fewer matched notes than this and a run says nothing useful. */
export const MIN_NOTES = 4;
/** A clean-run suggestion needs at least this many notes. */
export const MIN_NOTES_FOR_VERDICT = 8;
/** Furthest a note may land from its expected time and still count as that note (late/early, not missed + extra). */
export const MATCH_MAX_S = 0.15;
/** Expected notes closer than this are one attack (two voices, a chord split across beats). */
const SAME_NOTE_S = 0.008;
/**
 * A second attack this close to one already matched is the same note heard
 * twice (pick click then the string, a DI on high frets, string noise right
 * after), not an extra note: up to DOUBLE_SHARE of the gap between notes,
 * never more than DOUBLE_MAX_S. Below a third of the gap it can't be a real
 * next note anyway.
 */
const DOUBLE_SHARE = 0.35;
const DOUBLE_MAX_S = 0.09;

export interface ExpectedNote {
    /** When the attack should sound (AudioContext clock, input latency not included). */
    time: number;
    /**
     * false: matched when played, never "missed". For grid points (rests are
     * fine) and attacks the detector can't be sure to hear (hammer-ons, legato
     * slides, grace notes).
     */
    required: boolean;
    /** Caller's id to map results back (e.g. a score beat). */
    key?: number;
}

export type NoteStatus = 'hit' | 'early' | 'late' | 'missed';

export interface NoteResult {
    /** Expected time. */
    time: number;
    key?: number;
    required: boolean;
    status: NoteStatus;
    /** Positive = late, negative = early; null when missed. */
    offsetMs: number | null;
    /** Tolerance this note was judged with (narrower on fast passages). */
    toleranceMs: number;
}

export interface RhythmResult {
    /** Scored notes in time order: required ones in the played span (missed included) and optional ones that were played. */
    notes: NoteResult[];
    /** Required notes in the played span. */
    expected: number;
    /** Notes matched to an attack. */
    matched: number;
    /** Matched and within tolerance. */
    hit: number;
    early: number;
    late: number;
    missed: number;
    /** Attacks that weren't any expected note (double hits, noise, notes that aren't in the part). */
    extra: number;
    /** When those extra attacks sounded (latency removed), in time order. */
    extras: number[];
    /** Attacks taken as the same note heard twice (not counted as extra). */
    doubles: number;
    /** pct denominator: scored notes + extra attacks. */
    total: number;
    /** hit / total, 0–100. */
    pct: number;
    /** Average lean of matched notes: positive = dragging, negative = rushing. */
    meanOffsetMs: number;
    /** Standard deviation of the offsets. */
    spreadMs: number;
    /** Tolerance actually used (capped on very fast passages). */
    toleranceMs: number;
}

/** On a fast passage the tolerance can't swallow the gap between notes. */
export const toleranceFor = (toleranceMs: number, spacingS: number) =>
    Math.min(toleranceMs, spacingS * 1000 * 0.3);

function nearestIndex(times: number[], t: number): number {
    let lo = 0;
    let hi = times.length - 1;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (times[mid] < t) lo = mid + 1;
        else hi = mid;
    }
    if (lo > 0 && Math.abs(times[lo - 1] - t) <= Math.abs(times[lo] - t)) return lo - 1;
    return lo;
}

/** Sorted, with near-simultaneous notes merged (required wins). */
function normalize(expected: ExpectedNote[]): ExpectedNote[] {
    const sorted = [...expected].sort((a, b) => a.time - b.time);
    const out: ExpectedNote[] = [];
    for (const e of sorted) {
        const prev = out[out.length - 1];
        if (prev && e.time - prev.time < SAME_NOTE_S) {
            if (e.required && !prev.required) out[out.length - 1] = { ...e, time: prev.time };
        } else {
            out.push(e);
        }
    }
    return out;
}

export interface EvaluateOptions {
    /**
     * Expected notes before the first played one and after the last aren't
     * missed: the run is what the player actually played (starting a bar late
     * or stopping early is fine; gaps in the middle are not).
     */
    trimEdges?: boolean;
}

/**
 * Each attack, minus the measured input latency, goes to the nearest expected
 * note if it lands within half the gap to its neighbours (and MATCH_MAX_S).
 * Two attacks on one note keep the closer one and count the other as extra;
 * attacks between notes are extra; required notes nobody played are missed.
 */
export function evaluateRhythm(
    onsets: number[], expectedNotes: ExpectedNote[], latencyS: number, toleranceMs: number,
    { trimEdges = true }: EvaluateOptions = {},
): RhythmResult {
    const exp = normalize(expectedNotes);
    const n = exp.length;
    const times = exp.map(e => e.time);
    const gaps = times.map((t, i) => {
        const prev = i > 0 ? t - times[i - 1] : Infinity;
        const next = i < n - 1 ? times[i + 1] - t : Infinity;
        const min = Math.min(prev, next);
        // A lone note has no neighbour: give it a generous window.
        const own = Number.isFinite(min) ? min : MATCH_MAX_S * 2;
        return { prev: Number.isFinite(prev) ? prev : own, next: Number.isFinite(next) ? next : own, own };
    });
    const left = gaps.map(g => Math.min(MATCH_MAX_S, g.prev / 2));
    const right = gaps.map(g => Math.min(MATCH_MAX_S, g.next / 2));
    const tol = gaps.map(g => toleranceFor(toleranceMs, g.own));

    const best = new Array<number | null>(n).fill(null); // offset (s) of the attack kept for each note
    const strays: number[] = []; // times of attacks that are no note
    if (n > 0) {
        const spanStart = times[0] - left[0];
        const spanEnd = times[n - 1] + right[n - 1];
        for (const onset of onsets) {
            const t = onset - latencyS;
            if (t < spanStart || t > spanEnd) continue;
            const i = nearestIndex(times, t);
            const off = t - times[i];
            if (off < -left[i] || off > right[i]) { strays.push(t); continue; }
            const prev = best[i];
            if (prev === null) { best[i] = off; continue; }
            // The farther of the two attacks is the extra one.
            if (Math.abs(off) < Math.abs(prev)) { best[i] = off; strays.push(times[i] + prev); }
            else strays.push(t);
        }
    }

    let from = 0;
    let to = n - 1;
    if (trimEdges) {
        while (from < n && best[from] === null) from++;
        while (to >= 0 && best[to] === null) to--;
    }
    const lo = from <= to ? times[from] - left[from] : Infinity;
    const hi = from <= to ? times[to] + right[to] : -Infinity;
    // Strays right next to a matched attack are that note heard twice.
    const kept = best.flatMap((off, i) => (off === null ? [] : [times[i] + off])).sort((a, b) => a - b);
    let doubles = 0;
    const extras = (trimEdges ? strays.filter(t => t >= lo && t <= hi) : strays)
        .filter(t => {
            if (!kept.length) return true;
            const k = kept[nearestIndex(kept, t)];
            const gap = gaps[nearestIndex(times, t)].own;
            if (Math.abs(t - k) > Math.min(DOUBLE_MAX_S, gap * DOUBLE_SHARE)) return true;
            doubles++;
            return false;
        })
        .sort((a, b) => a - b);
    const extra = extras.length;

    const notes: NoteResult[] = [];
    let expected = 0;
    let minSpacing = Infinity;
    for (let i = from; i <= to; i++) {
        const e = exp[i];
        const off = best[i];
        if (e.required) expected++;
        if (off === null && !e.required) continue;
        const offsetMs = off === null ? null : off * 1000;
        const status: NoteStatus = offsetMs === null ? 'missed'
            : Math.abs(offsetMs) <= tol[i] ? 'hit' : offsetMs < 0 ? 'early' : 'late';
        notes.push({ time: e.time, key: e.key, required: e.required, status, offsetMs, toleranceMs: tol[i] });
        minSpacing = Math.min(minSpacing, gaps[i].own);
    }

    const offsets = notes.flatMap(nt => (nt.offsetMs === null ? [] : [nt.offsetMs]));
    const matched = offsets.length;
    const count = (s: NoteStatus) => notes.filter(nt => nt.status === s).length;
    const hit = count('hit');
    const total = notes.length + extra;
    const mean = matched ? offsets.reduce((s, o) => s + o, 0) / matched : 0;
    const variance = matched ? offsets.reduce((s, o) => s + (o - mean) ** 2, 0) / matched : 0;

    return {
        notes,
        expected,
        matched,
        hit,
        early: count('early'),
        late: count('late'),
        missed: count('missed'),
        extra,
        extras,
        doubles,
        total,
        pct: total ? Math.round((hit / total) * 100) : 0,
        meanOffsetMs: Math.round(mean),
        spreadMs: Math.round(Math.sqrt(variance)),
        toleranceMs: Math.round(Number.isFinite(minSpacing) ? toleranceFor(toleranceMs, minSpacing) : toleranceMs),
    };
}

/** Clean-run verdict for a tempo goal, or null when the run is too short to judge. */
export function rhythmVerdict(result: RhythmResult, strictness: Strictness): boolean | null {
    if (result.matched < MIN_NOTES_FOR_VERDICT) return null;
    return result.pct >= STRICTNESS[strictness].cleanPct;
}

// ── Expected notes from the metronome ───────────────────────────────────────

/** What rhythm evaluation needs from a metronome click (see useMetronome's click log). */
export interface GridClick {
    time: number;
    countIn: boolean;
    /** First click of a beat, and that beat's length. */
    onBeat: boolean;
    beatDur: number;
}

/** Every click (subdivisions included) up to `until`, all optional: rests are fine. */
export function gridNotes(clicks: GridClick[], until: number): ExpectedNote[] {
    return clicks
        .filter(c => !c.countIn && c.time <= until)
        .map(c => ({ time: c.time, required: false }));
}

/** A known pattern: `perBeat` notes evenly spread over every beat, all required. */
export function patternNotes(clicks: GridClick[], until: number, perBeat: number): ExpectedNote[] {
    const out: ExpectedNote[] = [];
    for (const c of clicks) {
        if (c.countIn || !c.onBeat) continue;
        for (let k = 0; k < perBeat; k++) {
            const time = c.time + (k * c.beatDur) / perBeat;
            if (time <= until) out.push({ time, required: true });
        }
    }
    return out;
}

// ── Guitar Pro sync, best fit ───────────────────────────────────────────────

/** Furthest the automatic Guitar Pro sync goes either way (ms). */
export const AUTO_SYNC_MAX_MS = 80;
/**
 * Share of the typical gap between notes the search may shift: beyond half a
 * gap every attack would line up with the neighbouring note instead.
 */
const AUTO_SYNC_GAP_SHARE = 0.4;

/**
 * Automatic Guitar Pro sync: the shift (ms, on top of `latencyMs`) that puts
 * the most notes of this pass on time; among equals, the one that centres
 * them best, then the smallest. Whatever the score's audio path adds is gone,
 * and so is a lean the player keeps the whole pass: what's left is how even
 * the playing was.
 */
export function bestSync(onsets: number[], expectedNotes: ExpectedNote[], latencyMs: number, toleranceMs: number): { syncMs: number; result: RhythmResult } {
    const times = normalize(expectedNotes).map(e => e.time);
    const gaps = times.slice(1).map((t, i) => (t - times[i]) * 1000).filter(g => g > SAME_NOTE_S * 1000);
    const range = Math.floor(Math.min(AUTO_SYNC_MAX_MS, gaps.length ? median(gaps) * AUTO_SYNC_GAP_SHARE : AUTO_SYNC_MAX_MS));
    let best: { syncMs: number; result: RhythmResult; score: number; spread: number } | null = null;
    for (let s = -range; s <= range; s++) {
        const result = evaluateRhythm(onsets, expectedNotes, (latencyMs + s) / 1000, toleranceMs);
        const score = result.total ? result.hit / result.total : 0;
        const spread = result.notes.reduce((sum, n) => (n.status === 'hit' ? sum + n.offsetMs! ** 2 : sum), 0) / Math.max(1, result.hit);
        const better = !best || score > best.score + 1e-9
            || (Math.abs(score - best.score) <= 1e-9 && (spread < best.spread - 1e-6
                || (Math.abs(spread - best.spread) <= 1e-6 && Math.abs(s) < Math.abs(best.syncMs))));
        if (better) best = { syncMs: s, result, score, spread };
    }
    return { syncMs: best!.syncMs, result: best!.result };
}

// ── Latency calibration ─────────────────────────────────────────────────────

export const CALIBRATION = {
    bpm: 90,
    countIn: 4,
    clicks: 12,
    /** Fewer clicks with a note than this and the calibration is rejected. */
    minHits: 8,
    /** A note belongs to the latency cluster if it lands this close to its centre. */
    inlierMs: 40,
    /** Above this spread (of the notes in the cluster) the figure isn't reliable. */
    maxSpreadMs: 30,
    /** Tighter than this is a machine, not a hand: the input is hearing the click itself. */
    clickLeakMs: 2,
};

export type CalibrationOutcome =
    | { ok: true; latencyMs: number; spreadMs: number; hits: number; extra: number }
    | {
        ok: false;
        /** tooFew: notes missing; irregular: notes too spread; hearsClick: the input picks up the metronome. */
        reason: 'tooFew' | 'irregular' | 'hearsClick';
        hits: number;
        /** Detections that weren't the note for any click (double triggers, noise, the click itself). */
        extra: number;
        spreadMs?: number;
    };

export const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Round-trip latency (output → player → input). Each click may have several
 * detections nearby (double triggers, string noise), so instead of trusting the
 * first one, look for the offset most clicks agree on, keep for each click the
 * detection closest to it, and take the median of those. The search window
 * leans late because the sound reaches the player and comes back after the
 * click is scheduled.
 */
export function computeCalibration(onsets: number[], clicks: number[], spacingS: number): CalibrationOutcome {
    const lo = -spacingS * 250;
    const hi = spacingS * 600;
    const candidates = clicks.map(click => onsets.map(t => (t - click) * 1000).filter(o => o >= lo && o <= hi));
    const inSpan = onsets.filter(t => t >= clicks[0] + lo / 1000 && t <= clicks[clicks.length - 1] + hi / 1000).length;
    const withNote = candidates.filter(c => c.length > 0).length;
    if (withNote < CALIBRATION.minHits) return { ok: false, reason: 'tooFew', hits: withNote, extra: Math.max(0, inSpan - withNote) };

    const nearestTo = (center: number) => candidates
        .map(c => c.reduce<number | null>((best, o) => (best === null || Math.abs(o - center) < Math.abs(best - center) ? o : best), null))
        .filter((o): o is number => o !== null && Math.abs(o - center) <= CALIBRATION.inlierMs);

    // Centre with the most clicks agreeing (ties: the tighter group), then refine on its members.
    let center = 0;
    let bestScore = -Infinity;
    for (const c of candidates.flat()) {
        const members = nearestTo(c);
        const score = members.length * 1000 - members.reduce((sum, o) => sum + Math.abs(o - c), 0);
        if (score > bestScore) { bestScore = score; center = c; }
    }
    center = median(nearestTo(center));
    const inliers = nearestTo(center);
    const extra = Math.max(0, inSpan - inliers.length);

    if (inliers.length < CALIBRATION.minHits) return { ok: false, reason: 'irregular', hits: inliers.length, extra };
    const latency = median(inliers);
    const spread = Math.round(Math.sqrt(inliers.reduce((sum, o) => sum + (o - latency) ** 2, 0) / inliers.length));
    if (spread > CALIBRATION.maxSpreadMs) return { ok: false, reason: 'irregular', hits: inliers.length, extra, spreadMs: spread };
    if (spread <= CALIBRATION.clickLeakMs) return { ok: false, reason: 'hearsClick', hits: inliers.length, extra };
    return { ok: true, latencyMs: Math.round(latency), spreadMs: spread, hits: inliers.length, extra };
}
