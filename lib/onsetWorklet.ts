// Onset (note attack) detector that runs on the audio thread.
// Loaded from a Blob URL so it needs no extra file in /public or bundler setup.

export const ONSET_PROCESSOR = 'riff-onset-detector';

export type Sensitivity = 'low' | 'medium' | 'high';
export const SENSITIVITY_LEVELS: Sensitivity[] = ['low', 'medium', 'high'];

/** riseDb: average per-band jump that counts as a new note; gateDb: margin over the noise floor. Tuned on synthetic DI signals. */
export const SENSITIVITY: Record<Sensitivity, { riseDb: number; gateDb: number }> = {
    low: { riseDb: 4, gateDb: 11 },
    medium: { riseDb: 2.5, gateDb: 8 },
    high: { riseDb: 2, gateDb: 7 },
};

export interface OnsetParams {
    /** -1 = loudest channel each block; 0..n = that input only (e.g. a clean send from the pedalboard). */
    channel?: number;
    /** Send the audio itself (for the note model after a pass). */
    capture?: boolean;
    /** Tuner: post the pitch of whatever sounds, continuously ('tune' messages). */
    tune?: boolean;
    riseDb?: number;
    gateDb?: number;
}

export type OnsetMessage =
    | { type: 'onset'; time: number }
    /**
     * The pitch of the attack at `time` (same number as its onset), a little
     * later: MIDI note as a float (69 = A4), null when it isn't clear (chords,
     * noise, cut short by the next note).
     */
    | { type: 'pitch'; time: number; midi: number | null }
    /** While capturing: the channel in use, in chunks; `time` = the first sample's on the input clock. */
    | { type: 'audio'; time: number; samples: Float32Array }
    /**
     * While tuning, every TUNE_HOP_S: fundamental of the last TUNE_LEN_S (Hz, null when
     * no clear period), how clear it is (YIN dip: 0 = perfect, ≥ 0.3 = noise) and the RMS.
     */
    | { type: 'tune'; time: number; hz: number | null; clarity: number; rms: number }
    /**
     * peak: of the channel(s) in use; peaks: every channel arriving, to tell them apart;
     * same: whether each channel was sample-for-sample the first one in this window
     * (a mono device the browser duplicates, so there's nothing to choose between).
     */
    | { type: 'level'; peak: number; peaks: number[]; same: boolean[] };

/*
 * Per 128-sample block (~2.7 ms), on the loudest channel (or the chosen one):
 *  1. A bank of six band-pass filters (200 Hz – 6.4 kHz, one octave apart)
 *     gives the energy per band in dB. Hum sits below the lowest band.
 *  2. The detection value is the average rise of each band over its highest
 *     level in the previous 20 ms, counting only rises (band-wise spectral
 *     flux). The 20 ms window spans a full period of the low E, so harmonics
 *     beating inside a band never read as a new note, and it forgets quickly
 *     enough for fast 16ths. A pick attack lights up the high bands even
 *     while other strings ring, which a single broadband level misses.
 *  3. A candidate needs that average rise to reach riseDb (less on a
 *     compressed, distorted signal: see the crest factor below), or more on
 *     noisy signals (adaptive: recent mean + 4 x mean deviation, so hiss raises
 *     the bar), and the block must sit gateDb over the noise floor (follows
 *     quiet blocks at once, creeps up slowly).
 *  4. Candidates within 40 ms compete and the strongest wins, so the pick
 *     scraping the string just before the note (loud with distortion) loses to
 *     the attack itself. The onset is posted when that window closes.
 * The onset time is the first sample in the block reaching half the block's
 * peak in the upper bands, on the clock the metronome schedules its clicks with.
 *
 * Pitch: the channel in use is also kept decimated to ~12 kHz (plenty for a
 * guitar's fundamental, 60–1400 Hz). For each onset, PITCH_LEN_S starting
 * PITCH_SKIP_S after it (past the pick click) go through YIN; the window stops
 * short of the next attack. Posted as a separate message once analysed.
 */
export const SOURCE = `
const BANDS_HZ = [200, 400, 800, 1600, 3200, 6400];
const Q = 1.4;
/** Candidates within this window compete; the strongest wins (pick scrape vs the real attack). */
const WINDOW_S = 0.04;
/** Later candidates closer than this to the pending one are the same attack. */
const SAME_ATTACK_S = 0.01;
const HISTORY_S = 0.02;
/** Adaptive threshold: mean + K x mean deviation of the recent detection value. */
const ADAPT_K = 4;
const ADAPT_TAU_S = 1;
const FLOOR_RISE_DB_PER_S = 1;
const MIN_DB = -100;
const LEVEL_EVERY = 16;
/** Bands used to place the attack inside the block (the pick lives up there). */
const TIMING_FROM_BAND = 3;
/**
 * Distortion compresses the signal: a pick attack barely rises over the
 * sustain, so the fixed minimum rise (riseDb) misses most notes. The crest
 * factor (peak over RMS, ~1 s, measured only while something sounds) tells how
 * compressed it is: from CREST_CLEAN_DB down to CREST_HEAVY_DB the minimum rise
 * shrinks to RISE_MIN_SHARE of riseDb. Clean: unchanged.
 */
const CREST_TAU_S = 1;
/** The peak is remembered longer: a clean note fading out keeps the crest of its attack (distortion's peaks stay pinned anyway). */
const CREST_PEAK_TAU_S = 3;
const CREST_CLEAN_DB = 9;
const CREST_HEAVY_DB = 4;
const RISE_MIN_SHARE = 0.5;
/** Audio sent while capturing, per message (~85 ms at 48 kHz). */
const CAPTURE_CHUNK = 4096;
/** Pitch analysis: decimation, window after the attack, range and YIN threshold. */
const PITCH_DECIM = Math.max(1, Math.round(sampleRate / 12000));
const PITCH_RATE = sampleRate / PITCH_DECIM;
const PITCH_RING_S = 0.5;
const PITCH_SKIP_S = 0.012;
const PITCH_LEN_S = 0.045;
const PITCH_MIN_LEN_S = 0.02;
const PITCH_MIN_HZ = 60;
const PITCH_MAX_HZ = 1400;
const YIN_THRESHOLD = 0.15;
const YIN_CLEAR = 0.3;
/** Tuner: a longer window (several periods of the low strings) every 40 ms. */
const TUNE_LEN_S = 0.1;
const TUNE_HOP_S = 0.04;

// Scratch buffers, allocated once (no garbage on the audio thread).
const YIN_D = new Float64Array(Math.ceil(PITCH_RATE / PITCH_MIN_HZ) + 3);
const YIN_C = new Float64Array(Math.ceil(PITCH_RATE / PITCH_MIN_HZ) + 3);
const PITCH_BUF = new Float32Array(Math.ceil(PITCH_LEN_S * PITCH_RATE) + 2);
const TUNE_BUF = new Float32Array(Math.ceil(TUNE_LEN_S * PITCH_RATE) + 2);
/** Depth of the dip yin() picked last (0 = a perfect period). */
let yinClarity = 1;

/**
 * YIN on x[0..n): fundamental (Hz) or null when no clear period.
 * octaveFix: also look for a clear dip at 1/2..1/6 of the period found (a short
 * window right after an attack often shows a multiple first). The tuner, with a
 * long window on a ringing string, only does it when no dip met the threshold:
 * otherwise a strong 2nd harmonic could read an octave up.
 */
function yin(x, n, rate, octaveFix = true) {
  const tauMin = Math.max(2, Math.floor(rate / PITCH_MAX_HZ));
  const tauMax = Math.min(Math.floor(rate / PITCH_MIN_HZ), Math.floor(n / 2));
  if (tauMax <= tauMin + 2) return null;
  const w = n - tauMax;
  const d = YIN_D;
  d.fill(0, 0, tauMax + 2);
  for (let tau = 1; tau <= tauMax + 1 && tau < n - w + 1; tau++) {
    let s = 0;
    for (let j = 0; j < w; j++) { const v = x[j] - x[j + tau]; s += v * v; }
    d[tau] = s;
  }
  // Cumulative mean normalised difference.
  let run = 0;
  const c = YIN_C;
  c[0] = 1;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; c[tau] = run > 0 ? d[tau] * tau / run : 1; }
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (c[t] < YIN_THRESHOLD) { while (t + 1 <= tauMax && c[t + 1] < c[t]) t++; tau = t; break; }
  }
  let fallback = false;
  if (tau < 0) {
    let best = tauMin;
    for (let t = tauMin + 1; t <= tauMax; t++) if (c[t] < c[best]) best = t;
    yinClarity = c[best];
    if (c[best] > YIN_CLEAR) return null;
    tau = best;
    fallback = true;
  }
  // A dip at 2-6 periods (ringing strings, a weak fundamental) hides the real one: take the shortest clear dip.
  if (octaveFix || fallback) for (let k = 6; k >= 2; k--) {
    const sub = Math.round(tau / k);
    if (sub < tauMin) continue;
    let m = sub;
    for (let j = Math.max(tauMin, sub - 1); j <= Math.min(tauMax, sub + 1); j++) if (c[j] < c[m]) m = j;
    if (c[m] < YIN_CLEAR) { tau = m; break; }
  }
  yinClarity = c[tau];
  // Parabolic interpolation around the dip.
  let t = tau;
  if (tau > 1 && tau < tauMax) {
    const a = c[tau - 1], b = c[tau], e = c[tau + 1];
    const den = a - 2 * b + e;
    if (den !== 0) t = tau + 0.5 * (a - e) / den;
  }
  return rate / t;
}

class OnsetDetector extends AudioWorkletProcessor {
  constructor() {
    super();
    this.channel = -1;
    this.riseDb = 2.5;
    this.gateDb = 8;
    this.nb = BANDS_HZ.length;
    // RBJ band-pass (0 dB peak), coefficients normalised by a0.
    this.coef = BANDS_HZ.map((f) => {
      const fc = Math.min(f, sampleRate * 0.45);
      const w0 = 2 * Math.PI * fc / sampleRate;
      const alpha = Math.sin(w0) / (2 * Q);
      const a0 = 1 + alpha;
      // Envelope smoothing of ~2 periods: a block is shorter than a low band's cycle.
      const k = 1 - Math.exp(-1 / (Math.max(0.003, 2 / fc) * sampleRate));
      return { b0: alpha / a0, b2: -alpha / a0, a1: -2 * Math.cos(w0) / a0, a2: (1 - alpha) / a0, k };
    });
    this.state = []; // per channel: Float64Array(nb * 5) = x1, x2, y1, y2, envelope per band
    this.energy = []; // per channel: Float64Array(nb)
    this.attack = []; // per channel: Float32Array(128), |upper bands| per sample
    // Ring buffer of band levels (dB) for the last HISTORY_S, seeded from the first block.
    this.histLen = Math.max(2, Math.round(HISTORY_S * sampleRate / 128));
    this.hist = null;
    this.histPos = 0;
    this.floorDb = -60;
    this.pending = null; // { time, strength } waiting for the window to close
    this.lastOnset = -1;
    this.fluxMean = 0;
    this.fluxDev = 0;
    this.peak = 0;
    this.peaks = [];
    this.diffs = []; // per channel: largest |x - channel 0| in the level window
    this.blocks = 0;
    // Decimated signal of the channel in use, for pitch.
    this.ring = new Float32Array(Math.ceil(PITCH_RING_S * PITCH_RATE));
    this.ringCount = 0; // decimated samples written so far
    this.decAcc = 0;
    this.decN = 0;
    this.pitchQueue = []; // onset times waiting for their window
    this.crestMs = 0; // slow mean square of the signal while it sounds
    this.crestPk = 0; // slowly decaying peak
    this.crestDb = CREST_CLEAN_DB;
    this.capture = false;
    this.tune = false;
    this.tuneNext = 0; // ringCount at which the tuner analyses next
    this.capBuf = null; // chunk being filled while capturing
    this.capPos = 0;
    this.capTime = 0;
    this.port.onmessage = (e) => {
      const d = e.data || {};
      if (typeof d.channel === 'number') this.channel = d.channel;
      if (typeof d.riseDb === 'number') this.riseDb = d.riseDb;
      if (typeof d.gateDb === 'number') this.gateDb = d.gateDb;
      if (typeof d.tune === 'boolean') this.tune = d.tune;
      if (typeof d.capture === 'boolean') {
        this.capture = d.capture;
        if (!d.capture) { this.flushCapture(); this.capBuf = null; }
      }
    };
  }

  filterChannel(ch, x, n) {
    if (!this.state[ch]) {
      this.state[ch] = new Float64Array(this.nb * 5);
      this.energy[ch] = new Float64Array(this.nb);
      this.attack[ch] = new Float32Array(128);
    }
    if (this.attack[ch].length < n) this.attack[ch] = new Float32Array(n);
    const st = this.state[ch];
    const en = this.energy[ch];
    const at = this.attack[ch];
    en.fill(0);
    at.fill(0);
    let total = 0;
    for (let b = 0; b < this.nb; b++) {
      const c = this.coef[b];
      const o = b * 5;
      let x1 = st[o], x2 = st[o + 1], y1 = st[o + 2], y2 = st[o + 3], env = st[o + 4];
      for (let i = 0; i < n; i++) {
        const v = x[i];
        const y = c.b0 * v + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
        x2 = x1; x1 = v; y2 = y1; y1 = y;
        env += (y * y - env) * c.k;
        if (b >= TIMING_FROM_BAND) at[i] += Math.abs(y);
      }
      st[o] = x1; st[o + 1] = x2; st[o + 2] = y1; st[o + 3] = y2; st[o + 4] = env;
      en[b] = env;
      total += env;
    }
    return total;
  }

  flushCapture() {
    if (!this.capBuf || this.capPos === 0) return;
    const samples = this.capBuf.slice(0, this.capPos);
    this.port.postMessage({ type: 'audio', time: this.capTime, samples }, [samples.buffer]);
    this.capPos = 0;
  }

  /** Decimated sample index of a context time (the ring ends at now). */
  ringIndex(t, now) {
    return this.ringCount - Math.round((now - t) * PITCH_RATE);
  }

  /** Tuner: pitch of the last TUNE_LEN_S, every TUNE_HOP_S. */
  analyseTune(now) {
    const len = Math.round(TUNE_LEN_S * PITCH_RATE);
    if (this.ringCount < Math.max(len, this.tuneNext)) return;
    this.tuneNext = this.ringCount + Math.round(TUNE_HOP_S * PITCH_RATE);
    const x = TUNE_BUF;
    const i0 = this.ringCount - len;
    let sq = 0;
    for (let k = 0; k < len; k++) { const v = this.ring[(i0 + k) % this.ring.length]; x[k] = v; sq += v * v; }
    const rms = Math.sqrt(sq / len);
    const hz = rms > 1e-4 ? yin(x, len, PITCH_RATE, false) : null;
    this.port.postMessage({ type: 'tune', time: now, hz, clarity: rms > 1e-4 ? yinClarity : 1, rms });
  }

  /** Analyse queued onsets whose window has passed (or is cut short by the next attack). */
  analysePitches(now) {
    while (this.pitchQueue.length) {
      const t = this.pitchQueue[0];
      const start = t + PITCH_SKIP_S;
      let end = start + PITCH_LEN_S;
      const next = this.pitchQueue.length > 1 ? this.pitchQueue[1] : this.pending ? this.pending.time : null;
      if (next !== null && next - 0.003 < end) end = next - 0.003;
      if (end > now) return; // window not complete yet
      this.pitchQueue.shift();
      let midi = null;
      const i0 = this.ringIndex(start, now);
      const i1 = this.ringIndex(end, now);
      const len = i1 - i0;
      if (len >= PITCH_MIN_LEN_S * PITCH_RATE && i0 >= this.ringCount - this.ring.length && i0 >= 0) {
        const x = PITCH_BUF;
        for (let k = 0; k < len; k++) x[k] = this.ring[(i0 + k) % this.ring.length];
        const hz = yin(x, len, PITCH_RATE);
        if (hz) midi = 69 + 12 * Math.log2(hz / 440);
      }
      this.port.postMessage({ type: 'pitch', time: t, midi });
    }
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const n = input[0].length;
    const blockS = n / sampleRate;

    let best = -1;
    let bestCh = -1;
    // A chosen channel the device doesn't have (another device was picked) falls back to auto.
    const only = this.channel < input.length ? this.channel : -1;
    for (let ch = 0; ch < input.length; ch++) {
      const x = input[ch];
      let pk = this.peaks[ch] || 0;
      for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > pk) pk = a; }
      this.peaks[ch] = pk;
      if (ch > 0) {
        const x0 = input[0];
        let d = this.diffs[ch] || 0;
        for (let i = 0; i < n; i++) { const v = Math.abs(x[i] - x0[i]); if (v > d) d = v; }
        this.diffs[ch] = d;
      }
      if (only >= 0 && ch !== only) continue;
      if (pk > this.peak) this.peak = pk;
      const total = this.filterChannel(ch, x, n);
      if (total > best) { best = total; bestCh = ch; }
    }

    const src = input[bestCh];
    if (this.capture) {
      if (!this.capBuf) { this.capBuf = new Float32Array(CAPTURE_CHUNK); this.capPos = 0; }
      for (let i = 0; i < n; i++) {
        if (this.capPos === 0) this.capTime = currentTime + i / sampleRate;
        this.capBuf[this.capPos++] = src[i];
        if (this.capPos === CAPTURE_CHUNK) {
          const samples = this.capBuf;
          this.port.postMessage({ type: 'audio', time: this.capTime, samples }, [samples.buffer]);
          this.capBuf = new Float32Array(CAPTURE_CHUNK);
          this.capPos = 0;
        }
      }
    }
    // Decimated copy for pitch (boxcar average: enough to keep the fundamental); block level for the crest.
    let blockSq = 0;
    let blockPk = 0;
    for (let i = 0; i < n; i++) {
      const v = src[i];
      blockSq += v * v;
      if (v > blockPk) blockPk = v; else if (-v > blockPk) blockPk = -v;
      this.decAcc += v;
      if (++this.decN >= PITCH_DECIM) {
        this.ring[this.ringCount % this.ring.length] = this.decAcc / PITCH_DECIM;
        this.ringCount++;
        this.decAcc = 0;
        this.decN = 0;
      }
    }

    const en = this.energy[bestCh];
    const db = Math.max(MIN_DB, 10 * Math.log10(best + 1e-12));
    const L = this.histLen;
    if (!this.hist) {
      this.hist = new Float64Array(this.nb * L);
      for (let b = 0; b < this.nb; b++) this.hist.fill(Math.max(MIN_DB, 10 * Math.log10(en[b] + 1e-12)), b * L, (b + 1) * L);
    }
    let flux = 0;
    for (let b = 0; b < this.nb; b++) {
      const bdb = Math.max(MIN_DB, 10 * Math.log10(en[b] + 1e-12));
      let ref = MIN_DB;
      for (let j = b * L; j < (b + 1) * L; j++) if (this.hist[j] > ref) ref = this.hist[j];
      if (bdb > ref) flux += bdb - ref;
      this.hist[b * L + this.histPos] = bdb;
    }
    this.histPos = (this.histPos + 1) % L;
    flux /= this.nb;

    // Crest factor while playing (silence would read as noise's crest, not the guitar's).
    if (db >= this.floorDb + this.gateDb) {
      const ca = 1 - Math.exp(-blockS / CREST_TAU_S);
      this.crestMs += (blockSq / n - this.crestMs) * ca;
      this.crestPk = Math.max(blockPk, this.crestPk * Math.exp(-blockS / CREST_PEAK_TAU_S));
      if (this.crestMs > 0) this.crestDb = 10 * Math.log10((this.crestPk * this.crestPk) / this.crestMs);
    }
    const share = Math.min(1, Math.max(RISE_MIN_SHARE, (this.crestDb - CREST_HEAVY_DB) / (CREST_CLEAN_DB - CREST_HEAVY_DB)));
    // Noisy signals (distortion, hiss) raise the bar on their own.
    const threshold = Math.max(this.riseDb * share, this.fluxMean + ADAPT_K * this.fluxDev);
    const clipped = Math.min(flux, threshold);
    const a = 1 - Math.exp(-blockS / ADAPT_TAU_S);
    this.fluxDev += (Math.abs(clipped - this.fluxMean) - this.fluxDev) * a;
    this.fluxMean += (clipped - this.fluxMean) * a;

    if (flux >= threshold && db >= this.floorDb + this.gateDb && currentTime - this.lastOnset >= WINDOW_S) {
      const at = this.attack[bestCh];
      let max = 0;
      for (let i = 0; i < n; i++) if (at[i] > max) max = at[i];
      let idx = 0;
      while (idx < n - 1 && at[idx] < max * 0.5) idx++;
      const time = currentTime + idx / sampleRate;
      const p = this.pending;
      if (!p) this.pending = { time, strength: flux };
      else if (time - p.time < SAME_ATTACK_S) p.strength = Math.max(p.strength, flux);
      else if (flux > p.strength) this.pending = { time, strength: flux };
    }
    // Emit once the window closes: a pick scrape just before the note loses to the note.
    if (this.pending && currentTime + blockS - this.pending.time >= WINDOW_S) {
      this.lastOnset = this.pending.time;
      this.port.postMessage({ type: 'onset', time: this.pending.time });
      this.pitchQueue.push(this.pending.time);
      this.pending = null;
    }
    this.analysePitches(currentTime + blockS);
    if (this.tune) this.analyseTune(currentTime + blockS);

    this.floorDb = db < this.floorDb ? db : Math.min(this.floorDb + FLOOR_RISE_DB_PER_S * blockS, db);
    if (this.floorDb < -90) this.floorDb = -90;

    if (++this.blocks >= LEVEL_EVERY) {
      this.peaks.length = input.length;
      const same = Array.from(this.peaks, (_, ch) => ch === 0 || (this.diffs[ch] || 0) === 0);
      this.port.postMessage({ type: 'level', peak: this.peak, peaks: Array.from(this.peaks, (v) => v || 0), same });
      this.peak = 0;
      this.peaks = [];
      this.diffs = [];
      this.blocks = 0;
    }
    return true;
  }
}

registerProcessor('${ONSET_PROCESSOR}', OnsetDetector);
`;

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();

/** Registers the processor once per AudioContext. */
export function loadOnsetWorklet(ctx: BaseAudioContext): Promise<void> {
    let p = loaded.get(ctx);
    if (!p) {
        const url = URL.createObjectURL(new Blob([SOURCE], { type: 'text/javascript' }));
        p = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
        p.catch(() => loaded.delete(ctx));
        loaded.set(ctx, p);
    }
    return p;
}
