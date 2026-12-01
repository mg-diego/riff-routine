// The audio of the last evaluated pass, kept in memory to hear it back with a click: the
// metronome's clicks, or the beats of the score as it played. Nothing is saved: a new pass
// (or leaving the page) replaces it.

import type { ClickKind, ScheduledClick } from '@/hooks/useMetronome';

/** Most audio kept per pass (the last minutes of a longer run): ~11.5 MB per minute at 48 kHz. */
export const MAX_TAKE_S = 300;
/**
 * Playback level of the guitar: the RMS of the loud parts (LOUD_SHARE of the
 * windows are quieter) brought to TARGET_RMS (about -24 dBFS), so a heavily
 * distorted take and a clean one sound alike next to the clicks. Normalising
 * the peak didn't: distortion is so compressed that the same peak is far louder.
 */
const TARGET_RMS = 0.063;
const RMS_WINDOW = 2048;
const LOUD_SHARE = 0.9;
/** Never above this peak (a clean, spiky take), nor more boost than MAX_GAIN (a near-silent one into hiss). */
const MAX_PEAK = 0.9;
const MAX_GAIN = 30;
/** Clicking a note plays from this long before it. */
export const PREROLL_S = 1;

type Chunk = { time: number; samples: Float32Array };

export interface Take {
    /** The pass it belongs to (RhythmPass id). */
    id: number;
    /** Contiguous audio from the input, in capture order. */
    chunks: Float32Array[];
    length: number;
    sampleRate: number;
    /** AudioContext time of the first sample. */
    start: number;
    /** Clicks to replay it with (metronome: the ones that sounded, count-in included; score: its beats). */
    clicks: { time: number; kind: ClickKind }[];
    /** When the run stopped (AudioContext time). */
    end: number;
    /** Playback gain of the guitar (loudness-normalised). */
    gain: number;
}

/** Gain that brings the take's loud parts to TARGET_RMS (see above). */
function loudnessGain(chunks: Chunk[]): number {
    const windows: number[] = [];
    let peak = 0;
    let sum = 0;
    let n = 0;
    for (const c of chunks) {
        const x = c.samples;
        for (let i = 0; i < x.length; i++) {
            const v = x[i];
            sum += v * v;
            if (v > peak) peak = v; else if (-v > peak) peak = -v;
            if (++n === RMS_WINDOW) { windows.push(Math.sqrt(sum / n)); sum = 0; n = 0; }
        }
    }
    if (n > 0) windows.push(Math.sqrt(sum / n));
    if (peak <= 0 || !windows.length) return 1;
    windows.sort((a, b) => a - b);
    const loud = windows[Math.min(windows.length - 1, Math.floor(windows.length * LOUD_SHARE))];
    return Math.min(MAX_GAIN, MAX_PEAK / peak, loud > 0 ? TARGET_RMS / loud : MAX_GAIN);
}

/** Collects the captured audio of a run, keeping only the last MAX_TAKE_S. */
export class TakeRecorder {
    private chunks: Chunk[] = [];
    private length = 0;

    reset() {
        this.chunks = [];
        this.length = 0;
    }

    push(chunk: Chunk, sampleRate: number) {
        this.chunks.push(chunk);
        this.length += chunk.samples.length;
        const max = MAX_TAKE_S * sampleRate;
        while (this.length - this.chunks[0].samples.length >= max) this.length -= this.chunks.shift()!.samples.length;
    }

    /** The take of the metronome run that just stopped (null when nothing was captured); the recorder is emptied. */
    finish(id: number, sampleRate: number, clicks: ScheduledClick[], end: number): Take | null {
        const chunks = this.chunks;
        this.reset();
        return makeTake(id, chunks, sampleRate, clicks.map(c => ({
            time: c.time,
            kind: c.kind ?? (c.countIn ? 'count' : c.onBeat ? 'beat' : 'sub'),
        })), end);
    }
}

/** A take from contiguous captured chunks (null when there are none). */
export function makeTake(id: number, chunks: Chunk[], sampleRate: number, clicks: Take['clicks'], end: number): Take | null {
    if (!chunks.length) return null;
    const length = chunks.reduce((sum, c) => sum + c.samples.length, 0);
    return {
        id, length, sampleRate, end,
        chunks: chunks.map(c => c.samples),
        start: chunks[0].time,
        clicks: clicks.filter(c => c.time <= end).sort((a, b) => a.time - b.time),
        gain: loudnessGain(chunks),
    };
}

/**
 * The playback timeline, in seconds from `origin` (the first click). The input
 * hears a note `latencyS` after it is played (the calibrated round trip, plus the
 * Guitar Pro sync on score passes), so the audio is moved that much earlier to sit
 * against the clicks as it did.
 */
export function takeTimeline(take: Take, latencyS: number) {
    const origin = take.clicks[0]?.time ?? take.start;
    /** Where the first sample goes on the timeline. */
    const audioAt = take.start - latencyS - origin;
    const audioEnd = audioAt + take.length / take.sampleRate;
    return { origin, audioAt, duration: Math.max(take.end - origin, audioEnd) };
}

export function takeBuffer(ctx: BaseAudioContext, take: Take): AudioBuffer {
    const buffer = ctx.createBuffer(1, take.length, take.sampleRate);
    let offset = 0;
    for (const c of take.chunks) {
        buffer.copyToChannel(c as Float32Array<ArrayBuffer>, 0, offset);
        offset += c.length;
    }
    return buffer;
}

/** m:ss */
export const formatTakeTime = (s: number) => {
    const total = Math.max(0, Math.floor(s));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
