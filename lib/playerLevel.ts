import { supabase } from '@/lib/supabase';
import { isMissingColumnError } from '@/lib/dbErrors';
import { isToolPreset } from '@/lib/practiceModes';
import type { PlanCandidate } from '@/lib/autoPlan';

/**
 * The player's level (asked at the welcome, changed in the automatic plan): how hard the
 * exercises the app proposes can be. It never hides anything from the library.
 */
export type PracticeLevel = 'beginner' | 'intermediate' | 'advanced';

export const LEVEL_OPTIONS: PracticeLevel[] = ['beginner', 'intermediate', 'advanced'];

/** Hardest exercise (1–5) proposed at each level. */
const MAX_DIFFICULTY: Record<PracticeLevel, number> = { beginner: 2, intermediate: 3, advanced: 5 };

/**
 * What can be proposed at a level (null = no limit). Their own exercises and whatever they have
 * already played or set a tempo goal on always can; so can the tools, which have levels of their own.
 */
export function withinLevel(candidates: PlanCandidate[], level: PracticeLevel | null): PlanCandidate[] {
    if (!level) return candidates;
    const max = MAX_DIFFICULTY[level];
    return candidates.filter(c =>
        !!c.exercise.user_id || !!c.goal || !!c.lastPracticedAt
        || (c.isTool && !isToolPreset(c.exercise.slug))
        || (c.exercise.difficulty || 1) <= max);
}

const KEY = 'rr_practice_level';
const asLevel = (v: unknown): PracticeLevel | null => (LEVEL_OPTIONS.includes(v as PracticeLevel) ? v as PracticeLevel : null);

function readStoredLevel(userId: string): PracticeLevel | null {
    try {
        const stored = JSON.parse(localStorage.getItem(KEY) || 'null');
        return stored?.userId === userId ? asLevel(stored.level) : null;
    } catch { return null; }
}

/** The profile's level; without its column (migration 20261225), this browser's copy. */
export async function fetchPracticeLevel(userId: string): Promise<PracticeLevel | null> {
    const { data, error } = await supabase.from('profiles').select('practice_level').eq('id', userId).maybeSingle();
    if (error && !isMissingColumnError(error)) console.error('fetchPracticeLevel', error);
    return asLevel(data?.practice_level) ?? readStoredLevel(userId);
}

/** On its own, not with the other answers: without the column only this part would be lost. */
export async function savePracticeLevel(level: PracticeLevel): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    try { localStorage.setItem(KEY, JSON.stringify({ userId: user.id, level })); } catch { /* storage may be blocked */ }
    const { error } = await supabase.from('profiles').update({ practice_level: level }).eq('id', user.id);
    if (error && !isMissingColumnError(error)) console.error('savePracticeLevel', error);
}
