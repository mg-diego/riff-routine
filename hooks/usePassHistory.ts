import { useEffect, useMemo, useRef, useState } from 'react';
import type { RhythmRun } from '@/hooks/useRhythmEval';
import type { BarStat } from '@/lib/scoreRhythm';
import { isMissingTableError } from '@/lib/dbErrors';
import {
    compareWithHistory, fetchPasses, insertPass, passFieldsFrom, updatePass,
    type PassComparison, type PassRow,
} from '@/lib/passHistory';

/** Re-scoring a saved pass (strictness, sync) waits this long before updating its row. */
const UPDATE_DELAY_MS = 800;
const NO_ROWS: PassRow[] = [];

interface Saved {
    /** Resolves to the row id (null if the insert failed). */
    id: Promise<string | null>;
    sig: string;
}

/**
 * Keeps every evaluated pass of an exercise: a pass is saved once its result is final
 * (the note model finished) and its row is updated when it is re-scored. Also loads the
 * exercise's earlier passes, to compare the one on screen with them.
 * `exerciseId` null (free practice, a tool without its catalog row) = nothing is saved.
 */
export function usePassHistory(exerciseId: string | null, run: RhythmRun | null, bars?: BarStat[] | null) {
    // Rows of the exercise they were loaded for (a routine moving on shows none until its own arrive).
    const [loaded, setLoaded] = useState<{ exerciseId: string | null; rows: PassRow[] }>({ exerciseId: null, rows: NO_ROWS });
    const [available, setAvailable] = useState(true);
    /** Row saved for each run (run id → row id), to leave a pass out of its own comparison. */
    const [ownRows, setOwnRows] = useState<Record<number, string>>({});
    const savedRef = useRef(new Map<number, Saved>());
    // Run ids only grow: a pass still on screen when the exercise changes (a routine moving on)
    // has an id up to this one and belongs to the previous exercise.
    const latestRunIdRef = useRef(0);
    const runFloorRef = useRef(0);
    useEffect(() => { if (run) latestRunIdRef.current = Math.max(latestRunIdRef.current, run.id); });

    const history = loaded.exerciseId === exerciseId ? loaded.rows : NO_ROWS;

    useEffect(() => {
        savedRef.current = new Map();
        runFloorRef.current = latestRunIdRef.current;
        if (!exerciseId) return;
        let alive = true;
        fetchPasses(exerciseId, 100)
            .then(rows => { if (alive) { setLoaded({ exerciseId, rows }); setAvailable(true); } })
            .catch(err => {
                if (!alive) return;
                if (isMissingTableError(err)) setAvailable(false);
                else console.warn('[usePassHistory] load', err);
            });
        return () => { alive = false; };
    }, [exerciseId]);

    const final = run?.kind === 'result' && !run.analysing ? run : null;
    const fields = useMemo(() => (final ? passFieldsFrom(final, bars) : null), [final, bars]);

    useEffect(() => {
        if (!exerciseId || !available || !final || !fields || final.id <= runFloorRef.current) return;
        const sig = JSON.stringify(fields);
        const saved = savedRef.current.get(final.id);
        if (saved?.sig === sig) return;
        const forExercise = (update: (rows: PassRow[]) => PassRow[]) =>
            setLoaded(prev => (prev.exerciseId === exerciseId ? { exerciseId, rows: update(prev.rows) } : prev));

        if (!saved) {
            const runId = final.id;
            const id = insertPass(exerciseId, fields)
                .then(row => {
                    forExercise(rows => [row, ...rows]);
                    setOwnRows(prev => ({ ...prev, [runId]: row.id }));
                    return row.id;
                })
                .catch(err => {
                    if (isMissingTableError(err)) setAvailable(false);
                    else console.warn('[usePassHistory] save', err);
                    return null;
                });
            savedRef.current.set(runId, { id, sig });
            return;
        }

        const timer = window.setTimeout(() => {
            saved.sig = sig;
            void saved.id.then(id => {
                if (!id) return;
                forExercise(rows => rows.map(p => (p.id === id ? { ...p, ...fields } : p)));
                return updatePass(id, fields);
            }).catch(err => console.warn('[usePassHistory] update', err));
        }, UPDATE_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [exerciseId, available, final, fields]);

    // The pass on screen against the earlier ones at its tempo (its own row left out).
    const comparison: PassComparison | null = useMemo(() => {
        if (!final || !fields) return null;
        const ownId = ownRows[final.id] ?? null;
        return compareWithHistory(fields, history.filter(p => p.id !== ownId));
    }, [final, fields, history, ownRows]);

    return { history, available, comparison };
}
