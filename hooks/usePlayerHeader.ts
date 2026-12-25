"use client";

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useMetronome, clampBpm, isValidBpm } from './useMetronome';
import { goalBpm as resolveGoalBpm } from '@/lib/bpmGoal';
import { useTempoGoal } from './useTempoGoal';
import { Exercise } from '@/lib/types';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { PracticeMode, isTempoTool } from '@/lib/practiceModes';
import { MIN_SAVED_SECONDS } from '@/lib/practiceDay';
import { useTranslations } from 'next-intl';

/**
 * While the timer runs, what was practised is saved this often (outside routines, which save on
 * every step): "Finish" saves and closes, so there is no separate "save and keep going".
 * Saving updates the session's one log of the exercise, so it never counts time twice.
 */
const AUTOSAVE_MS = 60_000;

/** How long the "the time starts when you play" note stays (its fade-out in PlayerHeader.module.css). */
const TIMER_HINT_MS = 6500;

interface UsePlayerHeaderOptions {
    mode: PracticeMode;
    exercise: Exercise | null | undefined;
    routineTargetBpm: number | null;
    routineTargetDuration: number | null;
    elapsedSeconds: number;
    isTimerRunning: boolean;
    onToggleTimer: () => void;
    /** Practice has begun (see usePracticeSession): until then the timer waits. */
    hasStarted: boolean;
    /** Something is being played: the score or the metronome. */
    onPlaying: () => void;
    /** The session's id, once its row exists (it is created when practice starts). */
    onEnsureSession: () => Promise<string | null>;
    /** Some exercise of the routine already has time (its steps save on the way). */
    practisedInRoutine: boolean;
    onSaveExerciseLog: (cur: number | null, goal: number | null, secs?: number) => Promise<void>;
    onBpmChange: (bpm: number | null) => void;
    originalBpm: number | null | undefined;
    disableBpmInputs: boolean;
    initialSessionBpm?: number | null;
    /** A score is loaded (its tempo, originalBpm, is the real one). */
    isScoreLoaded?: boolean;
    /** alphaTab is playing (a tempo tool's generated score counts as playing to its tempo). */
    isScorePlaying?: boolean;
    /** Free practice: the file opened, so a new file starts at its own tempo. */
    fileName?: string | null;
    /** The tool's own tempo (a backing track's): the metronome starts from it. */
    toolTempo?: number | null;
    /** The guided first session: its goal is the score's tempo, the one its closing screen sets. */
    firstSession?: boolean;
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
    elapsedSeconds: propElapsedSeconds, isTimerRunning, onToggleTimer, hasStarted, onPlaying, onEnsureSession, practisedInRoutine,
    onSaveExerciseLog, onBpmChange, originalBpm, disableBpmInputs,
    initialSessionBpm, isScoreLoaded = false, isScorePlaying = false, fileName = null, toolTempo: trackTempo = null, firstSession = false,
}: UsePlayerHeaderOptions) {
    const t = useTranslations('PlayerHeader');

    const isRoutine = mode === 'routine';
    const isFree = mode === 'free';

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
    const autoPausedRef = useRef(false);
    const isTimerRunningRef = useRef(isTimerRunning);

    const [metronomeBpm, setMetronomeBpm] = useState<number>(100);
    // Logged / goal BPM only where there is something to log it to: free practice uses the metronome's own field.
    const showBpmInputs = !isFree && exercise?.has_bpm !== false;
    const showMetronome = exercise?.has_bpm === false || (mode === 'library' && !exercise?.file_url);
    // The exercise's one tempo: the metronome plays it and the score follows it (see GuitarPlayer).
    // With BPM tracking it is the logged BPM; without, the metronome's own field.
    const activeMetronomeBpm = showBpmInputs
        ? (parseInt(bpmCurrent) || originalBpm || exercise?.bpm_goal || exercise?.bpm_suggested || 100)
        : metronomeBpm;
    const metronome = useMetronome(activeMetronomeBpm);
    const { setIsMetronomePlaying, updateSettings: updateMetronomeSettings, updateTrainer } = metronome;
    const bpmEditable = showBpmInputs && !disableBpmInputs;

    // Tempo tools (speed, rhythm, scales) have no logged-BPM field: their log keeps the
    // metronome's tempo instead, once something was actually played to it in this exercise.
    const logsToolTempo = !showBpmInputs && exercise?.kind === 'tool' && isTempoTool(exercise?.slug);
    const tempoPlayedRef = useRef(false);
    useEffect(() => { tempoPlayedRef.current = false; }, [exercise?.id]);
    useEffect(() => {
        if (metronome.isMetronomePlaying || isScorePlaying) tempoPlayedRef.current = true;
    }, [metronome.isMetronomePlaying, isScorePlaying]);
    useEffect(() => {
        if (metronome.isMetronomePlaying || isScorePlaying) onPlaying();
    }, [metronome.isMetronomePlaying, isScorePlaying, onPlaying]);
    const toolTempo = (): number | null => (logsToolTempo && tempoPlayedRef.current ? metronome.baseBpm : null);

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

    const latestRef = useRef({ displaySeconds, bpmCurrent, bpmGoal, exercise, saved });
    useEffect(() => {
        latestRef.current = { displaySeconds, bpmCurrent, bpmGoal, exercise, saved };
    }, [displaySeconds, bpmCurrent, bpmGoal, exercise, saved]);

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

    // An exercise just opened: say for a moment what starts the time.
    useEffect(() => {
        if (isFree || hasStarted) { setShowTimerTooltip(false); return; }
        setShowTimerTooltip(true);
        tooltipTimerRef.current = setTimeout(() => setShowTimerTooltip(false), TIMER_HINT_MS);
        return () => { if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current); };
    }, [exercise?.id, isFree, hasStarted]);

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

    // One goal per exercise (lib/bpmGoal), in a routine too: with a tempo goal, its target (saved logs
    // write it back to the exercise, so both say the same).
    const tempoGoalTarget = tempoGoal.goal?.target_bpm ?? null;
    /** The goal BPM belongs to an active tempo goal: it is edited there, not typed in the header. */
    const goalBpmFromTempoGoal = !!tempoGoal.goal && !tempoGoal.goal.completed_at;
    const exerciseGoal = firstSession ? originalBpm : exercise?.bpm_goal;
    const goalFieldRef = useRef<{ exerciseId?: string; target: number | null }>({ target: null });
    useEffect(() => {
        const prev = goalFieldRef.current;
        goalFieldRef.current = { exerciseId: exercise?.id, target: tempoGoalTarget };
        if (disableBpmInputs || !showBpmInputs) { setBpmGoal(''); return; }
        // The tempo goal just deleted: its target was already copied to the exercise, the field keeps it
        // (the loaded exercise still has the goal BPM from before the tempo goal).
        if (tempoGoalTarget == null && prev.target != null && prev.exerciseId === exercise?.id) return;
        const goal = resolveGoalBpm({ tempoGoal: tempoGoalTarget, exercise: exerciseGoal, routine: isRoutine ? routineTargetBpm : null });
        setBpmGoal(goal?.toString() || '');
    }, [exercise?.id, exerciseGoal, routineTargetBpm, isRoutine, disableBpmInputs, showBpmInputs, tempoGoalTarget]);

    // Logged BPM taken from the score's tempo (no log, goal or edit yet): it follows the score
    // once that loads. Holds the value put there, so any other value means someone chose it.
    const bpmFromScoreRef = useRef<string | null>(null);
    const originalBpmRef = useRef(originalBpm);
    useEffect(() => { originalBpmRef.current = originalBpm; }, [originalBpm]);
    const fillBpmFromScore = (bpm: number | null | undefined) => {
        if (!bpm) { bpmFromScoreRef.current = null; setBpmCurrent(''); return; }
        bpmFromScoreRef.current = String(bpm);
        setBpmCurrent(String(bpm));
        onBpmChange(bpm);
    };

    useEffect(() => {
        let mounted = true;
        bpmFromScoreRef.current = null;
        if (disableBpmInputs || !exercise?.id || !showBpmInputs) {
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
            // Never logged: the score's tempo (the score may still be loading; see below).
            else fillBpmFromScore(originalBpmRef.current);
        })();
        return () => { mounted = false; };
    }, [exercise?.id, disableBpmInputs, showBpmInputs, initialSessionBpm]);

    // Follow the goal: on load and every time a milestone is cleared.
    useEffect(() => {
        goalBpmRef.current = goalBpm;
        if (goalBpm == null) return;
        bpmFromScoreRef.current = null;
        setBpmCurrent(String(goalBpm));
        onBpmChange(goalBpm);
        // onBpmChange is a state setter from the parent; re-running on it would be redundant.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [goalId, goalBpm]);

    // A score loaded: an empty BPM, or one only taken from the previous score, becomes its tempo.
    useEffect(() => {
        if (!originalBpm || disableBpmInputs || !showBpmInputs) return;
        if (!bpmCurrent || bpmCurrent === bpmFromScoreRef.current) fillBpmFromScore(originalBpm);
        // Only when the score's tempo arrives; bpmCurrent is read, not followed (typing must not refill it).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [originalBpm, disableBpmInputs, showBpmInputs]);

    // Tempo tools pick up where the last log left off (this session's first, then the last saved).
    const restoredTempoRef = useRef<string | null>(null);
    useEffect(() => {
        if (!logsToolTempo || !exercise?.id) return;
        const key = exercise.id;
        let alive = true;
        const restore = (bpm: number) => {
            if (!alive || !isValidBpm(bpm)) return;
            restoredTempoRef.current = key;
            setMetronomeBpm(clampBpm(bpm));
        };
        if (initialSessionBpm != null) { restore(initialSessionBpm); return; }
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user || !alive) return;
            const { data } = await supabase
                .from('practice_logs').select('bpm_used')
                .eq('exercise_id', key).eq('user_id', user.id).not('bpm_used', 'is', null)
                .order('created_at', { ascending: false }).limit(1).maybeSingle();
            if (data?.bpm_used) restore(data.bpm_used);
        })();
        return () => { alive = false; };
        // initialSessionBpm is read when the exercise changes, not followed.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [exercise?.id, logsToolTempo]);

    // No BPM tracking: the tempo starts at the score's own once it is loaded (once per exercise),
    // unless a tempo tool already restored its last tempo.
    const tempoFromScoreRef = useRef<string | null>(null);
    useEffect(() => {
        if (showBpmInputs || !isScoreLoaded || !originalBpm) return;
        // Free practice: once per file, so opening another one starts at its tempo.
        const key = exercise?.id || `free:${fileName ?? ''}`;
        if (tempoFromScoreRef.current === key || restoredTempoRef.current === key) return;
        tempoFromScoreRef.current = key;
        setMetronomeBpm(clampBpm(originalBpm));
    }, [showBpmInputs, isScoreLoaded, originalBpm, exercise?.id, fileName]);

    // A backing track brings its tempo (and typing another one in the panel changes it).
    useEffect(() => {
        if (!showBpmInputs && trackTempo && isValidBpm(trackTempo)) setMetronomeBpm(clampBpm(trackTempo));
    }, [showBpmInputs, trackTempo]);

    // Seconds of this exercise already saved (by the autosave or "Finish").
    const savedSecondsRef = useRef(0);
    useEffect(() => { savedSecondsRef.current = 0; }, [currentExerciseKey]);
    const hasUnsaved = () => {
        const { displaySeconds, saved } = latestRef.current;
        return !saved && displaySeconds - savedSecondsRef.current >= MIN_SAVED_SECONDS;
    };

    useEffect(() => {
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            if (hasUnsaved()) { e.preventDefault(); e.returnValue = ''; }
        };
        const onLinkClick = (e: MouseEvent) => {
            const anchor = (e.target as HTMLElement).closest('a');
            if (!anchor || anchor.target === '_blank' || anchor.href === window.location.href) return;
            if (hasUnsaved()) {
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
        if (!exercise || secs < MIN_SAVED_SECONDS) return;
        if (!isRoutine) savedSecondsRef.current = secs;
        const parsedCur = parseInt(cur);
        const bpmUsed = !isNaN(parsedCur) && parsedCur > 0 ? parsedCur : (originalBpm || exercise.bpm_goal || null);
        const bpmGoalVal = goal ? parseInt(goal) : null;
        await onSaveExerciseLog(
            !showBpmInputs ? toolTempo() : disableBpmInputs ? null : bpmUsed,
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

    // Autosave while practising (not in routines: their steps add up locally and save at the end).
    const autoSaveRef = useRef(_autoSave);
    useEffect(() => { autoSaveRef.current = _autoSave; });
    useEffect(() => {
        if (isRoutine || isFree || !isTimerRunning) return;
        const id = window.setInterval(() => {
            const { displaySeconds, bpmCurrent, bpmGoal } = latestRef.current;
            if (displaySeconds - savedSecondsRef.current < MIN_SAVED_SECONDS) return;
            void autoSaveRef.current(displaySeconds, bpmCurrent, bpmGoal);
        }, AUTOSAVE_MS);
        return () => window.clearInterval(id);
    }, [isRoutine, isFree, isTimerRunning]);

    const handleCloseClick = async (onEndSession: (secs?: number) => void) => {
        if (isFree) { onEndSession(); return; }
        if (!isRoutine) {
            if (displaySeconds - savedSecondsRef.current >= MIN_SAVED_SECONDS && !saved)
                await _autoSave(displaySeconds, bpmCurrent, bpmGoal);
            onEndSession(); return;
        }
        if (isTimerRunning) onToggleTimer();
        await _autoSave(displaySeconds, bpmCurrent, bpmGoal);
        // Nothing practised in the whole routine: nothing to review.
        if (!practisedInRoutine && displaySeconds < MIN_SAVED_SECONDS) { onEndSession(0); return; }
        if (!(await onEnsureSession())) { onEndSession(); return; }
        emitAppEvent(APP_EVENTS.OPEN_END_ROUTINE_MODAL);
        setShowEndModal(true);
    };

    const handleSave = async () => {
        if (!exercise || isRoutine) return;
        setErrorMsg(''); setIsSaving(true);
        try {
            let cur: number | null = null, goal: number | null = null;
            if (!disableBpmInputs && showBpmInputs) {
                // Left empty: the tempo the metronome and the score play at.
                cur = bpmCurrent.trim() ? parseInt(bpmCurrent) : activeMetronomeBpm;
                if (isNaN(cur) || cur <= 0) throw new Error(t('errors.invalidBpm'));
                goal = bpmGoal ? parseInt(bpmGoal) : null;
            } else if (!showBpmInputs) {
                cur = toolTempo();
            }

            await onSaveExerciseLog(cur, isNaN(goal as number) ? null : goal, displaySeconds);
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

    /** Sets the exercise's tempo from elsewhere (the score's tempo control). */
    const setTempo = (bpm: number) => {
        const next = clampBpm(bpm);
        if (!showBpmInputs) { setMetronomeBpm(next); return; }
        if (!bpmEditable) return;
        bpmFromScoreRef.current = null;
        setBpmCurrent(String(next));
        onBpmChange(next);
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


    return {
        bpmCurrent, setBpmCurrent,
        bpmGoal, setBpmGoal,
        isSaving, saved, errorMsg,
        timerDone, showEndModal, setShowEndModal,
        displaySeconds, timerPct, showTimerTooltip,
        metronomeBpm, setMetronomeBpm,
        isRoutine, isFree,
        showBpmInputs, showMetronome, bpmSuggested,
        metronome, nudgeMetronomeBpm, resetMetronomeTempo, setTempo,
        tempoGoal, goalEnabled, goToGoalTempo, goalBpmFromTempoGoal,
        handleNext, handlePrev,
        handleCloseClick, handleSave,
    };
}