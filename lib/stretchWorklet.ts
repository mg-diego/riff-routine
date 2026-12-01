// Time-stretch + pitch-shift player that runs on the audio thread, for practising over a
// recording: slow it down without changing the pitch, change the pitch without changing
// the speed, loop A–B. Loaded from a Blob URL like the onset detector (lib/onsetWorklet.ts).
//
// The whole decoded song is handed to the worklet, so it reads the source at random:
//  1. WSOLA (as in SoundTouch): the output is built from short sequences of the source
//     (40–90 ms, longer when slower) that overlap by 8 ms. Each next sequence starts
//     where the tempo says, give or take a seek window (15–20 ms) in which the start that
//     best lines up with the end of the previous one wins (cross-correlation on a half-rate
//     mono mix), so the crossfade joins waveforms in phase. Stretch ratio = tempo / pitch.
//  2. A 4-point Hermite resampler reads that stream `pitch` samples per output sample:
//     pitch up/down by the ratio, and the tempo back to `tempo`.
// At ratio 1 the sequences are taken back to back (no search), which reproduces the
// source exactly. Loops end exactly at B (8 ms fade-out, optional silence, 8 ms fade-in
// from A). Play, pause and seek fade over 4 ms so nothing clicks.

export const STRETCH_PROCESSOR = 'riff-stretch-player';

export type ChannelMode = 'stereo' | 'left' | 'right' | 'mono' | 'removeCenter';
export const CHANNEL_MODES: ChannelMode[] = ['stereo', 'left', 'right', 'mono', 'removeCenter'];

export interface StretchParams {
    /** Output speed (1 = original). */
    tempo: number;
    /** Pitch ratio (2^(semitones/12)). */
    pitch: number;
    loop: { on: boolean; a: number; b: number };
    /** Silence before each repeat of the loop (seconds). */
    gap: number;
    channelMode: ChannelMode;
}

export type StretchCommand =
    | { type: 'load'; channels: Float32Array[] }
    | { type: 'play' }
    | { type: 'pause' }
    | { type: 'seek'; pos: number }
    | ({ type: 'params' } & StretchParams);

export type StretchMessage =
    /** Where playback is in the song (seconds), at context time `time`. */
    | { type: 'pos'; pos: number; time: number; playing: boolean }
    /** The loop went back to A (count since the loop was turned on or moved). */
    | { type: 'loop'; count: number }
    | { type: 'ended' }
    | { type: 'loaded'; duration: number };

export const SOURCE = `
const OVERLAP_MS = 8;
const SEQ_SLOW_MS = 90, SEQ_FAST_MS = 40;
const SEEK_SLOW_MS = 20, SEEK_FAST_MS = 15;
const FADE_S = 0.004;
const POS_EVERY = 1024;
const FIFO_LEN = 1 << 16;
const MASK = FIFO_LEN - 1;
const MAX_OV = 4096;

/** SoundTouch's automatic values: ratio 0.5 → slow values, 2.0 → fast ones, linear between. */
function byRatio(r, slow, fast) {
  const t = Math.min(1, Math.max(0, (r - 0.5) / 1.5));
  return slow + (fast - slow) * t;
}

/** 4-point, 3rd-order Hermite interpolation at i + t. */
function hermite(f, i, t) {
  const xm1 = f[(i - 1) & MASK], x0 = f[i & MASK], x1 = f[(i + 1) & MASK], x2 = f[(i + 2) & MASK];
  const c = (x1 - xm1) * 0.5;
  const v = x0 - x1;
  const w = c + v;
  const a = w + v + (x2 - x0) * 0.5;
  const b = w + a;
  return (((a * t) - b) * t + c) * t + x0;
}

class StretchPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ch = null;
    this.nch = 0;
    this.len = 0;
    this.mono = null;
    this.playing = false;
    this.tempo = 1;
    this.pitch = 1;
    this.loopOn = false;
    this.loopA = 0;
    this.loopB = 0;
    this.gap = 0;
    this.mode = 'stereo';
    this.srcPos = 0;
    this.midValid = false;
    this.mid = [new Float32Array(MAX_OV), new Float32Array(MAX_OV)];
    this.ref = new Float32Array(MAX_OV);
    this.fifo = [new Float32Array(FIFO_LEN), new Float32Array(FIFO_LEN)];
    this.resetFifo();
    this.gain = 0;
    this.target = 0;
    this.pendingSeek = null;
    this.pendingPause = false;
    this.ended = false;
    this.loops = 0;
    this.sinceReport = 0;
    this.port.onmessage = (e) => this.onMessage(e.data || {});
  }

  resetFifo() {
    this.fifo[0][0] = 0;
    this.fifo[1][0] = 0;
    this.fifoEnd = 1;
    this.rp = 1;
    this.segs = [{ at: 1, src: this.srcPos || 0, rate: 1 }];
    this.gaps = [];
    this.midValid = false;
  }

  onMessage(d) {
    switch (d.type) {
      case 'load': {
        this.ch = d.channels;
        this.nch = Math.min(2, d.channels.length);
        this.len = d.channels[0].length;
        // Half-rate mono mix for the overlap search.
        const half = this.len >> 1;
        const m = new Float32Array(half);
        const L = this.ch[0], R = this.ch[this.nch - 1];
        for (let j = 0; j < half; j++) m[j] = (L[2 * j] + L[2 * j + 1] + R[2 * j] + R[2 * j + 1]) * 0.25;
        this.mono = m;
        this.playing = false;
        this.gain = 0;
        this.target = 0;
        this.ended = false;
        this.srcPos = 0;
        this.resetFifo();
        this.port.postMessage({ type: 'loaded', duration: this.len / sampleRate });
        this.report();
        break;
      }
      case 'params': {
        this.tempo = Math.min(4, Math.max(0.1, d.tempo));
        this.pitch = Math.min(2.5, Math.max(0.4, d.pitch));
        const on = !!(d.loop && d.loop.on);
        const a = on ? Math.max(0, Math.round(d.loop.a * sampleRate)) : 0;
        const b = on ? Math.min(this.len, Math.round(d.loop.b * sampleRate)) : 0;
        if (on !== this.loopOn || a !== this.loopA || b !== this.loopB) this.loops = 0;
        this.loopOn = on && b - a > sampleRate * 0.05;
        this.loopA = a;
        this.loopB = b;
        this.gap = Math.min(10, Math.max(0, d.gap || 0));
        this.mode = d.channelMode || 'stereo';
        break;
      }
      case 'play':
        if (!this.ch) return;
        if (this.ended) {
          this.ended = false;
          this.seekTo(this.loopOn ? this.loopA : 0);
        }
        this.pendingPause = false;
        this.playing = true;
        this.target = 1;
        break;
      case 'pause':
        if (!this.playing) return;
        this.pendingPause = true;
        this.target = 0;
        break;
      case 'seek': {
        if (!this.ch) return;
        const pos = Math.min(this.len - 1, Math.max(0, Math.round(d.pos * sampleRate)));
        if (this.playing && this.gain > 0) { this.pendingSeek = pos; this.target = 0; }
        else this.seekTo(pos);
        break;
      }
    }
  }

  seekTo(pos) {
    this.srcPos = pos;
    this.ended = false;
    this.resetFifo();
    this.segs = [{ at: 1, src: pos, rate: 1 }];
    this.report();
  }

  params() {
    const r = this.tempo / this.pitch;
    const ov = Math.min(MAX_OV, Math.round(OVERLAP_MS * sampleRate / 1000));
    const seq = Math.max(3 * ov, Math.round(byRatio(r, SEQ_SLOW_MS, SEQ_FAST_MS) * sampleRate / 1000));
    const seek = Math.round(byRatio(r, SEEK_SLOW_MS, SEEK_FAST_MS) * sampleRate / 1000);
    return { r, seq, seek, ov };
  }

  /** Offset (source samples, 0..seek) where the source best continues the previous sequence's tail. */
  bestOffset(start, seek, ov) {
    const m = this.mono;
    const ov2 = ov >> 1;
    const s2 = start >> 1;
    let seek2 = Math.min(seek >> 1, m.length - ov2 - s2);
    if (seek2 <= 1) return 0;
    const ref = this.ref;
    const m0 = this.mid[0], m1 = this.mid[this.nch - 1];
    for (let i = 0; i < ov2; i++) {
      const j = 2 * i;
      ref[i] = (m0[j] + m0[j + 1] + m1[j] + m1[j + 1]) * 0.25 * i * (ov2 - i);
    }
    let norm = 0;
    for (let i = 0; i < ov2; i++) { const v = m[s2 + i]; norm += v * v; }
    let best = 0, bestScore = -Infinity;
    for (let k = 0; k < seek2; k++) {
      const base = s2 + k;
      let c = 0;
      for (let i = 0; i < ov2; i++) c += ref[i] * m[base + i];
      const score = c / Math.sqrt(norm + 1e-12);
      if (score > bestScore) { bestScore = score; best = k; }
      const out = m[base], inn = m[base + ov2];
      norm += inn * inn - out * out;
      if (norm < 0) norm = 0;
    }
    return best * 2;
  }

  /** Appends one sequence (or the last piece before B / the end) to the FIFO. */
  iterate() {
    const { r, seq, seek, ov } = this.params();
    const exact = Math.abs(r - 1) < 1e-4;
    if (exact) this.srcPos = Math.round(this.srcPos);
    const end = this.loopOn ? this.loopB : this.len;
    const startInt = Math.floor(this.srcPos);
    if (startInt >= end - 1) { this.lastPiece(end, end, ov, r); return; }
    const offset = this.midValid && !exact ? this.bestOffset(startInt, seek, ov) : 0;
    const start = startInt + offset;
    if (start + seq >= end) { this.lastPiece(Math.min(start, end), end, ov, r); return; }

    const at = this.fifoEnd;
    for (let c = 0; c < this.nch; c++) {
      const src = this.ch[c], mid = this.mid[c], f = this.fifo[c];
      let w = at;
      if (this.midValid) {
        for (let i = 0; i < ov; i++) { const t = i / ov; f[(w++) & MASK] = mid[i] * (1 - t) + src[start + i] * t; }
      } else {
        for (let i = 0; i < ov; i++) f[(w++) & MASK] = src[start + i] * (i / ov);
      }
      for (let i = start + ov, e = start + seq - ov; i < e; i++) f[(w++) & MASK] = src[i];
      for (let i = 0; i < ov; i++) mid[i] = src[start + seq - ov + i];
    }
    const n = seq - ov;
    this.segs.push({ at, src: this.srcPos, rate: r });
    this.fifoEnd += n;
    this.midValid = true;
    this.srcPos += r * n;
  }

  /** The source up to \`end\` (B or the end of the song), faded out; then back to A, or the end. */
  lastPiece(start, end, ov, r) {
    const at = this.fifoEnd;
    const len = Math.max(0, end - start);
    let n = 0;
    if (len > 0) {
      const fade = Math.min(ov, len);
      for (let c = 0; c < this.nch; c++) {
        const src = this.ch[c], mid = this.mid[c], f = this.fifo[c];
        let w = at;
        for (let i = 0; i < len; i++) {
          let v = src[start + i];
          if (i < ov) { const t = i / ov; v = this.midValid ? mid[i] * (1 - t) + v * t : v * t; }
          const tail = len - 1 - i;
          if (tail < fade) v *= tail / fade;
          f[(w++) & MASK] = v;
        }
      }
      n = len;
    } else if (this.midValid) {
      for (let c = 0; c < this.nch; c++) {
        const mid = this.mid[c], f = this.fifo[c];
        let w = at;
        for (let i = 0; i < ov; i++) f[(w++) & MASK] = mid[i] * (1 - i / ov);
      }
      n = ov;
    }
    if (n > 0) {
      this.segs.push({ at, src: start, rate: 1 });
      this.fifoEnd += n;
    }
    this.midValid = false;
    if (this.loopOn) {
      const gapN = Math.round(this.gap * sampleRate);
      if (gapN > 0) this.gaps.push({ at: this.fifoEnd, left: gapN });
      this.srcPos = this.loopA;
      this.segs.push({ at: this.fifoEnd, src: this.loopA, rate: r });
      this.loops++;
      this.port.postMessage({ type: 'loop', count: this.loops });
    } else {
      this.srcPos = this.len;
      this.ended = true;
    }
  }

  /** Song position (samples) of the sample being played. */
  position() {
    const g = this.gaps[0];
    if (g && Math.floor(this.rp) >= g.at) return this.loopA;
    const idx = this.rp;
    while (this.segs.length > 1 && this.segs[1].at <= idx) this.segs.shift();
    const s = this.segs[0];
    return Math.min(this.len, Math.max(0, s.src + (idx - s.at) * s.rate));
  }

  report() {
    this.sinceReport = 0;
    this.port.postMessage({ type: 'pos', pos: this.position() / sampleRate, time: currentTime, playing: this.playing });
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const L = out[0];
    const R = out[1] || out[0];
    const n = L.length;
    if (!this.ch) { L.fill(0); if (R !== L) R.fill(0); return true; }
    const step = 1 / (FADE_S * sampleRate);
    const f0 = this.fifo[0], f1 = this.fifo[this.nch - 1];

    for (let i = 0; i < n; i++) {
      if (this.gain < this.target) this.gain = Math.min(this.target, this.gain + step);
      else if (this.gain > this.target) this.gain = Math.max(this.target, this.gain - step);
      if (this.gain === 0 && this.target === 0) {
        if (this.pendingSeek !== null) {
          this.seekTo(this.pendingSeek);
          this.pendingSeek = null;
          if (this.playing && !this.pendingPause) this.target = 1;
        } else if (this.pendingPause) {
          this.pendingPause = false;
          this.playing = false;
          this.report();
        }
        if (!this.playing || this.target === 0) { L[i] = 0; R[i] = 0; continue; }
      }

      const g = this.gaps[0];
      if (g && Math.floor(this.rp) >= g.at) {
        if (g.left > 0) { g.left--; L[i] = 0; R[i] = 0; continue; }
        this.gaps.shift();
      }

      const idx = Math.floor(this.rp);
      while (this.fifoEnd <= idx + 2 && !this.ended) this.iterate();
      if (this.fifoEnd <= idx + 2) {
        L[i] = 0; R[i] = 0;
        if (this.playing) {
          this.playing = false;
          this.target = 0;
          this.gain = 0;
          this.report();
          this.port.postMessage({ type: 'ended' });
        }
        continue;
      }
      const t = this.rp - idx;
      const a = hermite(f0, idx, t);
      const b = this.nch > 1 ? hermite(f1, idx, t) : a;
      let l = a, r = b;
      switch (this.mode) {
        case 'left': r = a; break;
        case 'right': l = b; break;
        case 'mono': l = r = (a + b) * 0.5; break;
        case 'removeCenter': l = r = (a - b); break;
      }
      L[i] = l * this.gain;
      R[i] = r * this.gain;
      this.rp += this.pitch;
    }

    if (this.playing && (this.sinceReport += n) >= POS_EVERY) this.report();
    return true;
  }
}

registerProcessor('${STRETCH_PROCESSOR}', StretchPlayer);
`;

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();

/** Registers the processor once per AudioContext. */
export function loadStretchWorklet(ctx: BaseAudioContext): Promise<void> {
    let p = loaded.get(ctx);
    if (!p) {
        const url = URL.createObjectURL(new Blob([SOURCE], { type: 'text/javascript' }));
        p = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
        p.catch(() => loaded.delete(ctx));
        loaded.set(ctx, p);
    }
    return p;
}
