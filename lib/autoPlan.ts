// Automatic plan: "I have N minutes, what do I practise?". Rules, no AI: each exercise
// gets a priority from what the app already knows (active tempo goals, accuracy of the
// evaluated passes and bars that keep failing, the rotation, days since it was last played,
// areas practised least this month) and the minutes are filled keeping the areas balanced.
// Each item says why it is there. The plan is saved as the user's single "Today's plan"
// routine (routines.kind = 'plan', supabase/migrations/20261204_auto_plan.sql), so it is
// practised with the normal routine flow; it can also be copied into a named routine.

import { supabase } from '@/lib/supabase';
import type { Exercise } from '@/lib/types';
import { AREAS, getClassification, type Area, type Format } from '@/lib/taxonomy';
import { EXERCISE_LIST_COLUMNS } from '@/lib/library';
import { daysSince } from '@/lib/rotation';
import { toolOf } from '@/lib/practiceModes';
import { isMissingTableError } from '@/lib/dbErrors';
import { fetchRecentPasses, recentAccuracy, stubbornBars, type PassRow } from '@/lib/passHistory';

// ── Settings ─────────────────────────────────────────────────────────────────

export const PLAN_MINUTES = [15, 30, 45, 60, 90, 120] as const;
export const DEFAULT_PLAN_MINUTES = 30;

export interface PlanSettings {
    minutes: number;
    /** Areas the plan may use (all = balanced). */
    areas: Area[];
    /** Training activities (scales, ear training…) besides library exercises. */
    includeTools: boolean;
    /** Start with a warm-up when the library has one. */
    warmup: boolean;
}

export const DEFAULT_PLAN_SETTINGS: PlanSettings = {
    minutes: DEFAULT_PLAN_MINUTES, areas: [...AREAS], includeTools: true, warmup: true,
};

export function normalizePlanSettings(raw: unknown): PlanSettings {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<PlanSettings>;
    const areas = Array.isArray(r.areas) ? AREAS.filter(a => r.areas!.includes(a)) : [...AREAS];
    return {
        minutes: PLAN_MINUTES.includes(r.minutes as typeof PLAN_MINUTES[number]) ? r.minutes! : DEFAULT_PLAN_MINUTES,
        areas: areas.length ? areas : [...AREAS],
        includeTools: typeof r.includeTools === 'boolean' ? r.includeTools : true,
        warmup: typeof r.warmup === 'boolean' ? r.warmup : true,
    };
}

// ── Inputs ───────────────────────────────────────────────────────────────────

export interface PlanCandidate {
    exercise: Exercise;
    area: Area;
    format: Format;
    isTool: boolean;
    lastPracticedAt: string | null;
    lastBpm: number | null;
    /** Minutes practised in the last 30 days. */
    minutes30d: number;
    inRotation: boolean;
    goal: { currentBpm: number; targetBpm: number } | null;
    /** Average of the last evaluated passes (0–100), null without passes. */
    accuracy: number | null;
    /** Bars that keep failing in the last score passes. */
    stubbornBars: number;
}

export type PlanReason =
    | { kind: 'warmup' }
    | { kind: 'tempoGoal'; bpm: number; target: number }
    | { kind: 'accuracy'; pct: number }
    | { kind: 'stubbornBars'; count: number }
    | { kind: 'rotation'; days: number | null }
    | { kind: 'neglected'; days: number }
    | { kind: 'area'; area: Area }
    | { kind: 'new' };

export interface ScoredCandidate {
    candidate: PlanCandidate;
    score: number;
    /** Most important first. */
    reasons: PlanReason[];
}

export interface PlanItem {
    exerciseId: string;
    minutes: number;
    targetBpm: number | null;
    reasons: PlanReason[];
}

// ── Scoring ──────────────────────────────────────────────────────────────────

/** Accuracy below this makes an exercise a priority (the further below, the more). */
const ACCURACY_TARGET = 85;
/** Days without playing it before an exercise counts as neglected. */
const NEGLECTED_DAYS = 7;
/** An area this far below its fair share of the month is named as the reason. */
const AREA_REASON_DEFICIT = 0.3;

// What the user is working on (tempo goals, weak accuracy, failing bars) outranks balance:
// the area deficit adds up to 15, a tempo goal 50, accuracy 1 per point under 85.

/**
 * Per area, how far below its fair share of the last 30 days' practice it is:
 * 0 = at or above its share, 1 = untouched. With no practice at all every area is 0.5.
 */
export function areaDeficits(candidates: PlanCandidate[], areas: Area[]): Record<Area, number> {
    const minutes = Object.fromEntries(AREAS.map(a => [a, 0])) as Record<Area, number>;
    for (const c of candidates) minutes[c.area] += c.minutes30d;
    const total = areas.reduce((s, a) => s + minutes[a], 0);
    const share = 1 / Math.max(1, areas.length);
    return Object.fromEntries(AREAS.map(a => {
        if (!areas.includes(a)) return [a, 0];
        if (total === 0) return [a, 0.5];
        return [a, Math.max(0, share - minutes[a] / total) / share];
    })) as Record<Area, number>;
}

/** Priority of one exercise and why. `random` (0–1) adds a little variety between plans. */
export function scoreCandidate(c: PlanCandidate, deficit: number, now: Date, random = 0): ScoredCandidate {
    const reasons: { r: PlanReason; w: number }[] = [];
    const days = c.lastPracticedAt ? daysSince(c.lastPracticedAt, now) : null;
    let score = c.isTool ? 4 : 0;

    if (c.goal) {
        reasons.push({ r: { kind: 'tempoGoal', bpm: c.goal.currentBpm, target: c.goal.targetBpm }, w: 50 });
    }
    if (c.accuracy !== null && c.accuracy < ACCURACY_TARGET) {
        reasons.push({ r: { kind: 'accuracy', pct: c.accuracy }, w: ACCURACY_TARGET - c.accuracy });
    }
    if (c.stubbornBars > 0) {
        reasons.push({ r: { kind: 'stubbornBars', count: c.stubbornBars }, w: 10 + 2 * Math.min(5, c.stubbornBars) });
    }
    if (c.inRotation) {
        reasons.push({ r: { kind: 'rotation', days }, w: days === null ? 30 : Math.min(30, 6 + days) });
    } else if (days !== null && days >= NEGLECTED_DAYS) {
        reasons.push({ r: { kind: 'neglected', days }, w: Math.min(15, days / 3) });
    }
    if (days === null && !c.isTool) {
        reasons.push({ r: { kind: 'new' }, w: c.exercise.user_id ? 6 : 2 });
    }
    if (deficit > 0) {
        const w = 15 * deficit;
        if (deficit >= AREA_REASON_DEFICIT) reasons.push({ r: { kind: 'area', area: c.area }, w });
        else score += w;
    }
    // Already played today: something else first.
    if (days === 0) score -= 20;

    score += reasons.reduce((s, x) => s + x.w, 0) + random * 8;
    reasons.sort((a, b) => b.w - a.w);
    return { candidate: c, score, reasons: reasons.map(x => x.r) };
}

// ── Building the plan ────────────────────────────────────────────────────────

/** Order of areas in a session: hands first, songs at the end. */
const AREA_ORDER: Area[] = ['technique', 'rhythm', 'theory', 'ear', 'creativity', 'repertoire'];
const MIN_SLOT = 3;
const WARMUP_MINUTES = 5;
/** Each pick already in the same area (and right after one) lowers the next pick there. */
const SAME_AREA_PENALTY = 18;
const REPEAT_AREA_PENALTY = 10;

/** Base minutes of an item in a 30-minute plan; longer plans get longer items (up to ×2). */
function baseSlot(c: PlanCandidate): number {
    if (c.format === 'warmup') return WARMUP_MINUTES;
    if (c.goal) return 6;
    if (c.isTool) return ['improvisation', 'composition'].includes(toolOf(c.exercise.slug) ?? '') ? 10 : 6;
    if (c.format === 'song') return 10;
    if (c.format === 'study' || c.format === 'solo') return 8;
    return 5;
}

const slotScale = (minutes: number) => 1 + Math.min(1, Math.max(0, (minutes - 30) / 60));

/** Target BPM of an item: the tempo goal's milestone, else the last tempo played. */
const targetBpmFor = (c: PlanCandidate): number | null =>
    c.exercise.has_bpm === false || c.isTool ? null : c.goal?.currentBpm ?? c.lastBpm ?? null;

export const itemFor = (s: ScoredCandidate, minutes: number, warmup = false): PlanItem => ({
    exerciseId: s.candidate.exercise.id,
    minutes,
    targetBpm: targetBpmFor(s.candidate),
    reasons: warmup ? [{ kind: 'warmup' }, ...s.reasons] : s.reasons,
});

/** Candidates the settings allow, scored (best first). */
export function scoreAll(candidates: PlanCandidate[], settings: PlanSettings, now = new Date(), random: () => number = Math.random): ScoredCandidate[] {
    const deficits = areaDeficits(candidates, settings.areas);
    return candidates
        .filter(c => settings.areas.includes(c.area) && (settings.includeTools || !c.isTool))
        .map(c => scoreCandidate(c, deficits[c.area], now, random()))
        .sort((a, b) => b.score - a.score);
}

/** Fills `settings.minutes` from the scored candidates, areas balanced, warm-up first. */
export function buildPlan(scored: ScoredCandidate[], settings: PlanSettings): PlanItem[] {
    const scale = slotScale(settings.minutes);
    const picked: { s: ScoredCandidate; minutes: number; warmup: boolean }[] = [];
    const pool = [...scored];
    let remaining = settings.minutes;

    if (settings.warmup) {
        const i = pool.findIndex(s => s.candidate.format === 'warmup');
        if (i !== -1) {
            const minutes = Math.min(remaining, WARMUP_MINUTES);
            picked.push({ s: pool[i], minutes, warmup: true });
            pool.splice(i, 1);
            remaining -= minutes;
        }
    }

    while (remaining >= MIN_SLOT && pool.length) {
        // The warm-up doesn't count: technique right after it is fine.
        const last = picked.filter(p => !p.warmup).at(-1)?.s.candidate.area;
        let best = 0;
        let bestValue = -Infinity;
        pool.forEach((s, i) => {
            const sameArea = picked.filter(p => !p.warmup && p.s.candidate.area === s.candidate.area).length;
            const value = s.score - SAME_AREA_PENALTY * sameArea - (s.candidate.area === last ? REPEAT_AREA_PENALTY : 0);
            if (value > bestValue) { bestValue = value; best = i; }
        });
        const s = pool.splice(best, 1)[0];
        let minutes = Math.min(remaining, Math.round(baseSlot(s.candidate) * scale));
        // Don't leave a scrap too short for another item.
        if (remaining - minutes < MIN_SLOT) minutes = remaining;
        picked.push({ s, minutes, warmup: false });
        remaining -= minutes;
    }

    // Library smaller than the time: spread what is left over the items (not the warm-up).
    const main = picked.filter(p => !p.warmup);
    for (let i = 0; remaining > 0 && main.length; i = (i + 1) % main.length) {
        main[i].minutes++;
        remaining--;
    }

    const rank = (p: typeof picked[number]) => (p.warmup ? -1 : AREA_ORDER.indexOf(p.s.candidate.area));
    return picked
        .map((p, i) => ({ p, i }))
        .sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
        .map(({ p }) => itemFor(p.s, p.minutes, p.warmup));
}

/**
 * Another exercise for an item: the best not in the plan (nor already swapped out),
 * from the same area when there is one.
 */
export function alternativeFor(item: PlanItem, plan: PlanItem[], scored: ScoredCandidate[], skipped: Set<string>): ScoredCandidate | null {
    const used = new Set([...plan.map(p => p.exerciseId), ...skipped]);
    const free = scored.filter(s => !used.has(s.candidate.exercise.id));
    const area = scored.find(s => s.candidate.exercise.id === item.exerciseId)?.candidate.area;
    return free.find(s => s.candidate.area === area) ?? free[0] ?? null;
}

export const planMinutes = (plan: PlanItem[]) => plan.reduce((s, p) => s + p.minutes, 0);

// ── Data access ──────────────────────────────────────────────────────────────

/** Rows of an optional table: empty when its migration isn't applied. */
async function optional<T>(query: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
    const { data, error } = await query;
    if (error) {
        if (isMissingTableError(error)) return [];
        throw error;
    }
    return data ?? [];
}

/** Everything the plan looks at: library + training activities, with their practice signals. */
export async function loadPlanCandidates(now = new Date()): Promise<PlanCandidate[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    const since30 = new Date(now.getTime() - 30 * 86_400_000).toISOString();
    const since60 = new Date(now.getTime() - 60 * 86_400_000).toISOString();

    const [library, tools, logs, rotation, goals, passes] = await Promise.all([
        optional<Exercise>(supabase.from('library_exercises').select(EXERCISE_LIST_COLUMNS) as unknown as PromiseLike<{ data: Exercise[] | null; error: unknown }>),
        optional<Exercise>(supabase.from('exercises').select(EXERCISE_LIST_COLUMNS).is('user_id', null).eq('kind', 'tool') as unknown as PromiseLike<{ data: Exercise[] | null; error: unknown }>),
        optional<{ exercise_id: string; created_at: string; duration_seconds: number | null; bpm_used: number | null }>(
            supabase.from('practice_logs').select('exercise_id, created_at, duration_seconds, bpm_used')
                .eq('user_id', user.id).order('created_at', { ascending: false }).limit(5000)),
        optional<{ exercise_id: string }>(supabase.from('rotation_items').select('exercise_id').eq('user_id', user.id)),
        optional<{ exercise_id: string; current_bpm: number; target_bpm: number }>(
            supabase.from('tempo_goals').select('exercise_id, current_bpm, target_bpm').eq('user_id', user.id).is('completed_at', null)),
        fetchRecentPasses(since60).catch(err => {
            if (isMissingTableError(err)) return [];
            throw err;
        }),
    ]);

    const latest = new Map<string, { at: string; bpm: number | null }>();
    const recentMinutes = new Map<string, number>();
    for (const l of logs) {
        if (!latest.has(l.exercise_id)) latest.set(l.exercise_id, { at: l.created_at, bpm: l.bpm_used });
        if (l.created_at >= since30) recentMinutes.set(l.exercise_id, (recentMinutes.get(l.exercise_id) ?? 0) + (l.duration_seconds ?? 0) / 60);
    }
    const inRotation = new Set(rotation.map(r => r.exercise_id));
    const goalOf = new Map(goals.map(g => [g.exercise_id, g]));
    const passesOf = new Map<string, Pick<PassRow, 'exercise_id' | 'created_at' | 'pct' | 'source' | 'bars'>[]>();
    for (const p of passes) passesOf.set(p.exercise_id, [...(passesOf.get(p.exercise_id) ?? []), p]);

    const seen = new Set<string>();
    return [...library, ...tools].filter(ex => {
        if (seen.has(ex.id)) return false;
        seen.add(ex.id);
        return true;
    }).map(ex => {
        const { area, format } = getClassification(ex);
        const own = passesOf.get(ex.id) ?? [];
        const goal = goalOf.get(ex.id);
        const last = latest.get(ex.id);
        return {
            exercise: ex,
            area,
            format,
            isTool: ex.kind === 'tool',
            lastPracticedAt: last?.at ?? null,
            lastBpm: last?.bpm ?? null,
            minutes30d: recentMinutes.get(ex.id) ?? 0,
            inRotation: inRotation.has(ex.id),
            goal: goal ? { currentBpm: goal.current_bpm, targetBpm: goal.target_bpm } : null,
            accuracy: recentAccuracy(own),
            stubbornBars: stubbornBars(own as PassRow[]).length,
        };
    });
}

const routineRows = (routineId: string, plan: PlanItem[]) => plan.map((p, i) => ({
    routine_id: routineId,
    exercise_id: p.exerciseId,
    order_index: i,
    target_duration_seconds: p.minutes * 60,
    target_bpm: p.targetBpm,
}));

/** Columns missing from the schema cache (migration not applied yet). */
export const isMissingColumnError = (err: unknown) =>
    ['42703', 'PGRST204'].includes((err as { code?: string })?.code ?? '');

/** Writes the plan into the user's single plan routine (created the first time); returns its id. */
export async function savePlanRoutine(plan: PlanItem[], title: string, description: string): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Auth required');

    const { data: existing, error: findError } = await supabase.from('routines')
        .select('id').eq('user_id', user.id).eq('kind', 'plan').maybeSingle();
    if (findError) throw findError;

    let routineId = existing?.id as string | undefined;
    if (routineId) {
        const { error } = await supabase.from('routines').update({ title, description }).eq('id', routineId);
        if (error) throw error;
        const { error: clearError } = await supabase.from('routine_exercises').delete().eq('routine_id', routineId);
        if (clearError) throw clearError;
    } else {
        const { data, error } = await supabase.from('routines')
            .insert({ user_id: user.id, title, description, kind: 'plan' }).select('id').single();
        if (error) throw error;
        routineId = data.id as string;
    }

    if (plan.length) {
        const { error } = await supabase.from('routine_exercises').insert(routineRows(routineId, plan));
        if (error) throw error;
    }
    return routineId;
}

/** Copies the plan into a normal routine of its own. */
export async function saveAsRoutine(plan: PlanItem[], title: string, description: string | null): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Auth required');
    const { data, error } = await supabase.from('routines')
        .insert({ user_id: user.id, title, description }).select('id').single();
    if (error) throw error;
    if (plan.length) {
        const { error: rowsError } = await supabase.from('routine_exercises').insert(routineRows(data.id as string, plan));
        if (rowsError) throw rowsError;
    }
    return data.id as string;
}
