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
    riseDb?: number;
    gateDb?: number;
}

export type OnsetMessage =
    | { type: 'onset'; time: number }
    /** peak: of the channel(s) in use; peaks: every channel arriving, to tell them apart. */
    | { type: 'level'; peak: number; peaks: number[] };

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
 *  3. A candidate needs that average rise to reach riseDb, or more on noisy
 *     signals (adaptive: recent mean + 4 x mean deviation, so distortion and
 *     hiss raise the bar), and the block must sit gateDb over the noise floor
 *     (follows quiet blocks at once, creeps up slowly).
 *  4. Candidates within 40 ms compete and the strongest wins, so the pick
 *     scraping the string just before the note (loud with distortion) loses to
 *     the attack itself. The onset is posted when that window closes.
 * The onset time is the first sample in the block reaching half the block's
 * peak in the upper bands, on the clock the metronome schedules its clicks with.
 */
const SOURCE = `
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
    this.blocks = 0;
    this.port.onmessage = (e) => {
      const d = e.data || {};
      if (typeof d.channel === 'number') this.channel = d.channel;
      if (typeof d.riseDb === 'number') this.riseDb = d.riseDb;
      if (typeof d.gateDb === 'number') this.gateDb = d.gateDb;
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
      if (only >= 0 && ch !== only) continue;
      if (pk > this.peak) this.peak = pk;
      const total = this.filterChannel(ch, x, n);
      if (total > best) { best = total; bestCh = ch; }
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

    // Noisy signals (distortion, hiss) raise the bar on their own.
    const threshold = Math.max(this.riseDb, this.fluxMean + ADAPT_K * this.fluxDev);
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
      this.pending = null;
    }

    this.floorDb = db < this.floorDb ? db : Math.min(this.floorDb + FLOOR_RISE_DB_PER_S * blockS, db);
    if (this.floorDb < -90) this.floorDb = -90;

    if (++this.blocks >= LEVEL_EVERY) {
      this.peaks.length = input.length;
      this.port.postMessage({ type: 'level', peak: this.peak, peaks: Array.from(this.peaks, (v) => v || 0) });
      this.peak = 0;
      this.peaks = [];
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
