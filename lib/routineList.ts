// The user's routines as the routines page lists them: what each one plays and when it was last played.

import { supabase } from './supabase';
import { EXERCISE_LIST_COLUMNS } from './library';
import { MIN_SAVED_SECONDS } from './practiceDay';
import type { Exercise, Routine } from './types';

export interface RoutineSummary extends Routine {
    items: { id: string; minutes: number; exercise: Exercise }[];
    minutes: number;
    lastPlayedAt: string | null;
}

type Row = Routine & {
    routine_exercises: { id: string; order_index: number; target_duration_seconds: number | null; exercises: Exercise | Exercise[] | null }[] | null;
};
type SessionRow = { routine_id: string | null; started_at: string; total_duration_seconds: number | null };

/** Pure: each routine with its exercises in order, its length and its latest session worth counting. */
export function summarizeRoutines(rows: Row[], sessions: SessionRow[]): RoutineSummary[] {
    const last = new Map<string, string>();
    for (const s of sessions) {
        if (!s.routine_id || (s.total_duration_seconds ?? 0) < MIN_SAVED_SECONDS) continue;
        const seen = last.get(s.routine_id);
        if (!seen || Date.parse(s.started_at) > Date.parse(seen)) last.set(s.routine_id, s.started_at);
    }
    return rows.map(({ routine_exercises, ...routine }) => {
        const sorted = [...(routine_exercises ?? [])].sort((a, b) => a.order_index - b.order_index);
        const items = sorted.flatMap(re => {
            const exercise = [re.exercises].flat()[0];
            return exercise ? [{ id: re.id, minutes: Math.round((re.target_duration_seconds ?? 0) / 60), exercise }] : [];
        });
        return {
            ...routine, items,
            minutes: Math.round(sorted.reduce((n, re) => n + (re.target_duration_seconds ?? 0), 0) / 60),
            lastPlayedAt: last.get(routine.id) ?? null,
        };
    });
}

/** Newest first, without the automatic plan's. */
export async function fetchOwnRoutines(userId: string): Promise<RoutineSummary[]> {
    const [{ data, error }, { data: sessions }] = await Promise.all([
        supabase.from('routines')
            .select(`*, routine_exercises (id, order_index, target_duration_seconds, exercises (${EXERCISE_LIST_COLUMNS}))`)
            .eq('user_id', userId).order('created_at', { ascending: false }),
        supabase.from('practice_sessions').select('routine_id, started_at, total_duration_seconds')
            .eq('user_id', userId).not('routine_id', 'is', null).not('total_duration_seconds', 'is', null)
            .order('started_at', { ascending: false }).limit(500),
    ]);
    if (error) throw error;
    return summarizeRoutines((data ?? []) as unknown as Row[], (sessions ?? []) as SessionRow[]).filter(r => r.kind !== 'plan');
}
