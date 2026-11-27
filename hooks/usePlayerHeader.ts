"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useMetronome, clampBpm, isValidBpm } from './useMetronome';
import { useTempoGoal } from './useTempoGoal';
import { useExerciseActions } from './useExerciseActions';
import { Exercise } from '@/lib/types';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { PracticeMode } from '@/lib/practiceModes';
import { useTranslations } from 'next-intl';

interface UsePlayerHeaderOptions {
    mode: PracticeMode;
    exercise: Exercise | null | undefined;
    routineTargetBpm: number | null;
    routineTargetDuration: number | null;
    elapsedSeconds: number;
    isTimerRunning: boolean;
    onToggleTimer: () => void;
    onSaveExerciseLog: (cur: number | null, goal: number | null, secs?: number) => Promise<void>;
    onBpmChange: (bpm: number | null) => void;
    originalBpm: number | null | undefined;
    sessionId: string | null | undefined;
    disableBpmInputs: boolean;
    initialSessionBpm?: number | null;
}

function playTimerAlert() {
    try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        [880, 1046, 1318].forEach((freq, i) => {
            const osc = ctx.createOscillator(), gain = ctx.createGain();
            osc.connect(gain); gain.connect(ctx.destination);
            osc.type = 'sine'; osc.frequency.value = freq;
            const t = ctx.currentTime + i * 0.2;
            gain.gain.setValueAtTime(0, t);
            gain.gain.linearRampToValueAtTime(0.3, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
            osc.start(t); osc.stop(t + 0.18);
        });
        setTimeout(() => ctx.close(), 900);
    } catch { }
}

export function usePlayerHeader({
    mode, exercise, routineTargetBpm, routineTargetDuration,
    elapsedSeconds: propElapsedSeconds, isTimerRunning, onToggleTimer,
    onSaveExerciseLog, onBpmChange, originalBpm, sessionId, disableBpmInputs,
    initialSessionBpm
}: UsePlayerHeaderOptions) {
    const router = useRouter();
    const t = useTranslations('PlayerHeader');
    const { checkLimitAndFork } = useExerciseActions();

    const isRoutine = mode === 'routine';
    const isFree = mode === 'free';
    const isPreviewMode = exercise?.is_system === true && exercise?.file_url != null;

    const [bpmCurrent, setBpmCurrent] = useState('');
    const [bpmGoal, setBpmGoal] = useState('');

    const [isSaving, setIsSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const [timerDone, setTimerDone] = useState(false);
    const [showEndModal, setShowEndModal] = useState(false);
    const [exerciseTimes, setExerciseTimes] = useState<Record<string, number>>({});
    const [showTimerTooltip, setShowTimerTooltip] = useState(false);

    const alertedRef = useRef(false);
    const tooltipTimerRef = useRef<NodeJS.Timeout | null>(null);
    const shownForExerciseRef = useRef<string | null>(null);
    const autoPausedRef = useRef(false);
    const isTimerRunningRef = useRef(isTimerRunning);

    const [metronomeBpm, setMetronomeBpm] = useState<number>(100);
    const showBpmInputs = exercise?.has_bpm !== false;
    const showMetronome = exercise?.has_bpm === false || (mode === 'library' && !exercise?.file_url);
    const activeMetronomeBpm = showBpmInputs
        ? (parseInt(bpmCurrent) || exercise?.bpm_goal || exercise?.bpm_suggested || 100)
        : metronomeBpm;
    const metronome = useMetronome(activeMetronomeBpm);
    const { setIsMetronomePlaying, updateSettings: updateMetronomeSettings, updateTrainer } = metronome;
    const bpmEditable = showBpmInputs && !disableBpmInputs && !isPreviewMode;

    // Tempo goal of this exercise: while one is active, the player sits on its milestone tempo.
    const goalEnabled = bpmEditable && !!exercise?.id && !isFree;
    const tempoGoal = useTempoGoal(exercise?.id, goalEnabled);
    const goalId = tempoGoal.goal?.id;
    const goalBpm = tempoGoal.goal?.current_bpm ?? null;
    const goalBpmRef = useRef<number | null>(null);

    const currentExerciseKey = exercise?.id || 'free-mode';
    const displaySeconds = exerciseTimes[currentExerciseKey] !== undefined
        ? exerciseTimes[currentExerciseKey] : propElapsedSeconds;
    const timerPct = routineTargetDuration ? Math.min(100, (displaySeconds / routineTargetDuration) * 100) : null;
    const bpmSuggested = exercise?.bpm_suggested || (exercise as any)?.bpm_initial || null;

    const latestRef = useRef({ displaySeconds, bpmCurrent, bpmGoal, exercise, saved, isPreviewMode });
    useEffect(() => {
        latestRef.current = { displaySeconds, bpmCurrent, bpmGoal, exercise, saved, isPreviewMode };
    }, [displaySeconds, bpmCurrent, bpmGoal, exercise, saved, isPreviewMode]);

    useEffect(() => { isTimerRunningRef.current = isTimerRunning; }, [isTimerRunning]);

    useEffect(() => {
        const handle = () => {
            if (document.hidden) {
                if (isTimerRunningRef.current) { onToggleTimer(); autoPausedRef.current = true; }
            } else {
                if (autoPausedRef.current) { if (!isTimerRunningRef.current) onToggleTimer(); autoPausedRef.current = false; }
            }
        };
        document.addEventListener('visibilitychange', handle);
        return () => document.removeEventListener('visibilitychange', handle);
    }, [onToggleTimer]);

    useEffect(() => {
        if (!isRoutine || !isTimerRunning) return;
        const key = exercise?.id || 'unknown';
        if (shownForExerciseRef.current === key) return;
        shownForExerciseRef.current = key;
        setShowTimerTooltip(true);
        tooltipTimerRef.current = setTimeout(() => setShowTimerTooltip(false), 3500);
        return () => { if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current); };
    }, [isTimerRunning, exercise?.id, isRoutine]);

    useEffect(() => {
        alertedRef.current = false;
        setTimerDone(false);
        setIsMetronomePlaying(false);
        updateMetronomeSettings({ speedPct: 100 });
        // rampTarget 0 = "not chosen yet": the controls default it to this exercise's goal.
        updateTrainer({ mode: 'off', rampTarget: 0 });
    }, [exercise?.id, setIsMetronomePlaying, updateMetronomeSettings, updateTrainer]);

    useEffect(() => {
        if (routineTargetDuration && displaySeconds > 0 && displaySeconds >= routineTargetDuration && !alertedRef.current) {
            alertedRef.current = true;
            setTimerDone(true);
            playTimerAlert();
            setTimeout(() => setTimerDone(false), 4000);
        }
    }, [displaySeconds, routineTargetDuration]);

    useEffect(() => {
        if (isTimerRunning)
            setExerciseTimes(prev => ({ ...prev, [currentExerciseKey]: propElapsedSeconds }));
    }, [propElapsedSeconds, isTimerRunning, currentExerciseKey]);

    useEffect(() => {
        if (disableBpmInputs || !showBpmInputs || isPreviewMode) { setBpmGoal(''); return; }
        const goal = isRoutine && routineTargetBpm != null ? routineTargetBpm : exercise?.bpm_goal;
        setBpmGoal(goal?.toString() || '');
    }, [exercise?.id, routineTargetBpm, mode, disableBpmInputs, showBpmInputs, isPreviewMode]);

    useEffect(() => {
        let mounted = true;
        if (disableBpmInputs || !exercise?.id || !showBpmInputs || isPreviewMode) {
            setBpmCurrent(''); onBpmChange(null); return;
        }

        if (initialSessionBpm != null) {
            setBpmCurrent(initialSessionBpm.toString());
            onBpmChange(initialSessionBpm);
            return;
        }

        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user || !mounted) return;
            const { data } = await supabase
                .from('practice_logs').select('bpm_used')
                .eq('exercise_id', exercise.id).eq('user_id', user.id)
                .order('created_at', { ascending: false }).limit(1).maybeSingle();
            // An active tempo goal already set the tempo: the last logged BPM must not override it.
            if (!mounted || goalBpmRef.current != null) return;
            if (data?.bpm_used) { setBpmCurrent(data.bpm_used.toString()); onBpmChange(data.bpm_used); }
            else setBpmCurrent('');
        })();
        return () => { mounted = false; };
    }, [exercise?.id, disableBpmInputs, showBpmInputs, isPreviewMode, initialSessionBpm]);

    // Follow the goal: on load and every time a milestone is cleared.
    useEffect(() => {
        goalBpmRef.current = goalBpm;
        if (goalBpm == null) return;
        setBpmCurrent(String(goalBpm));
        onBpmChange(goalBpm);
        // onBpmChange is a state setter from the parent; re-running on it would be redundant.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [goalId, goalBpm]);

    useEffect(() => {
        if (originalBpm && !bpmCurrent && !disableBpmInputs && showBpmInputs && !isPreviewMode) {
            setBpmCurrent(originalBpm.toString());
            onBpmChange(originalBpm);
        }
    }, [originalBpm, disableBpmInputs, showBpmInputs, isPreviewMode]);

    useEffect(() => {
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            const { displaySeconds, saved, isPreviewMode } = latestRef.current;
            if (displaySeconds >= 5 && !saved && !isPreviewMode) { e.preventDefault(); e.returnValue = ''; }
        };
        const onLinkClick = (e: MouseEvent) => {
            const anchor = (e.target as HTMLElement).closest('a');
            if (!anchor || anchor.target === '_blank' || anchor.href === window.location.href) return;
            const { displaySeconds, saved, isPreviewMode } = latestRef.current;
            if (displaySeconds >= 5 && !saved && !isPreviewMode) {
                if (!window.confirm(t('alerts.unsavedTime'))) { e.preventDefault(); e.stopPropagation(); }
            }
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        document.addEventListener('click', onLinkClick, true);
        return () => {
            window.removeEventListener('beforeunload', onBeforeUnload);
            document.removeEventListener('click', onLinkClick, true);
        };
    }, [t]);

    const _autoSave = async (secs: number, cur: string, goal: string) => {
        if (!exercise || secs < 5 || isPreviewMode) return;
        const parsedCur = parseInt(cur);
        const bpmUsed = !isNaN(parsedCur) && parsedCur > 0 ? parsedCur : (originalBpm || exercise.bpm_goal || null);
        const bpmGoalVal = goal ? parseInt(goal) : null;
        await onSaveExerciseLog(
            disableBpmInputs || !showBpmInputs ? null : bpmUsed,
            disableBpmInputs || !showBpmInputs || isNaN(bpmGoalVal as number) ? null : bpmGoalVal,
            secs,
        ).catch(err => { console.error('Error auto-saving exercise log:', err); });
    };

    const handleNext = async (onNext: () => void) => {
        if (isRoutine) await _autoSave(displaySeconds, bpmCurrent, bpmGoal);
        onNext();
    };

    const handlePrev = async (onPrev: () => void) => {
        if (isRoutine) await _autoSave(displaySeconds, bpmCurrent, bpmGoal);
        onPrev();
    };

    const handleCloseClick = async (onEndSession: (secs?: number) => void) => {
        if (isFree) { onEndSession(); return; }
        if (!isRoutine) {
            if (displaySeconds >= 5 && !saved && !isPreviewMode)
                await _autoSave(displaySeconds, bpmCurrent, bpmGoal);
            onEndSession(); return;
        }
        if (isTimerRunning) onToggleTimer();
        if (!isPreviewMode) await _autoSave(displaySeconds, bpmCurrent, bpmGoal);
        if (!sessionId) { onEndSession(); return; }
        emitAppEvent(APP_EVENTS.OPEN_END_ROUTINE_MODAL);
        setShowEndModal(true);
    };

    const handleSave = async () => {
        if (!exercise || isRoutine || isPreviewMode) return;
        setErrorMsg(''); setIsSaving(true);
        try {
            let cur: number | null = null, goal: number | null = null;
            if (!disableBpmInputs && showBpmInputs) {
                cur = parseInt(bpmCurrent);
                if (isNaN(cur) || cur <= 0) throw new Error(t('errors.invalidBpm'));
                goal = bpmGoal ? parseInt(bpmGoal) : null;
            }

            let secondsToSave = displaySeconds;
            if (secondsToSave > 0 && secondsToSave < 60) {
                secondsToSave = 60;
            }

            await onSaveExerciseLog(cur, isNaN(goal as number) ? null : goal, secondsToSave);
            setSaved(true); setTimeout(() => setSaved(false), 2500);
        } catch (err: any) {
            setErrorMsg(err.message || t('errors.saveError'));
        } finally { setIsSaving(false); }
    };

    /** Keyboard tempo nudge: edits the logged BPM when it is editable, else the standalone metronome BPM. */
    const nudgeMetronomeBpm = (delta: number): boolean => {
        if (bpmEditable) {
            const next = clampBpm((parseInt(bpmCurrent) || activeMetronomeBpm) + delta);
            setBpmCurrent(String(next));
            onBpmChange(next);
            return true;
        }
        if (!showBpmInputs) {
            setMetronomeBpm(prev => clampBpm((prev || 100) + delta));
            return true;
        }
        return false;
    };

    /** Back to full speed (trainer off) and, when the exercise has one, its suggested tempo. */
    const resetMetronomeTempo = () => {
        updateMetronomeSettings({ speedPct: 100 });
        updateTrainer({ mode: 'off' });
        const recommended = bpmSuggested || originalBpm || exercise?.bpm_goal;
        if (bpmEditable && recommended && isValidBpm(recommended)) {
            setBpmCurrent(String(recommended));
            onBpmChange(recommended);
        }
    };

    /** Back on the goal's milestone tempo at full speed, so runs count. */
    const goToGoalTempo = (bpm: number) => {
        updateMetronomeSettings({ speedPct: 100 });
        updateTrainer({ mode: 'off' });
        if (!bpmEditable) return;
        setBpmCurrent(String(bpm));
        onBpmChange(bpm);
    };

    const handleSaveToLibrary = async () => {
        if (!exercise) return;
        // Reuses the library fork flow: tier limits, pro modal and de-duplication of existing copies
        const newId = await checkLimitAndFork(exercise);
        if (newId) router.push(`/practice?id=${newId}`);
    };

    return {
        bpmCurrent, setBpmCurrent,
        bpmGoal, setBpmGoal,
        isSaving, saved, errorMsg,
        timerDone, showEndModal, setShowEndModal,
        displaySeconds, timerPct, showTimerTooltip,
        metronomeBpm, setMetronomeBpm,
        isPreviewMode, isRoutine, isFree,
        showBpmInputs, showMetronome, bpmSuggested,
        metronome, nudgeMetronomeBpm, resetMetronomeTempo,
        tempoGoal, goalEnabled, goToGoalTempo,
        handleNext, handlePrev,
        handleCloseClick, handleSave, handleSaveToLibrary,
    };
}