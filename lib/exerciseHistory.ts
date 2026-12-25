// Exercise history (app/[locale]/(dashboard)/library/[id]/history): turns practice logs into
// the figures and curves the page shows. Pure functions, no fetching.
//
// The tempo curve has one point per practised day (the day's top tempo) and a running
// record. For the speed tool the tempo is notes per second (BPM × notes per beat / 60),
// so a session in sixteenths and one in triplets land on the same scale.

import { DEFAULT_SPEED_PER_BEAT } from '@/lib/speedLicks';

export interface HistoryLog {
    id: string;
    created_at: string;
    bpm_used: number | null;
    duration_seconds: number | null;
    session_id: string | null;
    /** Speed tool (supabase/migrations/20261206_practice_log_detail.sql); undefined before it. */
    per_beat?: number | null;
    rhythm_level?: number | null;
}

/** What the tempo curve measures: logged BPM, or notes per second (speed tool). */
export type TempoMetric = 'bpm' | 'nps';

export type HistoryRange = '30d' | '90d' | '1y' | 'all';
export const HISTORY_RANGES: HistoryRange[] = ['30d', '90d', '1y', 'all'];

const DAY_MS = 86_400_000;
const round1 = (v: number) => Math.round(v * 10) / 10;

export const notesPerSecond = (bpm: number, perBeat: number) => round1((bpm * perBeat) / 60);

/** The log's value on the curve; null when it has no tempo. */
export function logValue(log: Pick<HistoryLog, 'bpm_used' | 'per_beat'>, metric: TempoMetric): number | null {
    if (!log.bpm_used || log.bpm_used <= 0) return null;
    return metric === 'nps' ? notesPerSecond(log.bpm_used, log.per_beat ?? DEFAULT_SPEED_PER_BEAT) : log.bpm_used;
}

/** Local midnight of a date, in ms. */
export function startOfDay(d: Date | number | string): number {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x.getTime();
}

/** Local Monday of the date's week, in ms. */
export function startOfWeek(d: Date | number | string): number {
    const x = new Date(startOfDay(d));
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x.getTime();
}

export const dayKey = (d: Date | number | string) => {
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** Start of the range in ms (null = all history). */
export function rangeStart(range: HistoryRange, now = Date.now()): number | null {
    const days = range === '30d' ? 30 : range === '90d' ? 90 : range === '1y' ? 365 : null;
    return days === null ? null : startOfDay(now) - (days - 1) * DAY_MS;
}

export interface DayPoint {
    /** Local midnight of the day. */
    t: number;
    /** The day's top tempo (null: practised without a tempo). */
    value: number | null;
    /** Best tempo up to and including this day. */
    best: number | null;
    minutes: number;
    logs: number;
}

/** One point per practised day, oldest first, with the running record. */
export function dailyPoints(logs: HistoryLog[], metric: TempoMetric): DayPoint[] {
    const byDay = new Map<number, DayPoint>();
    for (const log of logs) {
        const t = startOfDay(log.created_at);
        const p = byDay.get(t) ?? { t, value: null, best: null, minutes: 0, logs: 0 };
        const v = logValue(log, metric);
        if (v !== null && (p.value === null || v > p.value)) p.value = v;
        p.minutes += (log.duration_seconds ?? 0) / 60;
        p.logs += 1;
        byDay.set(t, p);
    }
    let best: number | null = null;
    return [...byDay.values()].sort((a, b) => a.t - b.t).map(p => {
        if (p.value !== null && (best === null || p.value > best)) best = p.value;
        return { ...p, best };
    });
}

const tempoPoints = (points: DayPoint[]) => points.filter((p): p is DayPoint & { value: number } => p.value !== null);

/** Where the player is now: the median of the last three days with a tempo (one good day is not the level). */
export function currentValue(points: DayPoint[]): number | null {
    const last = tempoPoints(points).slice(-3).map(p => p.value).sort((a, b) => a - b);
    if (!last.length) return null;
    return last[Math.floor((last.length - 1) / 2)];
}

export function bestValue(points: DayPoint[]): number | null {
    const values = tempoPoints(points).map(p => p.value);
    return values.length ? Math.max(...values) : null;
}

/** From the first day with a tempo to the best one since (null without two such days, or no gain). */
export function tempoGain(points: DayPoint[]): { bpm: number; since: number } | null {
    const all = tempoPoints(points);
    if (all.length < 2) return null;
    const bpm = Math.max(...all.map(p => p.value)) - all[0].value;
    return bpm > 0 ? { bpm, since: all[0].t } : null;
}

/**
 * Change per week over the last `windowDays` (least squares on the daily tops).
 * Null without enough to go on: fewer than 3 days, or spanning less than 10 days.
 */
export function weeklyTrend(points: DayPoint[], now = Date.now(), windowDays = 56): number | null {
    const from = startOfDay(now) - windowDays * DAY_MS;
    const recent = tempoPoints(points).filter(p => p.t >= from);
    if (recent.length < 3 || recent[recent.length - 1].t - recent[0].t < 10 * DAY_MS) return null;
    const xs = recent.map(p => (p.t - recent[0].t) / DAY_MS);
    const ys = recent.map(p => p.value);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let num = 0, den = 0;
    xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
    return den === 0 ? null : round1((num / den) * 7);
}

/**
 * Estimated date the goal is reached at the current trend: 'reached', a date, or null
 * (no goal, not improving, or more than two years away, where a date means nothing).
 */
export function goalEta(current: number | null, perWeek: number | null, goal: number | null, now = Date.now()): 'reached' | Date | null {
    if (current === null || !goal) return null;
    if (current >= goal) return 'reached';
    if (perWeek === null || perWeek <= 0) return null;
    const weeks = (goal - current) / perWeek;
    if (weeks > 104) return null;
    return new Date(startOfDay(now) + Math.ceil(weeks * 7) * DAY_MS);
}

export interface WeekPoint { t: number; minutes: number }

/** Minutes per week (Monday to Sunday) from `from` to now, empty weeks included. */
export function weeklyMinutes(logs: HistoryLog[], from: number, now = Date.now()): WeekPoint[] {
    const byWeek = new Map<number, number>();
    for (const log of logs) {
        const t = startOfWeek(log.created_at);
        if (t < startOfWeek(from)) continue;
        byWeek.set(t, (byWeek.get(t) ?? 0) + (log.duration_seconds ?? 0) / 60);
    }
    const out: WeekPoint[] = [];
    for (let t = startOfWeek(from); t <= now; ) {
        out.push({ t, minutes: Math.round(byWeek.get(t) ?? 0) });
        const next = new Date(t);
        next.setDate(next.getDate() + 7);
        t = next.getTime();
    }
    return out;
}

/** Whole days between the date and today (0 = today). */
export const daysSince = (iso: string, now = Date.now()) => Math.round((startOfDay(now) - startOfDay(iso)) / DAY_MS);

export interface LogDay<T extends HistoryLog = HistoryLog> {
    key: string;
    t: number;
    logs: T[];
    minutes: number;
}

/** Logs grouped by local day, in the order given (newest first if they come that way). */
export function groupByDay<T extends HistoryLog>(logs: T[]): LogDay<T>[] {
    const days: LogDay<T>[] = [];
    const index = new Map<string, LogDay<T>>();
    for (const log of logs) {
        const key = dayKey(log.created_at);
        let day = index.get(key);
        if (!day) {
            day = { key, t: startOfDay(log.created_at), logs: [], minutes: 0 };
            index.set(key, day);
            days.push(day);
        }
        day.logs.push(log);
        day.minutes += (log.duration_seconds ?? 0) / 60;
    }
    return days;
}

/** The day's mean accuracy of evaluated passes, oldest first. */
export function dailyAccuracy(passes: { created_at: string; pct: number }[]): { t: number; pct: number; passes: number }[] {
    const byDay = new Map<number, { sum: number; n: number }>();
    for (const p of passes) {
        const t = startOfDay(p.created_at);
        const d = byDay.get(t) ?? { sum: 0, n: 0 };
        d.sum += p.pct; d.n += 1;
        byDay.set(t, d);
    }
    return [...byDay.entries()].sort((a, b) => a[0] - b[0])
        .map(([t, d]) => ({ t, pct: Math.round(d.sum / d.n), passes: d.n }));
}

/** The day's top clean goal run (BPM), from tempo_goal_runs. */
export function dailyCleanRuns(runs: { created_at: string; bpm: number; clean: boolean }[]): Map<number, number> {
    const byDay = new Map<number, number>();
    for (const r of runs) {
        if (!r.clean) continue;
        const t = startOfDay(r.created_at);
        byDay.set(t, Math.max(byDay.get(t) ?? 0, r.bpm));
    }
    return byDay;
}
