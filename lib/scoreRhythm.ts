// Guitar Pro (alphaTab) side of rhythm evaluation: which attacks the score asks
// for, and when each one sounded on the clock the line input timestamps with.
import type { AlphaTabApi, midi, model } from '@coderline/alphatab';
import type { BeatPlace, ExpectedNote, NoteResult } from '@/lib/rhythm';

// alphaTab enum values (the runtime enums live on the CDN global).
const GRACE_NONE = 0;
const SLIDE_OUT_LEGATO = 2;
const SLIDE_IN_NONE = 0;
const SIMILE_SIMPLE = 1;
const SIMILE_FIRST_OF_DOUBLE = 2;
const SIMILE_SECOND_OF_DOUBLE = 3;

/**
 * Triplet feel (swing) as alphaTab plays it: a pair of `interval` notes on an
 * even position becomes `first` + the rest, so the second note moves.
 * Keyed by TripletFeel; ticks with a quarter = 960.
 */
const TRIPLET_FEEL: Record<number, { interval: number; first: number }> = {
    1: { interval: 240, first: 320 }, // Triplet16th
    2: { interval: 480, first: 640 }, // Triplet8th
    3: { interval: 240, first: 360 }, // Dotted16th
    4: { interval: 480, first: 720 }, // Dotted8th
    5: { interval: 240, first: 120 }, // Scottish16th
    6: { interval: 480, first: 240 }, // Scottish8th
};

/** Simile marks (% bars) play the bar(s) they repeat, like alphaTab's MIDI generator. */
function playbackBar(bar: model.Bar): model.Bar {
    switch (bar.simileMark) {
        case SIMILE_SIMPLE:
            return bar.previousBar ? playbackBar(bar.previousBar) : bar;
        case SIMILE_FIRST_OF_DOUBLE:
        case SIMILE_SECOND_OF_DOUBLE:
            return bar.previousBar?.previousBar ? playbackBar(bar.previousBar.previousBar) : bar;
        default:
            return bar;
    }
}

/** Start of each beat of a voice within its bar, with the triplet feel applied. */
function beatStarts(voice: model.Voice): number[] {
    const feel = TRIPLET_FEEL[voice.bar.masterBar.tripletFeel];
    const starts: number[] = [];
    let shift: number | null = null;
    for (const beat of voice.beats) {
        let start = beat.playbackStart;
        if (feel) {
            if (shift !== null) {
                start += shift;
                shift = null;
            } else {
                const next = beat.nextBeat;
                if (beat.playbackDuration === feel.interval && start % (feel.interval * 2) === 0
                    && next && next.voice === voice && next.playbackDuration === feel.interval
                    && next.playbackStart === start + feel.interval) {
                    shift = feel.first - feel.interval;
                }
            }
        }
        starts.push(start);
    }
    return starts;
}

/** One pick attack the part asks for, at a MIDI tick of the playback (repeats unrolled). */
export interface ScoreAttack {
    tick: number;
    /** false: a hammer-on/pull-off, legato slide, grace or ghost note; the detector may not hear it. */
    required: boolean;
    /** alphaTab beat id, to draw the result on the score. */
    beatId: number;
    /** Where in the beat the attack falls, 0–1 (tremolo picking splits a beat). */
    frac: number;
    /** Master bar index (0-based); repeats of a bar share it. */
    bar: number;
    /** String of a single-note attack (alphaTab numbering), null for chords: to tell string changes apart. */
    string: number | null;
    /** MIDI notes it should sound (several for a chord); empty when none can be checked (dead notes, harmonics, pre-bends, slides in). */
    pitches: number[];
    /** Where it is written inside its beat (beat = the absolute tick the beat starts on). */
    place: BeatPlace;
}

/** A scored playback, as the tab overlay draws it: note keys are indexes into `attacks`. */
export interface ScoreRhythmView {
    notes: NoteResult[];
    /** Extra attacks (seconds on the same clock as the notes). */
    extras: number[];
    attacks: ScoreAttack[];
    /** The same pass bar by bar, in score order. */
    bars: BarStat[];
    /** Tempo actually played (BPM), to fold the pass onto one beat. */
    bpm: number;
}

// ── Bar by bar ──────────────────────────────────────────────────────────────

/** Below `fair` a bar had slips; below `weak` (with at least WEAK_MIN_FAULTS) it's a spot to practise. A bar has few notes: one slip in 8 (87 %) still reads as good. */
export const BAR_PCT = { fair: 80, weak: 60 };
const WEAK_MIN_FAULTS = 2;

export type BarLevel = 'good' | 'fair' | 'weak';

/** One bar of a scored pass, all its plays together (repeats, loops); same score as the whole pass. */
export interface BarStat {
    /** Master bar index (0-based). */
    bar: number;
    notes: number;
    hit: number;
    missed: number;
    /** Played with the wrong pitch. */
    wrong: number;
    extra: number;
    /** hit / (notes + extra), 0–100. */
    pct: number;
    /** Average lean of its matched notes (ms, + = late). */
    meanOffsetMs: number;
    /** Times the bar was played in the pass. */
    plays: number;
    level: BarLevel;
}

/** Consecutive weak bars: one section to loop. */
export interface BarSection {
    from: number;
    to: number;
    pct: number;
}

const barLevel = (pct: number, faults: number): BarLevel =>
    pct < BAR_PCT.weak && faults >= WEAK_MIN_FAULTS ? 'weak' : pct < BAR_PCT.fair ? 'fair' : 'good';

/** Each extra attack belongs to the bar of the note nearest in time. */
function nearestNote(notes: NoteResult[], t: number): number {
    let lo = 0;
    let hi = notes.length - 1;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (notes[mid].time < t) lo = mid + 1;
        else hi = mid;
    }
    return lo > 0 && t - notes[lo - 1].time <= notes[lo].time - t ? lo - 1 : lo;
}

/** The pass split by bar (notes = scored notes of a result, in time order). */
export function barStats(notes: NoteResult[], extras: number[], attacks: ScoreAttack[]): BarStat[] {
    const barOf = (n: NoteResult) => (n.key === undefined ? undefined : attacks[n.key]?.bar);
    const acc = new Map<number, { notes: number; hit: number; missed: number; wrong: number; extra: number; offsets: number[]; plays: number }>();
    const get = (bar: number) => {
        let a = acc.get(bar);
        if (!a) acc.set(bar, (a = { notes: 0, hit: 0, missed: 0, wrong: 0, extra: 0, offsets: [], plays: 0 }));
        return a;
    };
    let prev: number | undefined;
    for (const n of notes) {
        const bar = barOf(n);
        if (bar === undefined) continue;
        const a = get(bar);
        if (bar !== prev) a.plays++;
        prev = bar;
        a.notes++;
        if (n.status === 'hit') a.hit++;
        if (n.status === 'missed') a.missed++;
        if (n.status === 'wrong') a.wrong++;
        if (n.offsetMs !== null) a.offsets.push(n.offsetMs);
    }
    if (notes.length) {
        for (const t of extras) {
            const bar = barOf(notes[nearestNote(notes, t)]);
            if (bar !== undefined) get(bar).extra++;
        }
    }
    return [...acc.entries()].sort((x, y) => x[0] - y[0]).map(([bar, a]) => {
        const total = a.notes + a.extra;
        const pct = total ? Math.round((a.hit / total) * 100) : 0;
        const mean = a.offsets.length ? a.offsets.reduce((s, o) => s + o, 0) / a.offsets.length : 0;
        return {
            bar, notes: a.notes, hit: a.hit, missed: a.missed, wrong: a.wrong, extra: a.extra, pct,
            meanOffsetMs: Math.round(mean), plays: a.plays, level: barLevel(pct, total - a.hit),
        };
    });
}

/** Runs of consecutive weak bars, worst first. */
export function weakSections(bars: BarStat[]): BarSection[] {
    const out: { from: number; to: number; hit: number; total: number }[] = [];
    for (const b of bars) {
        if (b.level !== 'weak') continue;
        const last = out[out.length - 1];
        if (last && last.to === b.bar - 1) {
            last.to = b.bar;
            last.hit += b.hit;
            last.total += b.notes + b.extra;
        } else {
            out.push({ from: b.bar, to: b.bar, hit: b.hit, total: b.notes + b.extra });
        }
    }
    return out
        .map(s => ({ from: s.from, to: s.to, pct: s.total ? Math.round((s.hit / s.total) * 100) : 0 }))
        .sort((a, b) => a.pct - b.pct || a.from - b.from);
}

/**
 * Selects bars `from`–`to` of `track` as alphaTab's playback range (as if
 * dragged on the score) and moves the cursor there, so the section can be
 * played again or looped.
 */
export function selectBars(api: AlphaTabApi, track: model.Track, from: number, to: number) {
    const staff = track.staves[0];
    const firstVoice = staff?.bars[from]?.voices[0];
    const lastVoice = staff?.bars[to]?.voices[0];
    const first = firstVoice?.beats[0];
    const last = lastVoice?.beats[lastVoice.beats.length - 1];
    if (!first || !last) return;
    api.highlightPlaybackRange(first, last);
    api.applyPlaybackRangeFromHighlight();
    const tick = api.tickCache?.getBeatStart(first);
    if (tick !== undefined && tick >= 0) api.tickPosition = tick;
    scrollToBar(api, from);
}

/**
 * Scrolls the score so bar `bar` (master bar index) is in view, as alphaTab's scrollToCursor does.
 * Not that one after a seek: the cursor moves a few frames later (the player answers the seek,
 * then the cursor is placed on the next frame), so it would scroll to where the cursor was.
 * Unlike alphaTab's, it counts what sits above the score in the scroll container (title, brief).
 */
export function scrollToBar(api: AlphaTabApi, bar: number) {
    const bounds = api.boundsLookup?.findMasterBarByIndex(bar);
    const scroll = (api.uiFacade.getScrollContainer() as { element?: HTMLElement }).element;
    const score = (api.container as { element?: HTMLElement }).element;
    if (!bounds || !scroll || !score) { api.scrollToCursor(); return; }
    const scoreTop = score.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop;
    scroll.scrollTop = Math.max(0, scoreTop + bounds.realBounds.y - BAR_SCROLL_MARGIN);
}

/** Room left above a bar scrolled to (px). */
const BAR_SCROLL_MARGIN = 16;

/** The part the player plays: the first non-percussion track on screen. */
export function pickTrack(tracks: model.Track[]): model.Track | null {
    return tracks.find(t => !t.isPercussion) ?? null;
}

/** The pitches a beat's attack sounds, leaving out notes whose attack pitch can't be checked. */
function attackPitches(attacking: model.Note[]): number[] {
    const out = new Set<number>();
    for (const n of attacking) {
        if (n.isDead || n.isHarmonic || n.isPercussion || n.initialBendValue > 0 || n.slideInType !== SLIDE_IN_NONE) continue;
        out.add(n.realValue);
    }
    return [...out].sort((a, b) => a - b);
}

/** null: no new attack (rest, or every note tied from the previous beat). */
function beatAttack(beat: model.Beat): { required: boolean; repeatTicks: number; pitches: number[]; string: number | null } | null {
    if (beat.isEmpty || beat.isRest) return null;
    const attacking = beat.notes.filter(n => !n.isTieDestination);
    if (attacking.length === 0) return null;
    const legato = attacking.every(n => n.isHammerPullDestination
        || (n.slideOrigin != null && n.slideOrigin.slideOutType === SLIDE_OUT_LEGATO));
    const ghost = attacking.every(n => n.isGhost);
    const grace = beat.graceType !== GRACE_NONE;
    // Tremolo picking: the synth plays (and the player picks) one note per tremolo value.
    let repeatTicks = 0;
    try {
        repeatTicks = beat.tremoloPicking?.getDurationAsTicks(beat.duration) ?? 0;
    } catch {
        repeatTicks = 0;
    }
    return { required: !legato && !ghost && !grace, repeatTicks, pitches: attackPitches(attacking), string: attacking.length === 1 ? attacking[0].string : null };
}

const QUARTER_TICKS = 960;

/**
 * The beat a bar is counted in (ticks): the time signature's denominator,
 * except compound meters (6/8, 9/8, 12/8), felt in dotted quarters.
 */
function beatTicksOf(mb: model.MasterBar): number {
    const num = mb.timeSignatureNumerator || 4;
    const den = mb.timeSignatureDenominator || 4;
    if (den >= 8 && num > 3 && num % 3 === 0) return (QUARTER_TICKS * 4 * 3) / den;
    return (QUARTER_TICKS * 4) / den;
}

/** Every attack of `track` in playback order, from alphaTab's tick lookup (one entry per bar as played). */
export function scoreAttacks(lookup: midi.MidiTickLookup, track: model.Track): ScoreAttack[] {
    const staves = track.staves.filter(s => !s.isPercussion);
    const out: ScoreAttack[] = [];
    for (const mb of lookup.masterBars) {
        const index = mb.masterBar.index;
        const beatTicks = beatTicksOf(mb.masterBar);
        // A pickup bar is the end of a full bar: its first note isn't on beat 1.
        const fullTicks = (mb.masterBar.timeSignatureNumerator || 4) * (QUARTER_TICKS * 4) / (mb.masterBar.timeSignatureDenominator || 4);
        const pickup = mb.masterBar.isAnacrusis ? Math.max(0, fullTicks - (mb.end - mb.start)) : 0;
        /** Place of a tick written `written` ticks into the bar. */
        const placeAt = (written: number): BeatPlace => {
            const inBar = written + pickup;
            const k = Math.floor(inBar / beatTicks + 1e-6);
            return { pos: Math.min(1, Math.max(0, inBar / beatTicks - k)), beat: mb.start - pickup + k * beatTicks };
        };
        for (const staff of staves) {
            const bar = staff.bars[index];
            if (!bar) continue;
            for (const voice of playbackBar(bar).voices) {
                if (voice.isEmpty) continue;
                const starts = beatStarts(voice);
                voice.beats.forEach((beat, i) => {
                    const a = beatAttack(beat);
                    if (!a) return;
                    const start = mb.start + starts[i];
                    if (start >= mb.end) return;
                    const count = a.repeatTicks > 0 ? Math.max(1, Math.round(beat.playbackDuration / a.repeatTicks)) : 1;
                    for (let k = 0; k < count; k++) {
                        out.push({
                            tick: start + k * a.repeatTicks, required: a.required, beatId: beat.id, frac: k / count, bar: index,
                            pitches: a.pitches, string: a.string,
                            // As written (playbackStart, before the triplet feel): swung eighths are still eighths.
                            place: placeAt(beat.playbackStart + k * a.repeatTicks),
                        });
                    }
                });
            }
        }
    }
    return out.sort((a, b) => a.tick - b.tick);
}

/** The beats of every bar in playback order (repeats unrolled), by its time signature: to replay a take with a click. */
export function scoreBeats(lookup: midi.MidiTickLookup): { tick: number; accent: boolean; required: true; pitches: number[] }[] {
    const out: { tick: number; accent: boolean; required: true; pitches: number[] }[] = [];
    for (const mb of lookup.masterBars) {
        const step = (960 * 4) / Math.max(1, mb.masterBar.timeSignatureDenominator || 4);
        for (let tick = mb.start, i = 0; tick < mb.end; tick += step, i++) out.push({ tick, accent: i === 0, required: true, pitches: [] });
    }
    return out;
}

/** Beat ids → beats of a track, to find their bounds on the rendered score. */
export function beatsById(track: model.Track): Map<number, model.Beat> {
    const map = new Map<number, model.Beat>();
    for (const staff of track.staves) {
        for (const bar of staff.bars) {
            for (const voice of bar.voices) {
                for (const beat of voice.beats) map.set(beat.id, beat);
            }
        }
    }
    return map;
}

// ── Clock ───────────────────────────────────────────────────────────────────

interface PositionSample {
    /** performance.now() when the position arrived (ms). */
    perf: number;
    /** Playback time (ms, already scaled by the playback speed) and MIDI tick. */
    ms: number;
    tick: number;
}

/** Samples kept per run (alphaTab reports ~340 positions per second). */
const MAX_SAMPLES = 400_000;
/** Window (ms of playback) for the "earliest arrival" estimate around each note. */
const ANCHOR_WINDOW_MS = 1000;
/** Positions right after a seek can still describe audio from before it. */
const SETTLE_MS = 250;
/** How far before the first / after the last position of a segment a note may still be placed. */
const EDGE_MS = 120;
/** Playback going back more than this is a loop or a seek, not jitter. */
export const BACK_JUMP_MS = 50;

/**
 * Maps the score's playback position to the AudioContext the input runs on.
 *
 * alphaTab plays through its own AudioContext and reports the position once per
 * audio block, always a little after that block was played (worklet → main →
 * synth worker → main). The earliest arrival in a short window is the one with
 * almost no delay, so `perf - ms` at that sample ties playback time to
 * performance.now(). Reading the input's context `currentTime` alongside
 * performance.now() ties the two clocks (the max is the reading taken right
 * after the context advanced). Seeks, loops and pauses start a new segment.
 */
export class ScoreClock {
    private segments: PositionSample[][] = [];
    private current: PositionSample[] | null = null;
    private ctxOffset = -Infinity;
    private count = 0;

    /** A playerPositionChanged while playing. */
    position(perf: number, ms: number, tick: number, isSeek: boolean) {
        if (this.count >= MAX_SAMPLES) return;
        const cur = this.current;
        const last = cur && cur[cur.length - 1];
        // Jumping back (a loop restarting) is a new pass; a tiny step back is noise.
        if (!cur || isSeek || (last && ms < last.ms - BACK_JUMP_MS)) {
            this.current = [];
            this.segments.push(this.current);
        } else if (last && (ms < last.ms || tick < last.tick)) {
            return;
        }
        // A seek reports where playback will continue, not audio that played.
        if (isSeek) return;
        this.current!.push({ perf, ms, tick });
        this.count++;
    }

    /** A reading of the input's AudioContext clock (seconds) next to performance.now() (ms). */
    context(ctxTime: number, perf: number) {
        this.ctxOffset = Math.max(this.ctxOffset, ctxTime - perf / 1000);
    }

    /** Playback paused or stopped: the next position starts a new segment. */
    pause() {
        this.current = null;
    }

    get hasData() {
        return Number.isFinite(this.ctxOffset) && this.segments.some(s => s.length > 1);
    }

    /** Expected notes on the input's clock for every attack played, once per pass (loops, repeats); key = index in `attacks`. */
    expected(attacks: (Pick<ScoreAttack, 'tick' | 'required' | 'pitches'> & { place?: BeatPlace })[]): ExpectedNote[] {
        if (!Number.isFinite(this.ctxOffset)) return [];
        const out: ExpectedNote[] = [];
        for (const seg of this.segments) {
            if (seg.length < 2) continue;
            const first = seg[0];
            const last = seg[seg.length - 1];
            // Local rate at both ends, for notes a few ms outside the reported span.
            const rate = (a: PositionSample, b: PositionSample) => (b.tick - a.tick) / Math.max(1e-6, b.ms - a.ms);
            const headRate = rate(first, seg[Math.min(seg.length - 1, Math.max(1, findIndexAtMs(seg, first.ms + 100)))]);
            const tailRate = rate(seg[Math.max(0, findIndexAtMs(seg, last.ms - 100))], last);
            const settleUntil = first.ms + SETTLE_MS;

            for (let key = 0; key < attacks.length; key++) {
                const a = attacks[key];
                let ms: number;
                if (a.tick < first.tick) {
                    if (headRate <= 0) continue;
                    ms = first.ms - (first.tick - a.tick) / headRate;
                    if (ms < first.ms - EDGE_MS) continue;
                } else if (a.tick > last.tick) {
                    if (tailRate <= 0) continue;
                    ms = last.ms + (a.tick - last.tick) / tailRate;
                    if (ms > last.ms + EDGE_MS) continue;
                } else {
                    ms = msAtTick(seg, a.tick);
                }
                const anchor = anchorAt(seg, ms, settleUntil);
                if (anchor === null) continue;
                out.push({
                    time: (anchor + ms) / 1000 + this.ctxOffset, required: a.required, key,
                    ...(a.pitches.length && { pitches: a.pitches }), ...(a.place && { place: a.place }),
                });
            }
        }
        return out;
    }
}

/** First sample index with ms >= target (binary search; ms is non-decreasing in a segment). */
function findIndexAtMs(seg: PositionSample[], target: number): number {
    let lo = 0;
    let hi = seg.length - 1;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (seg[mid].ms < target) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

/** Playback ms at a tick inside the segment, interpolated between the two positions around it. */
function msAtTick(seg: PositionSample[], tick: number): number {
    let lo = 0;
    let hi = seg.length - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (seg[mid].tick <= tick) lo = mid;
        else hi = mid - 1;
    }
    const a = seg[lo];
    const b = seg[Math.min(seg.length - 1, lo + 1)];
    if (b.tick === a.tick) return a.ms;
    return a.ms + ((tick - a.tick) / (b.tick - a.tick)) * (b.ms - a.ms);
}

/** Earliest `perf - ms` among the positions around `ms` (skipping the settle time after the segment start). */
function anchorAt(seg: PositionSample[], ms: number, settleUntil: number): number | null {
    const lastMs = seg[seg.length - 1].ms;
    // A segment too short to skip its settle time uses all of it.
    const settled = lastMs - settleUntil >= ANCHOR_WINDOW_MS / 4 ? settleUntil : seg[0].ms;
    let from = Math.max(settled, ms - ANCHOR_WINDOW_MS);
    let to = Math.max(ms + ANCHOR_WINDOW_MS, from + ANCHOR_WINDOW_MS);
    // Notes at the very end: the window still needs data.
    if (from > lastMs) { to = lastMs; from = Math.max(settled, lastMs - 2 * ANCHOR_WINDOW_MS); }
    let best = Infinity;
    for (let i = findIndexAtMs(seg, from); i < seg.length && seg[i].ms <= to; i++) {
        const v = seg[i].perf - seg[i].ms;
        if (v < best) best = v;
    }
    return Number.isFinite(best) ? best : null;
}
