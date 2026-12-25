import type { PlanCandidate, PlanItem } from '@/lib/autoPlan';
import type { PracticeFocus } from '@/lib/firstSession';
import type { PracticeLevel } from '@/lib/playerLevel';
import { localDayKey } from '@/lib/practiceDay';

/**
 * Keeps the home's plan of the day still: the same one on every visit until it is finished,
 * another one is asked for, the answers behind it change or the day ends.
 */

const KEY = 'rr_today_plan';

export interface PlanRequest { userId: string; minutes: number; focus: PracticeFocus[] | null; level: PracticeLevel | null }

export interface StoredPlan extends PlanRequest {
    /** ISO time it was built: what is practised after it counts as done. */
    createdAt: string;
    plan: PlanItem[];
}

const focusKey = (focus: PracticeFocus[] | null) => [...(focus ?? [])].sort().join(',');

/** Every exercise of the plan has been practised since it was built. */
export function isPlanDone(stored: StoredPlan, candidates: PlanCandidate[]): boolean {
    const last = new Map(candidates.map(c => [c.exercise.id, c.lastPracticedAt]));
    const from = Date.parse(stored.createdAt);
    return stored.plan.every(p => {
        const at = last.get(p.exerciseId);
        return !!at && Date.parse(at) >= from;
    });
}

/** The stored plan still stands for this request (and its exercises still exist). */
export function isPlanCurrent(stored: StoredPlan | null, request: PlanRequest, candidates: PlanCandidate[], now = new Date()): stored is StoredPlan {
    if (!stored?.plan?.length) return false;
    if (stored.userId !== request.userId || stored.minutes !== request.minutes || focusKey(stored.focus) !== focusKey(request.focus)
        || (stored.level ?? null) !== request.level) return false;
    if (localDayKey(stored.createdAt) !== localDayKey(now)) return false;
    const ids = new Set(candidates.map(c => c.exercise.id));
    return stored.plan.every(p => ids.has(p.exerciseId)) && !isPlanDone(stored, candidates);
}

export function readTodayPlan(): StoredPlan | null {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

export function writeTodayPlan(stored: StoredPlan): void {
    try { localStorage.setItem(KEY, JSON.stringify(stored)); } catch { /* storage may be blocked */ }
}

// ── The exercise that leads the card ─────────────────────────────────────────

export interface LeadItem {
    exerciseId: string;
    /** Last tempo against the goal, when both are known and the goal is still ahead. */
    tempo: { bpm: number; goal: number; pct: number } | null;
}

/** This close to the goal (share of it) it can be reached today. */
export const CLOSE_PCT = 90;

/**
 * What the plan's card shows in large: the exercise nearest its BPM goal, else the first one
 * that isn't a warm-up nor a tool, else the first.
 */
export function leadItem(plan: PlanItem[], candidates: PlanCandidate[]): LeadItem | null {
    const byId = new Map(candidates.map(c => [c.exercise.id, c]));
    const items = plan.flatMap(p => {
        const c = byId.get(p.exerciseId);
        if (!c) return [];
        const goal = c.goal?.targetBpm ?? c.exercise.bpm_goal;
        const tempo = !c.isTool && c.lastBpm && goal && c.lastBpm < goal
            ? { bpm: c.lastBpm, goal, pct: Math.min(99, Math.round((c.lastBpm / goal) * 100)) } : null;
        return [{ exerciseId: p.exerciseId, tempo, c }];
    });
    const near = items.filter(i => i.tempo).sort((a, b) => b.tempo!.pct - a.tempo!.pct)[0];
    const lead = near ?? items.find(i => !i.c.isTool && i.c.format !== 'warmup') ?? items[0];
    return lead ? { exerciseId: lead.exerciseId, tempo: lead.tempo } : null;
}
