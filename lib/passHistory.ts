// History of evaluated passes (table rhythm_passes, supabase/migrations/20261203_rhythm_passes.sql).
// Every complete pass the line input scores is kept (a partial one isn't, see lib/passScope):
// the exercise history shows accuracy day by day, tempo by tempo and the bars that keep
// failing; the result bar compares with earlier passes; the automatic plan (lib/autoPlan.ts)
// uses it to find what is weak.

import { supabase } from '@/lib/supabase';
import { isMissingColumnError } from '@/lib/dbErrors';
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
    /**
     * Share of the target played (0–1) and, for a selected section of a score, its bars
     * (0-based, inclusive; null = the whole exercise). Rows from before
     * 20261208_pass_scope.sql have none of them (undefined) and count as whole passes.
     */
    coverage?: number | null;
    bar_from?: number | null;
    bar_to?: number | null;
    /**
     * The section's name when those bars are exactly one of the file's named sections
     * (lib/scoreSections.ts), as it was then. Undefined before 20261216_pass_section_name.sql.
     */
    section_name?: string | null;
}

/** What a pass writes (the database fills id, user and date). */
export type PassFields = Omit<PassRow, 'id' | 'exercise_id' | 'created_at'>;

// Every column: the scope columns come back once their migration is applied, and nothing breaks before.
const COLUMNS = '*';
/**
 * Columns added by later migrations, newest first: each group is left out of writes once the
 * database says it lacks one of them (its migration not applied yet).
 */
const OPTIONAL_COLUMNS: { columns: readonly (keyof PassFields)[]; on: boolean }[] = [
    { columns: ['section_name'], on: true },        // 20261216_pass_section_name.sql
    { columns: ['coverage', 'bar_from', 'bar_to'], on: true }, // 20261208_pass_scope.sql
];
const writable = (fields: Partial<PassFields>) => {
    const rest = { ...fields };
    for (const group of OPTIONAL_COLUMNS) if (!group.on) for (const k of group.columns) delete rest[k];
    return rest;
};

type ResultRun = Extract<RhythmRun, { kind: 'result' }>;

/** The row for a scored pass; `bars` only for score passes. */
export function passFieldsFrom(run: ResultRun, bars?: BarStat[] | null): PassFields {
    const r = run.result;
    const section = run.scope.bars?.section ? run.scope.bars : null;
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
        coverage: Math.round(run.scope.coverage * 1000) / 1000,
        bar_from: section ? section.from : null,
        bar_to: section ? section.to : null,
        section_name: section?.name ? section.name.slice(0, 120) : null,
    };
}

/** A pass of the whole exercise (not a selected section of its score). */
export const isWholePass = (p: Pick<PassRow, 'bar_from'>) => p.bar_from == null;

/** Tempo the pass actually sounded at (BPM × speed), null with the tempo trainer (the tempo moved). */
export const playedBpm = (p: Pick<PassRow, 'bpm' | 'speed_pct' | 'trainer_on'>): number | null =>
    p.trainer_on ? null : Math.round((p.bpm * p.speed_pct) / 100);

/** Two passes are comparable: same kind of target, the same bars and the same tempo. */
export const sameConditions = (a: PassFields, b: PassFields) =>
    a.source === b.source && a.per_beat === b.per_beat
    && (a.bar_from ?? null) === (b.bar_from ?? null) && (a.bar_to ?? null) === (b.bar_to ?? null)
    && playedBpm(a) !== null && playedBpm(a) === playedBpm(b);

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

// ── Day by day ───────────────────────────────────────────────────────────────
// The first passes of a day are the warm-up: a chart point per pass zigzags between them
// and the good ones. One point per day reads the trend: the best pass, and the form at the
// end of the session (its last few passes).

/** Passes that make the day's closing form. */
const FORM_PASSES = 3;
/** Practice days the recent accuracy looks at. */
const RECENT_DAYS = 3;

export interface PassDay {
    /** Local calendar day, YYYY-MM-DD. */
    day: string;
    passes: number;
    best: number;
    /** Average of the day's last (up to) FORM_PASSES passes. */
    form: number;
    /** Tempo of the day's last pass (null with the tempo trainer). */
    bpm: number | null;
    clean: number;
    lastAt: string;
}

type DayPass = Pick<PassRow, 'pct' | 'created_at'> & Partial<Pick<PassRow, 'clean' | 'bpm' | 'speed_pct' | 'trainer_on'>>;

const localDay = (iso: string) => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Passes grouped by local day, oldest first. */
export function passDays(passes: DayPass[]): PassDay[] {
    const byDay = new Map<string, DayPass[]>();
    for (const p of passes) {
        const day = localDay(p.created_at);
        const list = byDay.get(day);
        if (list) list.push(p);
        else byDay.set(day, [p]);
    }
    return [...byDay.entries()].map(([day, list]) => {
        const sorted = [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
        const tail = sorted.slice(-FORM_PASSES);
        const last = sorted[sorted.length - 1];
        return {
            day,
            passes: list.length,
            best: Math.max(...list.map(p => p.pct)),
            form: Math.round(tail.reduce((s, p) => s + p.pct, 0) / tail.length),
            bpm: last.bpm != null ? playedBpm({ bpm: last.bpm, speed_pct: last.speed_pct ?? 100, trainer_on: !!last.trainer_on }) : null,
            clean: list.filter(p => p.clean).length,
            lastAt: last.created_at,
        };
    }).sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Recent accuracy of an exercise: the closing form of its last (up to) RECENT_DAYS practice
 * days, whole passes only (a section played on its own says little about the exercise);
 * null without passes.
 */
export function recentAccuracy(passes: (DayPass & Partial<Pick<PassRow, 'bar_from'>>)[]): number | null {
    const days = passDays(passes.filter(p => p.bar_from == null)).slice(-RECENT_DAYS);
    if (!days.length) return null;
    return Math.round(days.reduce((s, d) => s + d.form, 0) / days.length);
}

// ── Data access ──────────────────────────────────────────────────────────────

export async function fetchPasses(exerciseId: string, limit = 300): Promise<PassRow[]> {
    const { data, error } = await supabase.from('rhythm_passes').select(COLUMNS)
        .eq('exercise_id', exerciseId).order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data ?? []) as PassRow[];
}

export type RecentPass = Pick<PassRow, 'exercise_id' | 'created_at' | 'pct' | 'source' | 'bars' | 'bar_from'>;

/** The user's passes since `sinceIso` (every exercise), for the automatic plan. */
export async function fetchRecentPasses(sinceIso: string): Promise<RecentPass[]> {
    // Every column: bar_from only exists once the scope migration is applied.
    const { data, error } = await supabase.from('rhythm_passes').select('*')
        .gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(1000);
    if (error) throw error;
    return (data ?? []) as RecentPass[];
}

/**
 * Runs a write; when a later migration is missing, once more without its columns (and stops
 * sending them): the group the error names, else the newest one still sent.
 */
async function withScopeFallback<T>(write: () => PromiseLike<{ data: T; error: unknown }>): Promise<T> {
    let { data, error } = await write();
    while (error && isMissingColumnError(error)) {
        const sent = OPTIONAL_COLUMNS.filter(g => g.on);
        if (!sent.length) break;
        const message = String((error as { message?: string }).message ?? '');
        const group = sent.find(g => g.columns.some(c => message.includes(`'${c}'`) || message.includes(`"${c}"`))) ?? sent[0];
        group.on = false;
        ({ data, error } = await write());
    }
    if (error) throw error;
    return data;
}

export async function insertPass(exerciseId: string, fields: PassFields): Promise<PassRow> {
    const row = await withScopeFallback(() => supabase.from('rhythm_passes')
        .insert({ exercise_id: exerciseId, ...writable(fields) }).select(COLUMNS).single());
    return row as unknown as PassRow;
}

export async function updatePass(id: string, fields: PassFields): Promise<void> {
    await withScopeFallback(() => supabase.from('rhythm_passes').update(writable(fields)).eq('id', id));
}

export async function deletePass(id: string): Promise<void> {
    const { error } = await supabase.from('rhythm_passes').delete().eq('id', id);
    if (error) throw error;
}
