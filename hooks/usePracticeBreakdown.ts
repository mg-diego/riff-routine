import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getStartDate } from '@/lib/utils';
import { aggregatePractice, PRACTICE_EXERCISE_COLUMNS, type PracticeBreakdown, type PracticeLogInput } from '@/lib/practiceStats';
import type { TaxonomySource } from '@/lib/taxonomy';

/** Practice time of the period broken down by area and technique (see lib/practiceStats). */
export function usePracticeBreakdown(dateFilter: string) {
    const [state, setState] = useState<{ key: string; data: PracticeBreakdown | null } | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { if (alive) setState({ key: dateFilter, data: null }); return; }

            let query = supabase
                .from('practice_logs')
                .select(`duration_seconds, exercises(${PRACTICE_EXERCISE_COLUMNS})`)
                .eq('user_id', user.id);
            const startDate = getStartDate(dateFilter);
            if (startDate) query = query.gte('created_at', startDate);

            const { data: logs } = await query;
            const rows: PracticeLogInput[] = (logs ?? []).map(l => {
                const ex = Array.isArray(l.exercises) ? l.exercises[0] : l.exercises;
                return { duration_seconds: l.duration_seconds, exercise: (ex ?? null) as TaxonomySource | null };
            });
            if (alive) setState({ key: dateFilter, data: aggregatePractice(rows) });
        })();
        return () => { alive = false; };
    }, [dateFilter]);

    const current = state?.key === dateFilter ? state : null;
    return { loading: !current, breakdown: current?.data ?? null };
}
