import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';

export type RotationExercise = Pick<Exercise, 'id' | 'title' | 'technique' | 'has_bpm'>;

export interface RotationEntry {
    id: string;
    exercise_id: string;
    added_at: string;
    exercise: RotationExercise | null;
    /** Last practice_logs entry for the exercise, if any. */
    last_practiced_at: string | null;
    last_bpm: number | null;
}

/** Short-session lengths offered from the rotation (seconds). */
export const ROTATION_DURATIONS = [180, 300, 600];
export const DEFAULT_ROTATION_DURATION = 300;

/**
 * Most neglected first: never practised, then oldest last session.
 * Ties fall back to the order they were added.
 */
export function sortByNeglect(entries: RotationEntry[]): RotationEntry[] {
    const ts = (e: RotationEntry) => (e.last_practiced_at ? new Date(e.last_practiced_at).getTime() : -Infinity);
    return [...entries].sort((a, b) => ts(a) - ts(b) || a.added_at.localeCompare(b.added_at));
}

/** Whole days between a past date and now (0 = today). */
export function daysSince(iso: string, now = new Date()): number {
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.max(0, Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000));
}

/** Practice URL for a short rotation session (GuitarPlayer reads `duration`). */
export const rotationPracticeUrl = (exerciseId: string, seconds: number) =>
    `/practice?id=${exerciseId}&duration=${seconds}`;

// ── Data access ──────────────────────────────────────────────────────────────

export async function fetchRotation(): Promise<RotationEntry[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    const { data: items, error } = await supabase.from('rotation_items')
        .select('id, exercise_id, added_at, exercises(id, user_id, title, technique, has_bpm, translations)')
        .eq('user_id', user.id);
    if (error) throw error;
    if (!items?.length) return [];

    const ids = items.map(i => i.exercise_id);
    const { data: logs } = await supabase.from('practice_logs')
        .select('exercise_id, created_at, bpm_used')
        .eq('user_id', user.id).in('exercise_id', ids)
        .order('created_at', { ascending: false });

    // Logs come newest first: the first one seen per exercise is the latest.
    const latest = new Map<string, { created_at: string; bpm_used: number | null }>();
    logs?.forEach(l => { if (!latest.has(l.exercise_id)) latest.set(l.exercise_id, l); });

    return sortByNeglect(items.map(i => ({
        id: i.id,
        exercise_id: i.exercise_id,
        added_at: i.added_at,
        exercise: (i.exercises as unknown as RotationExercise | null) ?? null,
        last_practiced_at: latest.get(i.exercise_id)?.created_at ?? null,
        last_bpm: latest.get(i.exercise_id)?.bpm_used ?? null,
    })));
}

export async function addToRotation(exerciseIds: string[]): Promise<void> {
    if (!exerciseIds.length) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('auth');
    const { error } = await supabase.from('rotation_items')
        .upsert(exerciseIds.map(exercise_id => ({ user_id: user.id, exercise_id })),
            { onConflict: 'user_id,exercise_id', ignoreDuplicates: true });
    if (error) throw error;
}

export async function removeFromRotation(itemId: string): Promise<void> {
    const { error } = await supabase.from('rotation_items').delete().eq('id', itemId);
    if (error) throw error;
}
