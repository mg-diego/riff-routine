import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RhythmRun } from '@/hooks/useRhythmEval';
import type { BarStat } from '@/lib/scoreRhythm';
import { isMissingTableError } from '@/lib/dbErrors';
import {
    compareWithHistory, deletePass, fetchPasses, insertPass, passFieldsFrom, updatePass,
    type PassComparison, type PassRow,
} from '@/lib/passHistory';

/** Re-scoring a saved pass (strictness, sync) waits this long before updating its row. */
const UPDATE_DELAY_MS = 800;
const NO_ROWS: PassRow[] = [];

interface Saved {
    /** Resolves to the row id (null if the insert failed or the pass was discarded). */
    id: Promise<string | null>;
    sig: string;
    discarded?: boolean;
}

/**
 * What became of the pass on screen:
 *  - saved: it's in the history (it can still be discarded);
 *  - partial: it didn't cover the exercise (lib/passScope), so it isn't kept;
 *  - discarded: the player took it out of the history;
 *  - none: nothing to keep (no result yet, free practice, no table).
 */
export type PassStatus = 'saved' | 'partial' | 'discarded' | 'none';

/**
 * Keeps every complete evaluated pass of an exercise: a pass is saved once its result is
 * final (the note model finished) and its row is updated when it is re-scored. A partial
 * pass (one bar of a whole score, a few seconds of metronome) is scored on screen only.
 * Also loads the exercise's earlier passes, to compare the one on screen with them.
 * `exerciseId` null (free practice, a tool without its catalog row) = nothing is saved.
 */
export function usePassHistory(exerciseId: string | null, run: RhythmRun | null, bars?: BarStat[] | null) {
    // Rows of the exercise they were loaded for (a routine moving on shows none until its own arrive).
    const [loaded, setLoaded] = useState<{ exerciseId: string | null; rows: PassRow[] }>({ exerciseId: null, rows: NO_ROWS });
    const [available, setAvailable] = useState(true);
    /** Row saved for each run (run id → row id), to leave a pass out of its own comparison. */
    const [ownRows, setOwnRows] = useState<Record<number, string>>({});
    /** Runs whose pass was discarded. */
    const [discarded, setDiscarded] = useState<Record<number, true>>({});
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
    const complete = !!final?.scope.complete;
    const fields = useMemo(() => (final ? passFieldsFrom(final, bars) : null), [final, bars]);
    const forExercise = useCallback((update: (rows: PassRow[]) => PassRow[]) => {
        setLoaded(prev => (prev.exerciseId === exerciseId ? { exerciseId, rows: update(prev.rows) } : prev));
    }, [exerciseId]);

    useEffect(() => {
        if (!exerciseId || !available || !final || !complete || !fields || final.id <= runFloorRef.current) return;
        const sig = JSON.stringify(fields);
        const saved = savedRef.current.get(final.id);
        if (saved?.discarded || saved?.sig === sig) return;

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
                if (!id || saved.discarded) return;
                forExercise(rows => rows.map(p => (p.id === id ? { ...p, ...fields } : p)));
                return updatePass(id, fields);
            }).catch(err => console.warn('[usePassHistory] update', err));
        }, UPDATE_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [exerciseId, available, final, complete, fields, forExercise]);

    /** Takes the pass on screen out of the history (a dropped pick, a false start played to the end). */
    const discard = useCallback(() => {
        if (!final) return;
        const runId = final.id;
        const saved = savedRef.current.get(runId);
        if (!saved || saved.discarded) return;
        saved.discarded = true;
        setDiscarded(prev => ({ ...prev, [runId]: true }));
        void saved.id.then(id => {
            if (!id) return;
            forExercise(rows => rows.filter(p => p.id !== id));
            return deletePass(id);
        }).catch(err => console.warn('[usePassHistory] discard', err));
    }, [final, forExercise]);

    // Saved once its row is there (ownRows only gets a run whose insert went through).
    const status: PassStatus = !final || !exerciseId || !available ? 'none'
        : discarded[final.id] ? 'discarded'
        : !complete ? 'partial'
        : ownRows[final.id] ? 'saved' : 'none';

    // The pass on screen against the earlier ones at its tempo and bars (its own row left out);
    // a partial pass has nothing comparable.
    const comparison: PassComparison | null = useMemo(() => {
        if (!final || !fields || !complete) return null;
        const ownId = ownRows[final.id] ?? null;
        return compareWithHistory(fields, history.filter(p => p.id !== ownId));
    }, [final, fields, complete, history, ownRows]);

    return { history, available, comparison, status, discard };
}
