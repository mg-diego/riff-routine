// Time mapping between a song's tab and its recording (docs/cancion-con-audio.md).
//
// The tab's own clock comes from alphaTab's tick lookup, in played order (repeats unrolled), with
// every tempo change: `buildTimeline` turns it into tick ↔ millisecond segments. The recording is
// tied to it by sync points ("bar N starts at second T"); in practice just one, where bar 1 starts
// (the intro, silence or count-in before the song). Between points the mapping is linear; outside
// them it runs at the tab's pace (1 s of tab = 1 s of recording).

import type { SyncPoint } from '@/lib/exerciseAudio';

const TICKS_PER_QUARTER = 960;

/** A stretch of the tab at one tempo, in played order. */
export interface TimelineSegment {
    tick: number;
    endTick: number;
    ms: number;
    endMs: number;
    tempo: number;
    /** Index of the played bar (alphaTab's MasterBarTickLookup order), to scroll per bar. */
    bar: number;
}

export interface TabTimeline {
    segments: TimelineSegment[];
    endTick: number;
    endMs: number;
}

/** What buildTimeline reads from alphaTab's MasterBarTickLookup. */
export interface BarLookup {
    start: number;
    end: number;
    tempo: number;
    tempoChanges: { tick: number; tempo: number }[];
}

const msPerTick = (tempo: number) => 60000 / (tempo * TICKS_PER_QUARTER);

export function buildTimeline(bars: BarLookup[], fallbackTempo: number): TabTimeline | null {
    if (bars.length === 0) return null;
    const segments: TimelineSegment[] = [];
    let ms = 0;
    let tempo = fallbackTempo > 0 ? fallbackTempo : 120;
    const push = (tick: number, endTick: number, bar: number) => {
        if (endTick <= tick) return;
        const endMs = ms + (endTick - tick) * msPerTick(tempo);
        segments.push({ tick, endTick, ms, endMs, tempo, bar });
        ms = endMs;
    };
    bars.forEach((b, i) => {
        if (b.tempo > 0) tempo = b.tempo;
        let tick = b.start;
        const changes = [...b.tempoChanges].filter(c => c.tick > b.start && c.tick < b.end).sort((x, y) => x.tick - y.tick);
        for (const c of changes) {
            push(tick, c.tick, i);
            tick = c.tick;
            if (c.tempo > 0) tempo = c.tempo;
        }
        push(tick, b.end, i);
    });
    if (segments.length === 0) return null;
    const last = segments[segments.length - 1];
    return { segments, endTick: last.endTick, endMs: last.endMs };
}

function find(segs: TimelineSegment[], value: number, key: 'tick' | 'ms'): TimelineSegment {
    const endKey = key === 'tick' ? 'endTick' : 'endMs';
    let lo = 0;
    let hi = segs.length - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (segs[mid][key] <= value) lo = mid; else hi = mid - 1;
    }
    const seg = segs[lo];
    return value >= seg[endKey] && lo < segs.length - 1 ? segs[lo + 1] : seg;
}

export function msAtTick(tl: TabTimeline, tick: number): number {
    if (tick <= 0) return 0;
    if (tick >= tl.endTick) return tl.endMs;
    const seg = find(tl.segments, tick, 'tick');
    return seg.ms + (tick - seg.tick) * msPerTick(seg.tempo);
}

/** Tick of the tab at `ms`, and the played bar it falls in. */
export function tickAtMs(tl: TabTimeline, ms: number): { tick: number; bar: number } {
    if (ms <= 0) return { tick: tl.segments[0].tick, bar: tl.segments[0].bar };
    const last = tl.segments[tl.segments.length - 1];
    if (ms >= tl.endMs) return { tick: Math.max(last.tick, tl.endTick - 1), bar: last.bar };
    const seg = find(tl.segments, ms, 'ms');
    return { tick: Math.round(seg.tick + (ms - seg.ms) / msPerTick(seg.tempo)), bar: seg.bar };
}

/** What beatGrid reads of a played bar: its ticks and its time signature. */
export interface BarMeter {
    start: number;
    end: number;
    numerator: number;
    denominator: number;
}

/**
 * The track click's beats, as ms of the tab in played order: one per beat of the time signature's
 * denominator, like alphaTab's own metronome (and the count-in), the first of each bar accented.
 * A pickup bar only gets the beats that fit in it.
 */
export function beatGrid(tl: TabTimeline, bars: BarMeter[]): { ms: number; accent: boolean }[] {
    const beats: { ms: number; accent: boolean }[] = [];
    for (const b of bars) {
        const step = (TICKS_PER_QUARTER * 4) / (b.denominator > 0 ? b.denominator : 4);
        const count = b.numerator > 0 ? b.numerator : 4;
        for (let i = 0; i < count; i++) {
            const tick = b.start + i * step;
            if (tick >= b.end) break;
            beats.push({ ms: msAtTick(tl, tick), accent: i === 0 });
        }
    }
    return beats;
}

/** A sync point on both clocks: ms of the tab, second of the recording. */
export interface Anchor { ms: number; time: number }

/** Second of the recording → ms of the tab. */
export function audioToTab(anchors: Anchor[], time: number): number {
    if (anchors.length === 0) return time * 1000;
    const first = anchors[0];
    const last = anchors[anchors.length - 1];
    if (time <= first.time) return first.ms - (first.time - time) * 1000;
    if (time >= last.time) return last.ms + (time - last.time) * 1000;
    for (let i = 1; i < anchors.length; i++) {
        const a = anchors[i - 1];
        const b = anchors[i];
        if (time <= b.time) return a.ms + ((time - a.time) / (b.time - a.time)) * (b.ms - a.ms);
    }
    return last.ms;
}

/** ms of the tab → second of the recording. */
export function tabToAudio(anchors: Anchor[], ms: number): number {
    if (anchors.length === 0) return ms / 1000;
    const first = anchors[0];
    const last = anchors[anchors.length - 1];
    if (ms <= first.ms) return Math.max(0, first.time - (first.ms - ms) / 1000);
    if (ms >= last.ms) return last.time + (ms - last.ms) / 1000;
    for (let i = 1; i < anchors.length; i++) {
        const a = anchors[i - 1];
        const b = anchors[i];
        if (ms <= b.ms) return a.time + ((ms - a.ms) / (b.ms - a.ms)) * (b.time - a.time);
    }
    return last.time;
}

/**
 * How far before the recording bar 1 may start: a negative start means the recording begins
 * already into the tab (it skips a pickup or a count-in the tab has). Fine-tuning only.
 */
export const MIN_START = -10;

/** Points as they come from the database (may be partial or from an older version), by bar. */
export function cleanPoints(raw: unknown): SyncPoint[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter((p): p is SyncPoint =>
        !!p && typeof p.bar === 'number' && Number.isInteger(p.bar) && p.bar >= 1
        && typeof p.time === 'number' && Number.isFinite(p.time) && p.time >= MIN_START)
        .sort((a, b) => a.bar - b.bar);
}

/** Where bar 1 starts in the recording (0 when it was never set; negative: before it begins). */
export const startOf = (points: SyncPoint[]): number => points.find(p => p.bar === 1)?.time ?? 0;

/** The points for a new start: the start alone (one point keeps the sync simple to reason about). */
export const withStart = (time: number): SyncPoint[] => [{ bar: 1, time: Math.max(MIN_START, Math.round(time * 100) / 100) }];
