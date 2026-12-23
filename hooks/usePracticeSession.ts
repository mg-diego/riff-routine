import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { PracticeMode, isSpecialMode } from '@/lib/practiceModes';
import { setBpmGoal } from '@/lib/library';
import { insertPracticeLog, updatePracticeLog } from '@/lib/practiceLogs';
import type { PracticeLogDetail } from '@/lib/types';
import { MIN_SAVED_SECONDS } from '@/lib/practiceDay';
import { track } from '@/lib/track';

export function usePracticeSession(mode: PracticeMode, routineId: string | null, activeExerciseId: string | null = null) {
  const [exerciseTimes, setExerciseTimes] = useState<Record<string, number>>({});
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  /** Something was played (or the timer was started by hand): from then on it is practice. */
  const [hasStarted, setHasStarted] = useState(false);
  const [routineName, setRoutineName] = useState<string>('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const startedRef = useRef(false);
  const sessionRef = useRef<Promise<string | null> | null>(null);

  const currentKey = activeExerciseId || 'free-mode';
  const elapsedSeconds = exerciseTimes[currentKey] || 0;

  // The session's row is created when practice starts, not when the player opens, so looking at
  // an exercise leaves no trace. A failed attempt is tried again the next time it is needed.
  const ensureSession = useCallback((): Promise<string | null> => {
    if (mode === 'free') return Promise.resolve(null);
    sessionRef.current ??= (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from('practice_sessions').insert({
        user_id: user.id,
        routine_id: routineId || null,
        started_at: new Date().toISOString(),
      }).select('id').maybeSingle();
      return data?.id ?? null;
    })().catch(() => null).then(id => {
      if (id) setSessionId(id);
      else sessionRef.current = null;
      return id;
    });
    return sessionRef.current;
  }, [mode, routineId]);

  /** First real action (play, metronome, using a tool, the timer's own button): the time starts. */
  const startPractice = useCallback(() => {
    if (mode === 'free' || startedRef.current) return;
    startedRef.current = true;
    setHasStarted(true);
    setIsTimerRunning(true);
    void ensureSession();
  }, [mode, ensureSession]);

  // Inside a routine already under way, the next exercise keeps counting (also after a pause).
  useEffect(() => {
    if (mode === 'routine' && startedRef.current) setIsTimerRunning(true);
  }, [activeExerciseId, mode]);

  useEffect(() => {
    if (mode !== 'routine' || !routineId) return;
    let isMounted = true;
    (async () => {
      const { data } = await supabase
        .from('routines')
        .select('title')
        .eq('id', routineId)
        .maybeSingle();
      if (isMounted && data) setRoutineName(data.title || '');
    })();
    return () => { isMounted = false; };
  }, [mode, routineId]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setExerciseTimes(prev => ({
          ...prev,
          [currentKey]: (prev[currentKey] || 0) + 1
        }));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, currentKey]);

  const toggleTimer = () => {
    if (!startedRef.current) startPractice();
    else setIsTimerRunning(prev => !prev);
  };

  const saveExerciseLog = async (
    providedExerciseId: string | undefined,
    bpmUsed: number | null,
    bpmGoal: number | null,
    routineExerciseId: string | null,
    overrideSeconds?: number,
    detail?: PracticeLogDetail | null
  ) => {
    let finalExerciseId = providedExerciseId;

    if (!finalExerciseId && isSpecialMode(mode)) {
      const { data } = await supabase
        .from('exercises')
        .select('id')
        .eq('kind', 'tool')
        .eq('slug', mode)
        .maybeSingle();

      if (data) finalExerciseId = data.id;
    }

    if (!finalExerciseId) throw new Error("Error BD: Ejercicio de sistema no encontrado");

    const timeToSave = overrideSeconds !== undefined ? overrideSeconds : (exerciseTimes[finalExerciseId] || 0);

    if (mode === 'free' || timeToSave === 0) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Error BD: Usuario no autenticado");

    const currentSessionId = await ensureSession();

    const { data: existingLog, error: fetchError } = await supabase
      .from('practice_logs')
      .select('id')
      .eq('session_id', currentSessionId)
      .eq('exercise_id', finalExerciseId)
      .maybeSingle();

    if (fetchError) throw new Error(`Error BD: ${fetchError.message}`);

    try {
      if (existingLog) {
        await updatePracticeLog(existingLog.id, { duration_seconds: timeToSave, bpm_used: bpmUsed }, detail);
      } else {
        await insertPracticeLog({
          user_id: user.id,
          exercise_id: finalExerciseId,
          session_id: currentSessionId,
          duration_seconds: timeToSave,
          bpm_used: bpmUsed,
          created_at: new Date().toISOString()
        }, detail);
      }
    } catch (err) {
      throw new Error(`Error BD: ${(err as { message?: string })?.message ?? String(err)}`);
    }

    if (bpmGoal !== null) {
      if (mode === 'routine' && routineExerciseId) {
        await supabase.from('routine_exercises')
          .update({ target_bpm: bpmGoal })
          .eq('id', routineExerciseId);
      } else {
        // Own exercise → its row; catalog score → the user's library item.
        await setBpmGoal(finalExerciseId, bpmGoal);
      }
    }
  };

  /**
   * Closes the session with the time practised (what the timer counted, not how long the page was
   * open). Null when there was nothing worth saving.
   */
  const finishSession = async (overrideTotalSeconds?: number): Promise<{ sessionId: string; seconds: number } | null> => {
    setIsTimerRunning(false);
    const seconds = overrideTotalSeconds ?? Object.values(exerciseTimes).reduce((a, n) => a + n, 0);
    if (!startedRef.current || seconds < MIN_SAVED_SECONDS) return null;
    const id = await ensureSession();
    if (!id) return null;

    await supabase.from('practice_sessions')
      .update({ ended_at: new Date().toISOString(), total_duration_seconds: seconds })
      .eq('id', id);
    // Week-one retention counts the days with a saved session
    track('session_saved', { mode, seconds });
    return { sessionId: id, seconds };
  };

  return {
    elapsedSeconds,
    isTimerRunning,
    hasStarted,
    routineName,
    sessionId,
    ensureSession,
    startPractice,
    toggleTimer,
    saveExerciseLog,
    finishSession,
  };
}
