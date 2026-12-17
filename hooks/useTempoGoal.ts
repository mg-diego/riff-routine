import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchActiveGoal, isMissingTableError, recordRun, type RunOutcome, type TempoGoal } from '@/lib/tempoGoals';

export interface RunFeedback {
    outcome: RunOutcome;
    /** Tempo the run was played at. */
    bpm: number;
    /** Changes on every mark so the UI can re-trigger its animation. */
    id: number;
}

/**
 * Active tempo goal of the exercise open in the player. Keeps the goal (also
 * once completed, so the player can celebrate) until the exercise changes.
 */
export function useTempoGoal(exerciseId: string | null | undefined, enabled: boolean) {
    // Tagged with the exercise it belongs to, so switching exercises never shows a stale goal.
    const [state, setState] = useState<{ exerciseId: string; goal: TempoGoal | null } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<RunFeedback | null>(null);
    const feedbackId = useRef(0);
    /** The edit dialog (TempoGoalBar shows it): also opened from the header's goal tempo. */
    const [editOpen, setEditOpen] = useState(false);

    useEffect(() => {
        if (!enabled || !exerciseId) return;
        let alive = true;
        fetchActiveGoal(exerciseId)
            .then(goal => { if (alive) setState({ exerciseId, goal }); })
            .catch(err => {
                // Missing tables (migration not applied yet) just mean "no goal".
                if (!isMissingTableError(err)) console.error('Error loading tempo goal:', err);
                if (alive) setState({ exerciseId, goal: null });
            });
        return () => { alive = false; };
    }, [exerciseId, enabled]);

    const current = enabled && exerciseId && state?.exerciseId === exerciseId ? state : null;
    const goal = current?.goal ?? null;
    const loaded = !!current;

    const setGoal = useCallback((next: TempoGoal | null) => {
        if (exerciseId) setState({ exerciseId, goal: next });
        setFeedback(null);
    }, [exerciseId]);

    const mark = useCallback(async (clean: boolean) => {
        if (!goal || goal.completed_at || busy) return;
        setBusy(true);
        setError(null);
        try {
            const res = await recordRun(goal, clean);
            setState({ exerciseId: goal.exercise_id, goal: res.goal });
            feedbackId.current += 1;
            setFeedback({ outcome: res.outcome, bpm: goal.current_bpm, id: feedbackId.current });
        } catch (err) {
            console.error('Error saving tempo goal run:', err);
            setError('save');
        } finally {
            setBusy(false);
        }
    }, [goal, busy]);

    return { goal, loaded, busy, error, feedback, mark, setGoal, editOpen: editOpen && !!goal, setEditOpen };
}

export type TempoGoalState = ReturnType<typeof useTempoGoal>;
