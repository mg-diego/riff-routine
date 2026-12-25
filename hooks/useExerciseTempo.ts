import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { dailyPoints, startOfDay, tempoGain, type HistoryLog } from '@/lib/exerciseHistory';

const DAY_MS = 86_400_000;
/** The curve spans at least this many days, so two close points don't fill the chart. */
const MIN_SPAN_DAYS = 14;

/** How the exercise's logged tempo has moved, over its whole history (undefined while it loads). */
export function useExerciseTempo(exerciseId: string) {
    const [loaded, setLoaded] = useState<{ id: string; logs: HistoryLog[] } | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            const { data, error } = user
                ? await supabase.from('practice_logs').select('id, created_at, bpm_used, duration_seconds, session_id')
                    .eq('exercise_id', exerciseId).eq('user_id', user.id).order('created_at', { ascending: false })
                : { data: [], error: null };
            if (error) console.error('useExerciseTempo', error);
            if (alive) setLoaded({ id: exerciseId, logs: (data ?? []) as HistoryLog[] });
        })();
        return () => { alive = false; };
    }, [exerciseId]);

    return useMemo(() => {
        if (loaded?.id !== exerciseId) return undefined;
        const points = dailyPoints(loaded.logs, 'bpm');
        const end = startOfDay(new Date());
        const first = points.find(p => p.value !== null)?.t ?? end;
        const domain: [number, number] = [Math.min(first, end - MIN_SPAN_DAYS * DAY_MS), end];
        return { points, domain, logs: loaded.logs.length, gain: tempoGain(points) };
    }, [loaded, exerciseId]);
}
