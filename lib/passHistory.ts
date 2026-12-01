// History of evaluated passes (table rhythm_passes, supabase/migrations/20261203_rhythm_passes.sql).
// Every pass the line input scores is kept: the exercise history shows accuracy over time,
// tempo by tempo and the bars that keep failing; the result bar compares with earlier passes;
// the automatic plan (lib/autoPlan.ts) uses it to find what is weak.

import { supabase } from '@/lib/supabase';
import type { RhythmRun } from '@/hooks/useRhythmEval';
import type { BarStat } from '@/lib/scoreRhythm';
import type { Strictness } from '@/lib/rhythm';

export type PassSource = 'grid' | 'pattern' | 'score';

/** One bar of a score pass: index (0-based), pct, notes. */
export interface PassBar { b: number; p: number; n: number }

export interface PassRow {
    id: string;
    exercise_id: string;
    created_at: string;
    source: PassSource;
    per_beat: number | null;
    bpm: number;
    speed_pct: number;
    trainer_on: boolean;
    strictness: Strictness;
    pct: number;
    clean: boolean | null;
    total: number;
    hit: number;
    early: number;
    late: number;
    missed: number;
    wrong: number;
    extra: number;
    mean_offset_ms: number | null;
    spread_ms: number | null;
    bars: PassBar[] | null;
}

/** What a pass writes (the database fills id, user and date). */
export type PassFields = Omit<PassRow, 'id' | 'exercise_id' | 'created_at'>;

const COLUMNS = 'id, exercise_id, created_at, source, per_beat, bpm, speed_pct, trainer_on, strictness, pct, clean, total, hit, early, late, missed, wrong, extra, mean_offset_ms, spread_ms, bars';

type ResultRun = Extract<RhythmRun, { kind: 'result' }>;

/** The row for a scored pass; `bars` only for score passes. */
export function passFieldsFrom(run: ResultRun, bars?: BarStat[] | null): PassFields {
    const r = run.result;
    const round1 = (v: number) => Math.round(v * 10) / 10;
    return {
        source: run.source.kind,
        per_beat: run.source.kind === 'pattern' ? run.source.perBeat : null,
        bpm: Math.round(run.bpm),
        speed_pct: Math.round(run.speedPct),
        trainer_on: run.trainerOn,
        strictness: run.strictness,
        pct: Math.round(r.pct),
        clean: run.clean,
        total: r.total,
        hit: r.hit,
        early: r.early,
        late: r.late,
        missed: r.missed,
        wrong: r.wrong,
        extra: r.extra,
        mean_offset_ms: Number.isFinite(r.meanOffsetMs) ? round1(r.meanOffsetMs) : null,
        spread_ms: Number.isFinite(r.spreadMs) ? round1(r.spreadMs) : null,
        bars: run.source.kind === 'score' && bars?.length
            ? bars.filter(b => b.notes > 0).map(b => ({ b: b.bar, p: Math.round(b.pct), n: b.notes }))
            : null,
    };
}

/** Tempo the pass actually sounded at (BPM × speed), null with the tempo trainer (the tempo moved). */
export const playedBpm = (p: Pick<PassRow, 'bpm' | 'speed_pct' | 'trainer_on'>): number | null =>
    p.trainer_on ? null : Math.round((p.bpm * p.speed_pct) / 100);

/** Two passes are comparable: same kind of target and the same tempo. */
export const sameConditions = (a: PassFields, b: PassFields) =>
    a.source === b.source && a.per_beat === b.per_beat && playedBpm(a) !== null && playedBpm(a) === playedBpm(b);

export interface PassComparison {
    bpm: number;
    /** Previous comparable pass, newest first. */
    lastPct: number | null;
    bestPct: number | null;
    count: number;
}

/** How this pass compares with earlier ones at the same tempo (`history` newest first, without this pass). */
export function compareWithHistory(current: PassFields, history: PassRow[]): PassComparison | null {
    const bpm = playedBpm(current);
    if (bpm === null) return null;
    const same = history.filter(p => sameConditions(p, current));
    if (!same.length) return null;
    return { bpm, lastPct: same[0].pct, bestPct: Math.max(...same.map(p => p.pct)), count: same.length };
}

export interface TempoStep {
    bpm: number;
    passes: number;
    best: number;
    /** Average of the last (up to) 3 passes at this tempo. */
    recent: number;
    clean: number;
    lastAt: string;
}

/** Accuracy tempo by tempo (trainer passes left out), slowest first. */
export function tempoLadder(passes: PassRow[]): TempoStep[] {
    const byBpm = new Map<number, PassRow[]>();
    for (const p of passes) {
        const bpm = playedBpm(p);
        if (bpm === null) continue;
        byBpm.set(bpm, [...(byBpm.get(bpm) ?? []), p]);
    }
    return [...byBpm.entries()].map(([bpm, list]) => {
        const sorted = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
        const last3 = sorted.slice(0, 3);
        return {
            bpm,
            passes: list.length,
            best: Math.max(...list.map(p => p.pct)),
            recent: Math.round(last3.reduce((s, p) => s + p.pct, 0) / last3.length),
            clean: list.filter(p => p.clean).length,
            lastAt: sorted[0].created_at,
        };
    }).sort((a, b) => a.bpm - b.bpm);
}

export interface StubbornBar {
    /** Bar index (0-based; shown + 1). */
    bar: number;
    avgPct: number;
    /** Passes where it was below the weak line. */
    weakIn: number;
    /** Score passes that played it. */
    playedIn: number;
}

/** Below this a bar counts as weak in a pass (same line as the bar map in the player). */
const WEAK_BAR_PCT = 60;
/** A bar keeps failing when it was weak in at least this many of the recent passes that played it… */
const STUBBORN_MIN_WEAK = 2;
/** …and in at least this share of them. */
const STUBBORN_SHARE = 0.5;

/** Bars that keep failing across the last `recent` score passes, worst first. */
export function stubbornBars(passes: PassRow[], recent = 10): StubbornBar[] {
    const scored = passes.filter(p => p.source === 'score' && p.bars?.length)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, recent);
    const acc = new Map<number, { sum: number; weak: number; played: number }>();
    for (const p of scored) {
        for (const b of p.bars ?? []) {
            const e = acc.get(b.b) ?? { sum: 0, weak: 0, played: 0 };
            e.sum += b.p;
            e.played++;
            if (b.p < WEAK_BAR_PCT) e.weak++;
            acc.set(b.b, e);
        }
    }
    return [...acc.entries()]
        .filter(([, e]) => e.weak >= STUBBORN_MIN_WEAK && e.weak / e.played >= STUBBORN_SHARE)
        .map(([bar, e]) => ({ bar, avgPct: Math.round(e.sum / e.played), weakIn: e.weak, playedIn: e.played }))
        .sort((a, b) => a.avgPct - b.avgPct || a.bar - b.bar);
}

/** Recent accuracy of an exercise: average of its last (up to) 5 passes, null without passes. */
export function recentAccuracy(passes: Pick<PassRow, 'pct' | 'created_at'>[]): number | null {
    if (!passes.length) return null;
    const last = [...passes].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);
    return Math.round(last.reduce((s, p) => s + p.pct, 0) / last.length);
}

// ── Data access ──────────────────────────────────────────────────────────────

export async function fetchPasses(exerciseId: string, limit = 300): Promise<PassRow[]> {
    const { data, error } = await supabase.from('rhythm_passes').select(COLUMNS)
        .eq('exercise_id', exerciseId).order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []) as PassRow[];
}

/** The user's passes since `sinceIso` (every exercise), for the automatic plan. */
export async function fetchRecentPasses(sinceIso: string): Promise<Pick<PassRow, 'exercise_id' | 'created_at' | 'pct' | 'source' | 'bars'>[]> {
    const { data, error } = await supabase.from('rhythm_passes').select('exercise_id, created_at, pct, source, bars')
        .gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(1000);
    if (error) throw error;
    return (data ?? []) as Pick<PassRow, 'exercise_id' | 'created_at' | 'pct' | 'source' | 'bars'>[];
}

export async function insertPass(exerciseId: string, fields: PassFields): Promise<PassRow> {
    const { data, error } = await supabase.from('rhythm_passes')
        .insert({ exercise_id: exerciseId, ...fields }).select(COLUMNS).single();
    if (error) throw error;
    return data as PassRow;
}

export async function updatePass(id: string, fields: PassFields): Promise<void> {
    const { error } = await supabase.from('rhythm_passes').update(fields).eq('id', id);
    if (error) throw error;
}

export async function deletePass(id: string): Promise<void> {
    const { error } = await supabase.from('rhythm_passes').delete().eq('id', id);
    if (error) throw error;
}
