// Rhythm evaluation: detected attacks against the notes the player should play
// (pure, no audio here). All times are seconds on the AudioContext clock;
// results are in milliseconds.
//
// Where the expected notes come from decides what the score means:
//  - metronome grid (PDF, free practice): every subdivision point, all optional,
//    so rests are fine and the score is "how well you sit on the grid";
//  - known pattern (speed tab): N notes per beat, all required, so skipping a
//    note counts as missed;
//  - Guitar Pro score: one note per beat of the score, legato notes optional;
//    notes also carry their pitch(es), checked against what was heard.

export type Strictness = 'relaxed' | 'standard' | 'strict';
export const STRICTNESS_LEVELS: Strictness[] = ['relaxed', 'standard', 'strict'];

/**
 * How close to its time a note must land. The margin grows with the gap to
 * the neighbouring note (the longer the interval a player measures, the wider
 * their timing spreads, and landing exactly after a long note is harder):
 * baseMs + TOLERANCE_GAP_SHARE of the gap, but never less than relShare of the
 * gap (so a slow pulse isn't proportionally stricter than a fast one), up to
 * maxMs, and never more than FAST_SHARE of the gap (on fast runs it can't
 * swallow the next note).
 */
export interface Tolerance {
    baseMs: number;
    maxMs: number;
    /** Least margin as a share of the gap between notes (slow passages). */
    relShare: number;
}
export const TOLERANCE_GAP_SHARE = 0.05;
// 40 %: below half the gap (the next note's window), and enough room for the
// levels to differ on fast runs (at 30 % they all hit this cap and "relaxed" relaxed nothing).
const FAST_SHARE = 0.4;

/** Margin per strictness level, and the score a clean run needs. */
export const STRICTNESS: Record<Strictness, Tolerance & { cleanPct: number }> = {
    relaxed: { baseMs: 40, maxMs: 130, relShare: 0.13, cleanPct: 80 },
    standard: { baseMs: 35, maxMs: 100, relShare: 0.1, cleanPct: 90 },
    strict: { baseMs: 20, maxMs: 70, relShare: 0.07, cleanPct: 95 },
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

/**
 * Where a note is written inside its beat: `pos` 0–1 from the start of the
 * beat (0 = on the beat; as written, before any swing), and `beat`, an id
 * that changes from one beat to the next. From the score or the metronome,
 * never guessed from the timing: the beat profile groups notes by it.
 */
export interface BeatPlace {
    pos: number;
    beat: number;
}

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
    /** MIDI notes it should sound (one for a single note, several for a chord); absent = pitch not judged. */
    pitches?: number[];
    /** Its place inside the beat (absent: unknown, left out of the beat profile). */
    place?: BeatPlace;
}

/** 'wrong': played on time or not, but a different note (pitch checked). */
export type NoteStatus = 'hit' | 'early' | 'late' | 'missed' | 'wrong';

export interface NoteResult {
    /** Expected time. */
    time: number;
    key?: number;
    required: boolean;
    status: NoteStatus;
    /** Its place inside the beat, from the expected note. */
    place?: BeatPlace;
    /** Positive = late, negative = early; null when missed. */
    offsetMs: number | null;
    /** Tolerance this note was judged with (narrower on fast passages). */
    toleranceMs: number;
    /**
     * Pitch checked: the notes expected, the one heard (single notes, when it
     * could be named; MIDI in the score's terms) and the chord notes that
     * didn't sound.
     */
    pitch?: { expected: number[]; heard: number | null; missing: number[]; ok: boolean };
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
    /** Notes played but with the wrong pitch (status 'wrong'). */
    wrong: number;
    /** Notes whose pitch could be checked (expected pitch known and heard clearly). */
    pitchChecked: number;
    /** Played notes with an expected pitch (checked or not: a pitch the detector didn't make out). */
    pitchExpected: number;
    /** Whole semitones the guitar sounds away from the score (tuned down: −1), compensated. */
    transpose: number;
    /** pct denominator: scored notes + extra attacks. */
    total: number;
    /** hit / total, 0–100. */
    pct: number;
    /** Average lean of matched notes: positive = dragging, negative = rushing. */
    meanOffsetMs: number;
    /** Standard deviation of the offsets. */
    spreadMs: number;
    /** Tolerance on the tightest passage (each note has its own, see NoteResult). */
    toleranceMs: number;
}

/** Margin (ms) of a note `spacingS` from its nearest neighbour; a plain number is a fixed margin (still capped on fast runs). */
export function toleranceFor(tolerance: number | Tolerance, spacingS: number): number {
    const gapMs = spacingS * 1000;
    const own = typeof tolerance === 'number' ? tolerance
        : Math.min(tolerance.maxMs, Math.max(tolerance.baseMs + TOLERANCE_GAP_SHARE * gapMs, tolerance.relShare * gapMs));
    return Math.min(own, gapMs * FAST_SHARE);
}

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

/** Sorted, with near-simultaneous notes merged (required wins; their pitches together, like a chord). */
export function normalize(expected: ExpectedNote[]): ExpectedNote[] {
    const sorted = [...expected].sort((a, b) => a.time - b.time);
    const out: ExpectedNote[] = [];
    for (const e of sorted) {
        const prev = out[out.length - 1];
        if (prev && e.time - prev.time < SAME_NOTE_S) {
            const merged = e.required && !prev.required ? { ...e, time: prev.time } : prev;
            const tones = [...new Set([...(prev.pitches ?? []), ...(e.pitches ?? [])])].sort((a, b) => a - b);
            out[out.length - 1] = { ...merged, pitches: tones.length ? tones : undefined };
        } else {
            out.push(e);
        }
    }
    return out;
}

/** All the notes are the same pitch class (a single note, maybe doubled at the octave). */
export const isSingleTone = (tones: number[]) => tones.every(m => (m - tones[0]) % 12 === 0);

// ── Pitch ───────────────────────────────────────────────────────────────────

/**
 * Pitch check. A heard note is right within half a semitone of the expected
 * one, once the whole pass's tuning offset is removed (a guitar a few cents
 * off, or tuned down whole semitones). Octaves are folded: the detector can
 * jump an octave on a weak fundamental, and the player's mistakes are almost
 * never "same note, other octave".
 */
export const PITCH = {
    toleranceSemis: 0.5,
    /** A whole-semitone tuning offset needs this many checked notes agreeing on it... */
    transposeMinNotes: 8,
    /** ...and this share of them. */
    transposeShare: 0.6,
    transposeMax: 3,
};

/**
 * Pitch check from the note model's evidence (see lib/pitchModel): per note,
 * how strongly each of the 88 notes sounds right at its attack. A note (or its
 * octave) is there from okScore, or from okShareOfBest of the strongest one;
 * a single note is wrong when something else clearly sounds instead
 * (wrongScore). A chord is right when its note names average chordContrast
 * above the same number of strongest names outside it.
 */
const MODEL = { okScore: 0.25, okShareOfBest: 0.5, wrongScore: 0.4, chordContrast: 0.1, midi0: 21, notes: 88 };

export type ModelVerdict = { ok: boolean; heard: number | null; missing: number[] } | null;

export function judgeWithModel(items: { tones: number[]; score: Float32Array }[]): { verdicts: ModelVerdict[]; transpose: number } {
    const at = (score: Float32Array, m: number) => {
        const i = m - MODEL.midi0;
        return i >= 0 && i < MODEL.notes ? score[i] : 0;
    };
    const presence = (score: Float32Array, m: number) => Math.max(at(score, m), at(score, m - 12), at(score, m + 12));
    const best = (score: Float32Array) => {
        let b = 0;
        for (let i = 1; i < MODEL.notes; i++) if (score[i] > score[b]) b = i;
        return { midi: b + MODEL.midi0, val: score[b] };
    };
    // A whole-semitone tuning offset, from the single notes heard clearly.
    const shifts = items.flatMap(it => {
        if (!isSingleTone(it.tones)) return [];
        const b = best(it.score);
        return b.val >= MODEL.wrongScore ? [Math.round(foldOctave(b.midi - it.tones[0]))] : [];
    });
    const counts = new Map<number, number>();
    for (const d of shifts) counts.set(d, (counts.get(d) ?? 0) + 1);
    let mode = 0;
    let modeCount = counts.get(0) ?? 0;
    for (const [k, n] of counts) if (n > modeCount) { mode = k; modeCount = n; }
    const transpose = mode !== 0 && Math.abs(mode) <= PITCH.transposeMax && modeCount >= PITCH.transposeMinNotes
        && modeCount >= PITCH.transposeShare * shifts.length ? mode : 0;

    const verdicts = items.map(({ tones, score }): ModelVerdict => {
        const b = best(score);
        if (isSingleTone(tones)) {
            const pres = presence(score, tones[0] + transpose);
            if (pres >= MODEL.okScore || (b.val > 0 && pres >= MODEL.okShareOfBest * b.val)) return { ok: true, heard: tones[0], missing: [] };
            return b.val >= MODEL.wrongScore ? { ok: false, heard: b.midi - transpose, missing: [] } : null;
        }
        // A chord by note names (an F chord's three Fs count once): its names must stand out from the
        // strongest names that aren't in it (a strum lights up partials too, so presence alone fools it).
        const pc = new Array<number>(12).fill(0);
        for (let i = 0; i < MODEL.notes; i++) {
            const c = (((i + MODEL.midi0 - transpose) % 12) + 12) % 12;
            if (score[i] > pc[c]) pc[c] = score[i];
        }
        const want = [...new Set(tones.map(m => ((m % 12) + 12) % 12))];
        const others = pc.map((v, c) => (want.includes(c) ? -1 : v)).sort((a, b) => b - a).slice(0, want.length);
        const wantMean = want.reduce((sum, c) => sum + pc[c], 0) / want.length;
        const otherMean = others.reduce((sum, v) => sum + Math.max(0, v), 0) / others.length;
        const missing = want.filter(c => pc[c] < otherMean).map(c => tones.find(m => ((m % 12) + 12) % 12 === c)!);
        if (wantMean - otherMean >= MODEL.chordContrast) return { ok: true, heard: null, missing };
        return b.val >= MODEL.wrongScore ? { ok: false, heard: null, missing } : null;
    });
    return { verdicts, transpose };
}

/** Interval folded into one octave, −6 ≤ d < 6. */
export const foldOctave = (d: number) => d - 12 * Math.round(d / 12);

/** Verdict per candidate (heard vs expected MIDI) and the tuning offset found. */
function judgePitches(cands: { heard: number; expected: number }[]): { ok: boolean[]; heard: number[]; transpose: number } {
    const d = cands.map(c => foldOctave(c.heard - c.expected));
    const counts = new Map<number, number>();
    for (const v of d) counts.set(Math.round(v), (counts.get(Math.round(v)) ?? 0) + 1);
    let mode = 0;
    let modeCount = counts.get(0) ?? 0;
    for (const [k, n] of counts) if (n > modeCount) { mode = k; modeCount = n; }
    const transpose = mode !== 0 && Math.abs(mode) <= PITCH.transposeMax && modeCount >= PITCH.transposeMinNotes
        && modeCount >= PITCH.transposeShare * d.length ? mode : 0;
    // Fine offset (cents off) from the notes on the right semitone.
    const near = d.filter(v => Math.round(v) === transpose).map(v => v - transpose);
    const fine = near.length >= 3 ? Math.max(-PITCH.toleranceSemis, Math.min(PITCH.toleranceSemis, median(near))) : 0;
    return {
        ok: d.map(v => Math.abs(v - transpose - fine) <= PITCH.toleranceSemis),
        heard: cands.map(c => Math.round(c.heard - transpose - fine)),
        transpose,
    };
}

export interface EvaluateOptions {
    /**
     * Expected notes before the first played one and after the last aren't
     * missed: the run is what the player actually played (starting a bar late
     * or stopping early is fine; gaps in the middle are not).
     */
    trimEdges?: boolean;
    /** Pitch heard at each onset by the live detector (same order as `onsets`; MIDI float, null = unclear). */
    pitches?: (number | null)[];
    /** Note model evidence at each onset (88 scores, see lib/pitchModel); preferred over `pitches`, and judges chords. */
    pitchScores?: (Float32Array | null)[];
}

/**
 * Each attack, minus the measured input latency, goes to the nearest expected
 * note if it lands within half the gap to its neighbours (and MATCH_MAX_S).
 * Two attacks on one note keep the closer one and count the other as extra;
 * attacks between notes are extra; required notes nobody played are missed.
 */
export function evaluateRhythm(
    onsets: number[], expectedNotes: ExpectedNote[], latencyS: number, tolerance: number | Tolerance,
    { trimEdges = true, pitches, pitchScores }: EvaluateOptions = {},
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
    const tol = gaps.map(g => toleranceFor(tolerance, g.own));

    const best = new Array<number | null>(n).fill(null); // offset (s) of the attack kept for each note
    const bestOnset = new Array<number>(n).fill(-1); // index in `onsets` of that attack
    const strays: number[] = []; // times of attacks that are no note
    if (n > 0) {
        const spanStart = times[0] - left[0];
        const spanEnd = times[n - 1] + right[n - 1];
        onsets.forEach((onset, j) => {
            const t = onset - latencyS;
            if (t < spanStart || t > spanEnd) return;
            const i = nearestIndex(times, t);
            const off = t - times[i];
            if (off < -left[i] || off > right[i]) { strays.push(t); return; }
            const prev = best[i];
            if (prev === null) { best[i] = off; bestOnset[i] = j; return; }
            // The farther of the two attacks is the extra one.
            if (Math.abs(off) < Math.abs(prev)) { best[i] = off; bestOnset[i] = j; strays.push(times[i] + prev); }
            else strays.push(t);
        });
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
    const noteIndex: number[] = []; // exp index of each note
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
        notes.push({ time: e.time, key: e.key, required: e.required, status, offsetMs, toleranceMs: tol[i], ...(e.place && { place: e.place }) });
        noteIndex.push(i);
        minSpacing = Math.min(minSpacing, gaps[i].own);
    }

    // Pitch: played notes with a known expected pitch and a clear heard one.
    let transpose = 0;
    let pitchChecked = 0;
    let pitchExpected = 0;
    if (pitches || pitchScores) {
        const played = notes.flatMap((nt, k) => {
            const i = noteIndex[k];
            const tones = exp[i].pitches;
            return nt.offsetMs !== null && tones?.length ? [{ note: nt, tones, onset: bestOnset[i] }] : [];
        });
        pitchExpected = played.length;
        const set = (p: (typeof played)[number], ok: boolean, heard: number | null, missing: number[]) => {
            pitchChecked++;
            p.note.pitch = { expected: p.tones, heard, missing, ok };
            if (!ok) p.note.status = 'wrong';
        };
        // The note model first (it also judges chords)...
        const judged = new Set<(typeof played)[number]>();
        const withModel = pitchScores ? played.filter(p => p.onset >= 0 && pitchScores[p.onset]) : [];
        if (withModel.length) {
            const j = judgeWithModel(withModel.map(p => ({ tones: p.tones, score: pitchScores![p.onset]! })));
            transpose = j.transpose;
            withModel.forEach((p, k) => {
                const v = j.verdicts[k];
                if (!v) return;
                judged.add(p);
                set(p, v.ok, v.heard, v.missing);
            });
        }
        // ...then the live detector for single notes it couldn't settle.
        if (pitches) {
            const rest = played.filter(p => !judged.has(p) && isSingleTone(p.tones) && p.onset >= 0
                && pitches[p.onset] != null && Number.isFinite(pitches[p.onset]));
            if (rest.length) {
                const j = judgePitches(rest.map(p => ({ heard: pitches[p.onset]!, expected: p.tones[0] })));
                if (!withModel.length) transpose = j.transpose;
                rest.forEach((p, k) => set(p, j.ok[k], j.heard[k], []));
            }
        }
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
        wrong: count('wrong'),
        pitchChecked,
        pitchExpected,
        transpose,
        total,
        pct: total ? Math.round((hit / total) * 100) : 0,
        meanOffsetMs: Math.round(mean),
        spreadMs: Math.round(Math.sqrt(variance)),
        toleranceMs: Math.round(toleranceFor(tolerance, Number.isFinite(minSpacing) ? minSpacing : MATCH_MAX_S * 2)),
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
    const out: ExpectedNote[] = [];
    let beat = -1;
    let beatStart = 0;
    for (const c of clicks) {
        if (c.countIn || c.time > until) continue;
        if (c.onBeat || beat < 0) { beat++; beatStart = c.time; }
        const pos = c.beatDur > 0 ? Math.min(1, Math.max(0, (c.time - beatStart) / c.beatDur)) : 0;
        out.push({ time: c.time, required: false, place: { pos, beat } });
    }
    return out;
}

/** A known pattern: `perBeat` notes evenly spread over every beat, all required. */
export function patternNotes(clicks: GridClick[], until: number, perBeat: number): ExpectedNote[] {
    const out: ExpectedNote[] = [];
    let beat = 0;
    for (const c of clicks) {
        if (c.countIn || !c.onBeat) continue;
        for (let k = 0; k < perBeat; k++) {
            const time = c.time + (k * c.beatDur) / perBeat;
            if (time <= until) out.push({ time, required: true, place: { pos: k / perBeat, beat } });
        }
        beat++;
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
export function bestSync(
    onsets: number[], expectedNotes: ExpectedNote[], latencyMs: number, tolerance: number | Tolerance, options: EvaluateOptions = {},
): { syncMs: number; result: RhythmResult } {
    return bestSyncBy(expectedNotes, latencyMs, latencyS => evaluateRhythm(onsets, expectedNotes, latencyS, tolerance, options));
}

/** bestSync for any evaluation of the pass at a given total latency (seconds). */
export function bestSyncBy(
    expectedNotes: ExpectedNote[], latencyMs: number, evaluateAt: (latencyS: number) => RhythmResult,
): { syncMs: number; result: RhythmResult } {
    const times = normalize(expectedNotes).map(e => e.time);
    const gaps = times.slice(1).map((t, i) => (t - times[i]) * 1000).filter(g => g > SAME_NOTE_S * 1000);
    const range = Math.floor(Math.min(AUTO_SYNC_MAX_MS, gaps.length ? median(gaps) * AUTO_SYNC_GAP_SHARE : AUTO_SYNC_MAX_MS));
    let best: { syncMs: number; result: RhythmResult; score: number; spread: number } | null = null;
    for (let s = -range; s <= range; s++) {
        const result = evaluateAt((latencyMs + s) / 1000);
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
