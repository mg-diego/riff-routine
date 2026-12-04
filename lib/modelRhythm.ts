// Score passes judged from the note model, note by note: for each expected
// note, look in its own window for that note starting (the model's onset
// probability for its pitch, or an octave of it). Nothing is detected blindly
// first, so a high-gain signal whose level never moves (pick attacks invisible
// to the live detector) is judged as well as a clean one. The live detector
// only sharpens the timing when it heard the same attack.
import {
    MATCH_MAX_S, PITCH, foldOctave, isSingleTone, judgeWithModel, normalize, toleranceFor,
    type ExpectedNote, type NoteResult, type NoteStatus, type RhythmResult, type Tolerance,
} from '@/lib/rhythm';
import { attackEvidence, MODEL_FPS, MODEL_MIDI0, MODEL_NOTES, MODEL_ONSET_LAG_S, type PitchFrames } from '@/lib/pitchModel';

/** The expected note's own onset probability at its peak, to count as played... */
const NOTE_ONSET_MIN = 0.3;
/** ...and as a share of the strongest onset in the window (else something else started there). */
const NOTE_SHARE_OF_BEST = 0.5;
/** Another note starting this strongly in the window: played, but a different note. */
const OTHER_ONSET_MIN = 0.5;
/** Attacks counted as extra: onsets this strong (any note) that belong to no expected note, merged within EXTRA_MERGE_S. */
const EXTRA_ONSET_MIN = 0.8;
const EXTRA_MERGE_S = 0.09;
/** A live-detector onset this close to the model's is the same attack, timed more precisely. */
const LIVE_SNAP_S = 0.03;

export interface ModelPass {
    frames: PitchFrames;
    /** Input-clock time of the analysed audio's first sample. */
    start: number;
    /** Live-detector onsets (input clock), to sharpen the timing. */
    onsets: number[];
}

/** Strongest onset probability of any note, per frame (cached per analysis). */
const anyOnsetCache = new WeakMap<PitchFrames, Float32Array>();
function anyOnset(pf: PitchFrames): Float32Array {
    let a = anyOnsetCache.get(pf);
    if (!a) {
        a = new Float32Array(pf.n);
        for (let f = 0; f < pf.n; f++) {
            let m = 0;
            for (let p = 0; p < MODEL_NOTES; p++) m = Math.max(m, pf.onsets[f * MODEL_NOTES + p]);
            a[f] = m;
        }
        anyOnsetCache.set(pf, a);
    }
    return a;
}

/** Onset probability of a pitch (or its octaves) at a frame. */
function toneOnset(pf: PitchFrames, f: number, tones: number[]): number {
    let m = 0;
    for (const t of tones) {
        for (const o of [t - 12, t, t + 12]) {
            const p = o - MODEL_MIDI0;
            if (p >= 0 && p < MODEL_NOTES) m = Math.max(m, pf.onsets[f * MODEL_NOTES + p]);
        }
    }
    return m;
}

/** Peak (frame, value) of a per-frame score over [f0, f1]. */
function peakIn(f0: number, f1: number, at: (f: number) => number): { f: number; v: number } {
    let best = { f: -1, v: 0 };
    for (let f = Math.max(0, f0); f <= f1; f++) {
        const v = at(f);
        if (v > best.v) best = { f, v };
    }
    return best;
}

/**
 * Same result shape as evaluateRhythm (the UI doesn't change), from the model.
 * `latencyS`: calibrated round trip + Guitar Pro sync, as in evaluateRhythm.
 */
export function evaluateWithModel(
    expectedNotes: ExpectedNote[], pass: ModelPass, latencyS: number, tolerance: number | Tolerance,
): RhythmResult {
    const { frames: pf, start, onsets } = pass;
    const exp = normalize(expectedNotes);
    const n = exp.length;
    const times = exp.map(e => e.time);
    const any = anyOnset(pf);
    const frameOf = (audioT: number) => Math.round((audioT - start + MODEL_ONSET_LAG_S) * MODEL_FPS);
    const timeOf = (f: number) => start + f / MODEL_FPS - MODEL_ONSET_LAG_S;
    const live = [...onsets].sort((a, b) => a - b);
    const snap = (t: number) => {
        let best = t;
        let bd = LIVE_SNAP_S;
        for (const o of live) { const d = Math.abs(o - t); if (d < bd) { bd = d; best = o; } if (o > t + LIVE_SNAP_S) break; }
        return best;
    };

    // Each note's window: half the gap to its neighbours, at most MATCH_MAX_S (as evaluateRhythm).
    const own = times.map((t, i) => {
        const prev = i > 0 ? t - times[i - 1] : Infinity;
        const next = i < n - 1 ? times[i + 1] - t : Infinity;
        const m = Math.min(prev, next);
        return { prev, next, own: Number.isFinite(m) ? m : MATCH_MAX_S * 2 };
    });
    const left = own.map(g => Math.min(MATCH_MAX_S, (Number.isFinite(g.prev) ? g.prev : g.own) / 2));
    const right = own.map(g => Math.min(MATCH_MAX_S, (Number.isFinite(g.next) ? g.next : g.own) / 2));
    const tol = own.map(g => toleranceFor(tolerance, g.own));

    // Find each note: its own pitch starting (`own`), else another note (`heard`: the strongest one starting), else
    // (unpitched notes) any attack. `shift` moves every expected pitch (a guitar tuned a few semitones away).
    type Found = { t: number; own: boolean; heard: number | null } | null;
    const strongestAt = (f: number) => {
        let b = 0;
        for (let p = 1; p < MODEL_NOTES; p++) if (pf.onsets[f * MODEL_NOTES + p] > pf.onsets[f * MODEL_NOTES + b]) b = p;
        return b + MODEL_MIDI0;
    };
    const findAll = (shift: number) => exp.map((e, i): Found => {
        const a = e.time + latencyS;
        const f0 = frameOf(a - left[i]);
        const f1 = Math.min(pf.n - 1, frameOf(a + right[i]));
        if (f1 < 0 || f0 >= pf.n) return null;
        const best = peakIn(f0, f1, f => any[f]);
        if (e.pitches?.length) {
            const tones = e.pitches.map(m => m + shift);
            const mine = peakIn(f0, f1, f => toneOnset(pf, f, tones));
            if (mine.v >= NOTE_ONSET_MIN && mine.v >= NOTE_SHARE_OF_BEST * best.v) return { t: snap(timeOf(mine.f)), own: true, heard: null };
            if (best.v >= OTHER_ONSET_MIN) return { t: snap(timeOf(best.f)), own: false, heard: strongestAt(best.f) - shift };
            return null;
        }
        if (best.v >= OTHER_ONSET_MIN) return { t: snap(timeOf(best.f)), own: true, heard: null };
        const heard = live.find(o => o >= a - left[i] && o <= a + right[i]);
        return heard !== undefined ? { t: heard, own: true, heard: null } : null;
    });
    let found = findAll(0);
    // Tuned differently: most single notes found as "another note", all shifted the same → search again with that shift.
    let transpose = 0;
    {
        const singles = exp.map((e, i) => ({ e, f: found[i] })).filter(x => x.f && x.e.pitches?.length && isSingleTone(x.e.pitches));
        const shifts = singles.filter(x => !x.f!.own && x.f!.heard !== null).map(x => Math.round(foldOctave(x.f!.heard! - x.e.pitches![0])));
        const counts = new Map<number, number>();
        for (const d of shifts) counts.set(d, (counts.get(d) ?? 0) + 1);
        let mode = 0;
        let modeCount = 0;
        for (const [k, c] of counts) if (k !== 0 && c > modeCount) { mode = k; modeCount = c; }
        if (mode !== 0 && Math.abs(mode) <= PITCH.transposeMax && modeCount >= PITCH.transposeMinNotes
            && modeCount >= PITCH.transposeShare * singles.length) {
            transpose = mode;
            found = findAll(mode);
        }
    }

    let from = 0;
    let to = n - 1;
    while (from < n && !found[from]) from++;
    while (to >= 0 && !found[to]) to--;

    const notes: NoteResult[] = [];
    const chords: { note: NoteResult; tones: number[]; t: number }[] = [];
    let pitchChecked = 0;
    let pitchExpected = 0;
    let expected = 0;
    let minSpacing = Infinity;
    for (let i = from; i <= to; i++) {
        const e = exp[i];
        const hit = found[i];
        if (e.required) expected++;
        if (!hit && !e.required) continue;
        const offsetMs = hit ? (hit.t - latencyS - e.time) * 1000 : null;
        const status: NoteStatus = offsetMs === null ? 'missed'
            : Math.abs(offsetMs) <= tol[i] ? 'hit' : offsetMs < 0 ? 'early' : 'late';
        const note: NoteResult = { time: e.time, key: e.key, required: e.required, status, offsetMs, toleranceMs: tol[i], ...(e.place && { place: e.place }) };
        notes.push(note);
        if (hit && e.pitches?.length) {
            pitchExpected++;
            if (isSingleTone(e.pitches)) {
                // A single note: its own start found = right; another note's = wrong.
                pitchChecked++;
                note.pitch = { expected: e.pitches, heard: hit.own ? e.pitches[0] : hit.heard, missing: [], ok: hit.own };
                if (!hit.own) note.status = 'wrong';
            } else {
                chords.push({ note, tones: e.pitches, t: hit.t });
            }
        }
        minSpacing = Math.min(minSpacing, own[i].own);
    }

    // Chords: their note names must stand out at the attack (same rule as with the live detector), in the tuning found.
    if (chords.length) {
        const evidence = attackEvidence(pf, start, chords.map(j => j.t));
        const items = chords.map((j, k) => ({ j: { ...j, tones: j.tones.map(m => m + transpose) }, note: j.note, tones: j.tones, score: evidence[k] }))
            .filter(x => x.score);
        const v = judgeWithModel(items.map(x => ({ tones: x.j.tones, score: x.score! })));
        items.forEach((x, k) => {
            const verdict = v.verdicts[k];
            if (!verdict) return;
            pitchChecked++;
            x.note.pitch = { expected: x.tones, heard: null, missing: verdict.missing.map(m => m - transpose), ok: verdict.ok };
            if (!verdict.ok) x.note.status = 'wrong';
        });
    }

    // Extra attacks: strong starts that are none of the notes, inside the played span.
    const playedTimes = found.flatMap(h => (h ? [h.t] : [])).sort((a, b) => a - b);
    const lo = from <= to ? times[from] + latencyS - left[from] : Infinity;
    const hi = from <= to ? times[to] + latencyS + right[to] : -Infinity;
    const extras: number[] = [];
    let lastExtra = -Infinity;
    for (let f = Math.max(1, frameOf(lo)); f < Math.min(pf.n - 1, frameOf(hi)); f++) {
        const v = any[f];
        if (v < EXTRA_ONSET_MIN || v < any[f - 1] || v < any[f + 1]) continue;
        const t = timeOf(f);
        if (t - lastExtra < EXTRA_MERGE_S) continue;
        const near = playedTimes.some(p => Math.abs(p - t) < Math.max(EXTRA_MERGE_S, 0.06));
        lastExtra = t;
        if (!near) extras.push(t - latencyS);
    }

    const offsets = notes.flatMap(nt => (nt.offsetMs === null ? [] : [nt.offsetMs]));
    const count = (s: NoteStatus) => notes.filter(nt => nt.status === s).length;
    const hit = count('hit');
    const total = notes.length + extras.length;
    const mean = offsets.length ? offsets.reduce((s, o) => s + o, 0) / offsets.length : 0;
    const variance = offsets.length ? offsets.reduce((s, o) => s + (o - mean) ** 2, 0) / offsets.length : 0;
    return {
        notes,
        expected,
        matched: offsets.length,
        hit,
        early: count('early'),
        late: count('late'),
        missed: count('missed'),
        extra: extras.length,
        extras,
        doubles: 0,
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

