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
