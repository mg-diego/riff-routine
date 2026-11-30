// Note probabilities for a recorded pass, from Basic Pitch (Spotify, Apache-2.0)
// running in a Web Worker, and the evidence per attack the evaluation uses.
// The model is only loaded the first time a pass is analysed.

export const MODEL_RATE = 22050;
/** Model frame hop (samples at MODEL_RATE): ~86 frames per second. */
const HOP = 256;
export const MODEL_FPS = MODEL_RATE / HOP;
/** First MIDI note of the model's 88 outputs (A0). */
export const MODEL_MIDI0 = 21;
export const MODEL_NOTES = 88;

export interface PitchFrames {
    /** Frames × 88 probabilities that each note is sounding. */
    frames: Float32Array;
    /** Frames × 88 probabilities that each note starts there. */
    onsets: Float32Array;
    n: number;
    /** tf.js backend that ran it (webgl, cpu…). */
    backend?: string;
}

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, (r: PitchFrames | null) => void>();
const progressFns = new Map<number, (share: number, backend?: string) => void>();

function getWorker(): Worker {
    if (!worker) {
        worker = new Worker(new URL('./pitchModel.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (e: MessageEvent<{ id: number; n?: number; frames?: Float32Array; onsets?: Float32Array; backend?: string; error?: string; progress?: number }>) => {
            const { id, n, frames, onsets, backend, error, progress } = e.data;
            if (progress !== undefined) { progressFns.get(id)?.(progress, backend); return; }
            progressFns.delete(id);
            const done = pending.get(id);
            pending.delete(id);
            if (error || !frames || !onsets || n === undefined) {
                if (error) console.warn('[pitchModel]', error);
                done?.(null);
            } else {
                done?.({ frames, onsets, n, backend });
            }
        };
        worker.onerror = (e) => {
            console.warn('[pitchModel] worker failed', e.message);
            pending.forEach(fn => fn(null));
            pending.clear();
            worker?.terminate();
            worker = null;
        };
    }
    return worker;
}

/** Runs the model on mono audio at MODEL_RATE; null if it can't run here. */
export function analysePitch(
    samples: Float32Array, onProgress?: (share: number, backend?: string) => void, backend?: 'wasm' | 'webgl' | 'cpu',
): Promise<PitchFrames | null> {
    if (typeof Worker === 'undefined') return Promise.resolve(null);
    return new Promise(resolve => {
        const id = ++seq;
        pending.set(id, resolve);
        if (onProgress) progressFns.set(id, onProgress);
        try {
            getWorker().postMessage({ id, samples, backend }, [samples.buffer]);
        } catch (e) {
            pending.delete(id);
            console.warn('[pitchModel]', e);
            resolve(null);
        }
    });
}

/** Chunks of audio (with their start on the input clock) → one mono buffer at MODEL_RATE, and its start time. */
export async function resampleChunks(
    chunks: { time: number; samples: Float32Array }[], sampleRate: number,
): Promise<{ samples: Float32Array; start: number } | null> {
    if (!chunks.length || typeof OfflineAudioContext === 'undefined') return null;
    const start = chunks[0].time;
    const last = chunks[chunks.length - 1];
    const length = Math.round((last.time - start) * sampleRate) + last.samples.length;
    if (length <= 0) return null;
    const raw = new Float32Array(length);
    // Placed by their timestamps, so a dropped block leaves silence instead of shifting what follows.
    for (const c of chunks) {
        const at = Math.round((c.time - start) * sampleRate);
        if (at >= 0 && at < length) raw.set(c.samples.subarray(0, Math.min(c.samples.length, length - at)), at);
    }
    const outLength = Math.ceil((length * MODEL_RATE) / sampleRate);
    const ctx = new OfflineAudioContext(1, outLength, MODEL_RATE);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    buffer.copyToChannel(raw, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
    const rendered = await ctx.startRendering();
    return { samples: rendered.getChannelData(0).slice(), start };
}

/**
 * A note start the model is sure of: its onset probability (any note) at a
 * local peak over ±PEAK_FRAMES, and peaks closer than MODEL_ONSET_MERGE_S are
 * one attack (the strongest). Measured on a real high-gain take (POD Go, one
 * note per click, 32 clicks): 0.8 finds 31/32 with 1 extra; 0.5 added 16–30
 * extras (a sustained distorted note keeps "restarting" for the model).
 */
const MODEL_ONSET_MIN = 0.8;
const PEAK_FRAMES = 2;
const MODEL_ONSET_MERGE_S = 0.09;
/** Model onsets closer than this to one the live detector heard are that same attack. */
const SAME_ATTACK_S = 0.05;
/** The model places note starts ~13 ms late (frame resolution ±12 ms; measured on synthetic guitar). */
export const MODEL_ONSET_LAG_S = 0.013;

/**
 * Attacks the model hears that the live detector missed: on a high-gain
 * preset the level barely moves at a pick attack, so the live detector (level
 * and band energy rises) misses most notes, while the model still sees them.
 * Note starts the model is sure of with no detected onset nearby; times on the
 * input clock.
 */
export function missedOnsets(pf: PitchFrames, audioStart: number, detected: number[]): number[] {
    const strength = new Float32Array(pf.n);
    for (let f = 0; f < pf.n; f++) {
        let m = 0;
        for (let p = 0; p < MODEL_NOTES; p++) m = Math.max(m, pf.onsets[f * MODEL_NOTES + p]);
        strength[f] = m;
    }
    const sorted = [...detected].sort((a, b) => a - b);
    const near = (t: number) => {
        let lo = 0;
        let hi = sorted.length - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < t) lo = mid + 1; else hi = mid; }
        return sorted.length > 0 && (Math.abs(sorted[lo] - t) < SAME_ATTACK_S || (lo > 0 && Math.abs(sorted[lo - 1] - t) < SAME_ATTACK_S));
    };
    const peaks: { t: number; v: number }[] = [];
    for (let f = 0; f < pf.n; f++) {
        const v = strength[f];
        if (v < MODEL_ONSET_MIN) continue;
        let peak = true;
        for (let g = Math.max(0, f - PEAK_FRAMES); g <= Math.min(pf.n - 1, f + PEAK_FRAMES); g++) {
            if (strength[g] > v || (strength[g] === v && g < f)) { peak = false; break; }
        }
        if (!peak) continue;
        const t = audioStart + f / MODEL_FPS - MODEL_ONSET_LAG_S;
        const last = peaks[peaks.length - 1];
        if (last && t - last.t < MODEL_ONSET_MERGE_S) { if (v > last.v) peaks[peaks.length - 1] = { t, v }; continue; }
        peaks.push({ t, v });
    }
    return peaks.map(p => p.t).filter(t => !near(t));
}

/** Frames looked at around an attack: onsets just around it, the note sounding right after (stopping before the next attack). */
const ONSET_BEFORE = 3;
const ONSET_AFTER = 4;
const SUSTAIN_FROM = 1;
const SUSTAIN_TO = 10;

/**
 * For each onset (seconds on the input clock), how strongly each of the 88
 * notes sounds right at that attack: max(onset probability around it, mean
 * sounding probability just after). null when the attack lies outside the
 * analysed audio.
 */
export function attackEvidence(pf: PitchFrames, audioStart: number, onsets: number[]): (Float32Array | null)[] {
    const frameOf = (t: number) => Math.round((t - audioStart) * MODEL_FPS);
    const sorted = onsets.map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t);
    const out: (Float32Array | null)[] = new Array(onsets.length).fill(null);
    sorted.forEach(({ t, i }, k) => {
        const f0 = frameOf(t);
        if (f0 < 0 || f0 >= pf.n) return;
        const next = k + 1 < sorted.length ? frameOf(sorted[k + 1].t) : Infinity;
        const s0 = f0 + SUSTAIN_FROM;
        const s1 = Math.min(pf.n - 1, f0 + SUSTAIN_TO, next - 1);
        const o0 = Math.max(0, f0 - ONSET_BEFORE);
        const o1 = Math.min(pf.n - 1, f0 + ONSET_AFTER, Math.max(f0, next - 1));
        const score = new Float32Array(MODEL_NOTES);
        for (let p = 0; p < MODEL_NOTES; p++) {
            let on = 0;
            for (let f = o0; f <= o1; f++) on = Math.max(on, pf.onsets[f * MODEL_NOTES + p]);
            let sum = 0;
            let cnt = 0;
            for (let f = s0; f <= s1; f++) { sum += pf.frames[f * MODEL_NOTES + p]; cnt++; }
            score[p] = Math.max(on, cnt ? sum / cnt : 0);
        }
        out[i] = score;
    });
    return out;
}
