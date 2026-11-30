// Runs Spotify's Basic Pitch model (Apache-2.0) on a pass's audio, off the main thread.
// In: { id, samples, backend? } (mono, 22 050 Hz). Out: progress messages
// { id, progress, backend }, then { id, n, frames, onsets, backend } with
// n frames × 88 notes (A0–C8) of probabilities, or { id, error }.
//
// The windowing follows @spotify/basic-pitch's inference.ts (2 s windows, 30
// overlapping frames, half trimmed from each side) but is done here in plain
// JS: the library frames the audio with tf.signal.frame, which the WebAssembly
// backend can't run. Backend: WebAssembly (SIMD) by default — WebGL inside a
// worker shares the GPU with the page and stalled it in tests; the plain JS
// CPU backend is the fallback.

// Only what inference needs: the core, the graph-model loader and two backends.
import * as tf from '@tensorflow/tfjs-core';
import { loadGraphModel, type GraphModel } from '@tensorflow/tfjs-converter';
import '@tensorflow/tfjs-backend-cpu';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';

const NOTES = 88;
const FFT_HOP = 256;
const WINDOW = 22050 * 2 - FFT_HOP; // AUDIO_N_SAMPLES
const OVERLAP_FRAMES = 30;
const TRIM = OVERLAP_FRAMES / 2;
const OVERLAP = OVERLAP_FRAMES * FFT_HOP;
const HOP = WINDOW - OVERLAP;
const OUT = { frames: 'Identity_1', onsets: 'Identity_2' };

let model: Promise<GraphModel> | null = null;
let ready: Promise<string> | null = null;

async function init(preferred: string): Promise<string> {
    setWasmPaths(`${self.location.origin}/models/tfjs-wasm/`);
    for (const name of [preferred, 'wasm', 'cpu']) {
        try {
            if (await tf.setBackend(name)) { await tf.ready(); return name; }
        } catch { /* try the next one */ }
    }
    await tf.ready();
    return tf.getBackend();
}

self.onmessage = async (e: MessageEvent<{ id: number; samples: Float32Array; backend?: string }>) => {
    const { id, samples } = e.data;
    try {
        ready ??= init(e.data.backend ?? 'wasm');
        const backend = await ready;
        model ??= loadGraphModel(`${self.location.origin}/models/basic-pitch/model.json`);
        const net = await model;

        // Half an overlap of silence in front, so output frame 0 lines up with sample 0.
        const padded = new Float32Array(OVERLAP / 2 + samples.length);
        padded.set(samples, OVERLAP / 2);
        const windows = Math.max(1, Math.ceil(Math.max(0, padded.length - WINDOW) / HOP) + 1);
        const total = Math.floor(samples.length / FFT_HOP);
        const F = new Float32Array(total * NOTES);
        const O = new Float32Array(total * NOTES);
        let written = 0;
        const input = new Float32Array(WINDOW);
        for (let w = 0; w < windows && written < total; w++) {
            self.postMessage({ id, progress: w / windows, backend });
            input.fill(0);
            input.set(padded.subarray(w * HOP, Math.min(padded.length, w * HOP + WINDOW)));
            const [frames, onsets] = tf.tidy(() => {
                const out = net.execute(tf.tensor3d(input, [1, WINDOW, 1]), [OUT.frames, OUT.onsets]) as tf.Tensor3D[];
                const keep = (t: tf.Tensor3D) => tf.slice(t, [0, TRIM, 0], [1, t.shape[1] - 2 * TRIM, NOTES]);
                return [keep(out[0]), keep(out[1])];
            });
            const fd = await frames.data();
            const od = await onsets.data();
            frames.dispose();
            onsets.dispose();
            const rows = Math.min(fd.length / NOTES, total - written);
            F.set(fd.subarray(0, rows * NOTES), written * NOTES);
            O.set(od.subarray(0, rows * NOTES), written * NOTES);
            written += rows;
        }
        const n = written;
        const frames = F.slice(0, n * NOTES);
        const onsets = O.slice(0, n * NOTES);
        self.postMessage({ id, n, frames, onsets, backend }, { transfer: [frames.buffer, onsets.buffer] });
    } catch (err) {
        self.postMessage({ id, error: String(err) });
    }
};
