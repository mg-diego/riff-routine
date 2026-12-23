"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Exercise } from '@/lib/types';
import { useTranslatedExercise } from './useTranslatedExercise';

export interface RecentExercise {
    exercise: Exercise;
    /** Latest tempo logged, null when only time was logged. */
    lastBpm: number | null;
    lastAt: string;
}

export interface RecentRoutine {
    id: string;
    title: string;
    exerciseCount: number;
    /** Last session of this routine, null if never played. */
    lastAt: string | null;
}

const MAX_EXERCISES = 4;
const MAX_ROUTINES = 3;

/** What the user practised last and their routines, for the practice room's start screen. */
export function useRecentPractice() {
    const { formatExercise } = useTranslatedExercise();
    const [exercises, setExercises] = useState<RecentExercise[]>([]);
    const [routines, setRoutines] = useState<RecentRoutine[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;

        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { if (!cancelled) setLoading(false); return; }

            const [logsRes, routinesRes, sessionsRes] = await Promise.all([
                supabase.from('practice_logs')
                    .select('exercise_id, bpm_used, created_at')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false })
                    .limit(200),
                supabase.from('routines')
                    .select('id, title, kind, created_at, routine_exercises (count)')
                    .eq('user_id', user.id),
                supabase.from('practice_sessions')
                    .select('routine_id, started_at')
                    .eq('user_id', user.id)
                    .not('routine_id', 'is', null)
                    .not('total_duration_seconds', 'is', null)
                    .order('started_at', { ascending: false })
                    .limit(50),
            ]);

            // Latest exercises first, one entry each, with the latest tempo logged for it.
            const latest = new Map<string, { lastBpm: number | null; lastAt: string }>();
            for (const log of logsRes.data ?? []) {
                const seen = latest.get(log.exercise_id);
                if (!seen) latest.set(log.exercise_id, { lastBpm: log.bpm_used ?? null, lastAt: log.created_at });
                else if (seen.lastBpm == null && log.bpm_used != null) seen.lastBpm = log.bpm_used;
            }
            // A few spare ids: some may have left the library since.
            const ids = [...latest.keys()].slice(0, MAX_EXERCISES * 2);

            let recent: RecentExercise[] = [];
            if (ids.length) {
                const { data: rows } = await supabase.from('library_exercises').select('*').in('id', ids);
                const byId = new Map((rows as Exercise[] | null ?? []).map(r => [r.id, r]));
                recent = ids
                    .filter(id => byId.has(id))
                    .slice(0, MAX_EXERCISES)
                    .map(id => ({ exercise: formatExercise(byId.get(id)!), ...latest.get(id)! }));
            }

            const lastPlayed = new Map<string, string>();
            for (const s of sessionsRes.data ?? []) {
                if (s.routine_id && !lastPlayed.has(s.routine_id)) lastPlayed.set(s.routine_id, s.started_at);
            }
            type RoutineRow = { id: string; title: string; created_at: string; routine_exercises: { count: number }[] | null };
            const ranked: RecentRoutine[] = ((routinesRes.data ?? []) as RoutineRow[])
                .map(r => ({
                    id: r.id,
                    title: r.title,
                    exerciseCount: r.routine_exercises?.[0]?.count ?? 0,
                    lastAt: lastPlayed.get(r.id) ?? null,
                    createdAt: r.created_at,
                }))
                .filter(r => r.exerciseCount > 0)
                // Played most recently first, then the newest ones.
                .sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? '') || b.createdAt.localeCompare(a.createdAt))
                .slice(0, MAX_ROUTINES)
                .map(r => ({ id: r.id, title: r.title, exerciseCount: r.exerciseCount, lastAt: r.lastAt }));

            if (cancelled) return;
            setExercises(recent);
            setRoutines(ranked);
            setLoading(false);
        })();

        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return { exercises, routines, loading };
}
