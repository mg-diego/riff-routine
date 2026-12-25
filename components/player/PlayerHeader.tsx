"use client";

import { useEffect, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Exercise, SessionLogDraft } from '@/lib/types';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import type { TimerStatus } from '@/lib/practiceIdle';
import { isSpecialMode, PracticeMode } from '@/lib/practiceModes';
import { formatClock } from '@/lib/utils';
import { DropZone } from './DropZone';
import { EndSessionModal } from './EndSessionModal';
import { ClickOnlyStatus, MetronomeControls } from './MetronomeControls';
import { MetronomeStage } from './MetronomeStage';
import { TempoControl } from './TempoControl';
import { LineInputControls } from './LineInputControls';
import { RhythmResultBar } from './RhythmResultBar';
import { TunerControls } from './TunerControls';
import { FirstSessionCoach } from './FirstSessionCoach';
import { TempoGoalBar } from '@/components/goals/TempoGoalBar';
import { useTranslations } from 'next-intl';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { usePlayerHeader } from '@/hooks/usePlayerHeader';
import { useLineInput } from '@/hooks/useLineInput';
import { useRhythmEval, type MetronomeTarget } from '@/hooks/useRhythmEval';
import { useScoreRhythm } from '@/hooks/useScoreRhythm';
import { usePassHistory } from '@/hooks/usePassHistory';
import { useTakePlayer } from '@/hooks/useTakePlayer';
import { takeTimeline } from '@/lib/take';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import type { ScoreRhythmView } from '@/lib/scoreRhythm';
import { RoutineListItem } from '@/hooks/usePlayerContext';
import styles from './PlayerHeader.module.css';
import { cx } from '@/lib/cx';
import { savePassExport } from '@/lib/passExport';
import { inputHearsSpeakers } from '@/lib/inputKind';
import { readAnswers, type RoomGuide } from '@/lib/firstSession';
import { setTakeSetupHandler, setTakeState } from '@/lib/takeMode';

/**
 * Where the sidebar takes the click's settings, what "Click only" plays and the guitar's input. Their
 * state (metronome, input, evaluation) lives here, so they are drawn there through a portal.
 */
export interface SidebarSlots {
    clickSettings: HTMLElement | null;
    clickOnly: HTMLElement | null;
    input: HTMLElement | null;
}

/** The metronome, for the sidebar's "Click only". */
export interface ClickPlayer {
    toggle: (countIn: boolean) => void;
    stop: () => void;
}

interface PlayerHeaderProps {
    mode: PracticeMode;
    routineList: RoutineListItem[];
    routineLength: number;
    currentIndex: number;
    onPrev: () => void;
    onNext: () => void;
    onEndSession: (overrideTotalSeconds?: number) => void;
    exercise?: Exercise | null;
    routineTargetBpm?: number | null;
    routineTargetDuration?: number | null;
    elapsedSeconds: number;
    isTimerRunning: boolean;
    onToggleTimer: () => void;
    /** The timer's own button (started by hand, silence doesn't pause it). */
    onTimerButton: () => void;
    timerStatus: TimerStatus;
    /** "Keep counting", on the notice of the pause after a minute with nobody playing. */
    onKeepCounting: () => void;
    /** A note was heard from the guitar: someone is practising. */
    onGuitarNote: () => void;
    onPlaying: () => void;
    onEnsureSession: () => Promise<string | null>;
    /** The tool's own tempo (a backing track's), for the metronome. */
    toolTempo?: number | null;
    onSaveExerciseLog: (currentBpm: number | null, goalBpm: number | null, overrideSeconds?: number) => Promise<void>;
    onBpmChange?: (bpm: number | null) => void;
    originalBpm?: number | null;
    routineName?: string;
    fileName?: string | null;
    onFileLoaded?: (file: File) => void;
    sessionId?: string | null;
    disableBpmInputs?: boolean;
    localSessionLogs: Record<string, SessionLogDraft>;
    /** alphaTab has a score loaded: its own shortcuts own Space/Enter then. */
    isScoreLoaded?: boolean;
    /** alphaTab is playing: the header metronome stops (never two clocks at once). */
    isScorePlaying?: boolean;
    /** What metronome runs are evaluated against with the line input on (grid, or the speed tab's pattern). */
    metronomeTarget?: MetronomeTarget;
    /** The line input (and its results) only where there is something to score against: not in improvisation, ear training… */
    rhythmEvalEnabled?: boolean;
    /** Off in tools that keep their own time (chord loop, recording): the header then only keeps the tuner. */
    metronomeEnabled?: boolean;
    tunerEnabled?: boolean;
    /** The metronome is what this screen plays (a PDF, scales): its button is the main one. */
    metronomePrimary?: boolean;
    /** Null where there is no sidebar: the metronome and the input then show in the header. */
    sidebarSlots: SidebarSlots | null;
    /** With no score on screen: where the metronome shows in large, instead of in the header. */
    stageSlot?: HTMLElement | null;
    clickRef: RefObject<ClickPlayer | null>;
    /** The input's panel opened: it shows beside the sidebar, which may be folded. */
    onInputPanelOpen?: () => void;
    /** The exercise's tempo (what the metronome plays before its slow-down; the score follows it), whenever it changes. */
    onMetronomeTempo?: (bpm: number) => void;
    /** alphaTab: with a Guitar Pro score loaded, its playbacks are evaluated against the score's notes. */
    apiRef?: AlphaTabApiRef;
    /** Result of the last score playback (null when there is none), to draw on the tab. */
    onScoreRhythm?: (view: ScoreRhythmView | null) => void;
    /** The header metronome started or stopped (tool panels fold while something plays). */
    onMetronomePlaying?: (playing: boolean) => void;
    /** The guided first session (?first=1): a step-by-step card under the bar. */
    firstSession?: boolean;
    /** The guided session's "play along" step started. */
    onPlayAlong?: () => void;
    /** While the guide leads, only what its steps use shows (null = everything). */
    guide?: RoomGuide | null;
    /** The guide was closed: show everything. */
    onGuideDismiss?: () => void;
}

const GRID_TARGET: MetronomeTarget = { kind: 'grid' };
const NOOP = () => { };

function TitleSection({ isFree, isRoutine, routineName, modeLabel, exercise, fileName, onFileLoaded, t }: any) {
    // Free practice: the drop chip only once a file is open (the body has the big drop target before that)
    if (isFree) return (
        <div className={styles.block}>
            {fileName && <DropZone onFileLoaded={onFileLoaded ?? (() => { })} fileName={fileName} />}
        </div>
    );

    return (
        <div className={styles['ph-title-stack']}>
            {/* Small line above the name: what kind of session (or which routine) and the level. */}
            <div className={styles['ph-kicker']}>
                {isRoutine && routineName
                    ? routineName : modeLabel}
                {exercise?.difficulty && (
                    <>{' · '}<span style={{ color: DIFFICULTY_COLORS[exercise.difficulty] }}>{t('labels.level', { diff: exercise.difficulty })}</span></>
                )}
            </div>
            <h1 className={styles['ph-title']} title={exercise?.title || fileName || t('labels.noFile')}>
                {exercise?.title || fileName || t('labels.loading')}
            </h1>
        </div>
    );
}

function RoutineNavigation({ currentIndex, routineLength, nextTitle, onPrev, onNext, t }: {
    currentIndex: number; routineLength: number;
    /** The next exercise's name (null on the last one). */
    nextTitle: string | null;
    onPrev: () => void; onNext: () => void; t: ReturnType<typeof useTranslations>;
}) {
    return (
        <div className={styles['ph-routine-nav']}>
            <button type="button" className={styles['ph-nav-btn']} onClick={onPrev} disabled={currentIndex === 0}
                aria-label={t('labels.prevExercise')} title={t('labels.prevExercise')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="15 18 9 12 15 6" /></svg>
            </button>
            <div className={styles['ph-nav-counter']}>{currentIndex + 1} / {routineLength}</div>
            {nextTitle !== null && (
                <button type="button" className={cx(styles['ph-nav-btn'], styles.navNext)} onClick={onNext}
                    aria-label={t('labels.nextExercise', { title: nextTitle })} title={t('labels.nextExercise', { title: nextTitle })}>
                    <span className={styles.navNextText}>{t('labels.next')}</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="9 18 15 12 9 6" /></svg>
                </button>
            )}
        </div>
    );
}

export function PlayerHeader({
    mode, routineList, routineLength, currentIndex, onPrev, onNext, onEndSession,
    exercise, routineTargetBpm = null, routineTargetDuration = null,
    elapsedSeconds, isTimerRunning, onToggleTimer, onTimerButton, timerStatus, onKeepCounting, onGuitarNote, onPlaying, onEnsureSession, toolTempo = null,
    onSaveExerciseLog, onBpmChange = NOOP, originalBpm, routineName,
    fileName, onFileLoaded, sessionId, disableBpmInputs = false, localSessionLogs,
    isScoreLoaded = false, isScorePlaying = false, metronomeTarget = GRID_TARGET, rhythmEvalEnabled = true, metronomeEnabled = true, tunerEnabled = true,
    metronomePrimary = false, sidebarSlots, stageSlot = null, clickRef, onInputPanelOpen, onMetronomeTempo,
    apiRef, onScoreRhythm, onMetronomePlaying, firstSession = false, onPlayAlong, guide = null, onGuideDismiss,
}: PlayerHeaderProps) {
    const t = useTranslations('PlayerHeader');

    // What kind of session this is. A tool's title already names the tool, so its pill
    // names the section it lives in (Training) instead of repeating the title.
    const modeLabel = isSpecialMode(mode) ? t('modes.training')
        : mode === 'library' || mode === 'routine' ? t(`modes.${mode}`)
        : t('modes.free');

    const { formatExercise } = useTranslatedExercise();
    const nextExercise = routineList[currentIndex + 1]?.exercises;
    const nextTitle = nextExercise ? formatExercise(nextExercise).title : null;

    const hasFile = !!(exercise?.file_url || fileName);
    const isLocalPdf = fileName?.toLowerCase().endsWith('.pdf');
    const isDbPdf = exercise?.file_type === 'pdf' || !!(exercise?.file_url?.toLowerCase().includes('.pdf'));
    const isPdf = isDbPdf || isLocalPdf;

    const {
        bpmCurrent, setBpmCurrent, bpmGoal, setBpmGoal,
        errorMsg,
        timerDone, showEndModal, setShowEndModal,
        displaySeconds, timerPct, resumeOnBack,
        metronomeBpm, setMetronomeBpm,
        isRoutine, isFree,
        showBpmInputs, bpmSuggested,
        metronome, nudgeMetronomeBpm, resetMetronomeTempo, setTempo,
        tempoGoal, goalEnabled, goToGoalTempo, goalBpmFromTempoGoal,
        handleNext, handlePrev, handleCloseClick,
    } = usePlayerHeader({
        mode, exercise, routineTargetBpm, routineTargetDuration,
        elapsedSeconds, isTimerRunning, onToggleTimer, onPlaying, onEnsureSession, toolTempo,
        practisedInRoutine: Object.values(localSessionLogs).some(l => l.seconds > 0),
        onSaveExerciseLog, onBpmChange, originalBpm, disableBpmInputs, initialSessionBpm: localSessionLogs[exercise?.id || '']?.bpm,
        isScoreLoaded, isScorePlaying, fileName, firstSession,
    });

    // Always there (also next to a Guitar Pro score, as a click of its own), except in tools that keep their own time.
    const shouldShowMetronome = metronomeEnabled;
    const { isMetronomePlaying, handleToggleMetronome, setIsMetronomePlaying, toggleWithCountIn } = metronome;
    useEffect(() => {
        clickRef.current = { toggle: toggleWithCountIn, stop: () => setIsMetronomePlaying(false) };
        return () => { clickRef.current = null; };
    }, [clickRef, toggleWithCountIn, setIsMetronomePlaying]);

    // Only one clock at a time: playing the score stops the metronome, starting the metronome pauses the score.
    const isScorePlayingRef = useRef(isScorePlaying);
    useEffect(() => {
        isScorePlayingRef.current = isScorePlaying;
        if (isScorePlaying) setIsMetronomePlaying(false);
    }, [isScorePlaying, setIsMetronomePlaying]);
    useEffect(() => {
        if (isMetronomePlaying && isScorePlayingRef.current) apiRef?.current?.pause();
    }, [isMetronomePlaying, apiRef]);

    useEffect(() => { onMetronomePlaying?.(isMetronomePlaying); }, [isMetronomePlaying, onMetronomePlaying]);

    const metronomeBaseBpm = metronome.baseBpm;
    // Shares of a Guitar Pro file's tempo, where the tempo can be edited (a generated lick's
    // "own" tempo is just the metronome's when it was made).
    const showTempoPresets = !guide && hasFile && !isPdf && isScoreLoaded && !!originalBpm && (!showBpmInputs || !disableBpmInputs);
    useEffect(() => { onMetronomeTempo?.(metronomeBaseBpm); }, [metronomeBaseBpm, onMetronomeTempo]);

    const lineInput = useLineInput(metronome.getAudioContext);
    const { status: inputStatus, subscribe: subscribeInput, panelOpen: inputPanelOpen } = lineInput;
    // A note from the guitar is practising, even with nothing playing.
    useEffect(() => {
        if (inputStatus !== 'on') return;
        return subscribeInput(m => { if (m.type === 'onset') onGuitarNote(); });
    }, [inputStatus, subscribeInput, onGuitarNote]);
    useEffect(() => { if (inputPanelOpen) onInputPanelOpen?.(); }, [inputPanelOpen, onInputPanelOpen]);
    // The exercise has its own Guitar Pro file: only its playbacks are evaluated. The header
    // metronome is then just a click to practise along to, so it doesn't skew the metrics.
    const hasScoreFile = hasFile && !isPdf;
    const metronomeEvalOn = shouldShowMetronome && rhythmEvalEnabled && !hasScoreFile;
    const rhythm = useRhythmEval(metronome, lineInput, metronomeTarget, metronomeEvalOn);
    // Guitar Pro on screen: alphaTab playbacks are scored against the notes of the part. Free practice
    // too: it is scored and shown, just not saved (no exercise to keep it under).
    const scoreActive = rhythmEvalEnabled && !!apiRef && isScoreLoaded && !isPdf;
    // Takes (lib/takeMode): the sidebar's Record button starts one; the input's state decides whether it can and
    // whether the evaluated part has to be muted for it (a microphone hears the speakers).
    const takeReady = scoreActive && lineInput.status === 'on';
    // From the device's label alone (kept while switching devices): a take in course mutes or unmutes with it.
    const takeHearsSpeakers = scoreActive && inputHearsSpeakers(lineInput.activeLabel, readAnswers()?.audio);
    useEffect(() => { setTakeState({ ready: takeReady, hearsSpeakers: takeHearsSpeakers }); }, [takeReady, takeHearsSpeakers]);
    const { setPanelOpen: setInputPanelOpen } = lineInput;
    useEffect(() => {
        if (!scoreActive) return;
        setTakeSetupHandler(() => setInputPanelOpen(true));
        return () => setTakeSetupHandler(null);
    }, [scoreActive, setInputPanelOpen]);
    // The line input (right side): wherever there is something to score against. With a Guitar Pro
    // file, its playbacks; otherwise the metronome's runs (or a generated score without a metronome).
    const showLineInput = rhythmEvalEnabled && (hasScoreFile ? scoreActive : shouldShowMetronome || scoreActive);
    const lineInputContext = hasScoreFile || !shouldShowMetronome ? 'score' : metronomeTarget.kind;
    const scoreRhythm = useScoreRhythm({ apiRef, active: scoreActive, input: lineInput, getAudioContext: metronome.getAudioContext });
    const scoreRun = scoreActive ? scoreRhythm.run : null;
    const scoreView = scoreActive ? scoreRhythm.view : null;
    useEffect(() => { onScoreRhythm?.(scoreView); }, [scoreView, onScoreRhythm]);
    // The latest run wins (ids are shared by both evaluators).
    const metronomeRun = metronomeEvalOn ? rhythm.run : null;
    const rhythmRun = !scoreRun ? metronomeRun : !metronomeRun ? scoreRun : scoreRun.id > metronomeRun.id ? scoreRun : metronomeRun;
    const { dismiss: dismissMetronomeRun } = rhythm;
    const { dismiss: dismissScoreRun } = scoreRhythm;
    const dismissRhythmRun = () => { dismissMetronomeRun(); dismissScoreRun(); };
    // The take of the run on screen, to hear it back with a click (the metronome's, or the score's beats).
    const takePlayer = useTakePlayer(metronome.getAudioContext);
    const runTake = rhythmRun?.kind !== 'result' ? null
        : rhythmRun.source.kind === 'score' ? (scoreActive ? scoreRhythm.take : null) : rhythm.take;
    const take = rhythmRun && runTake?.id === rhythmRun.id ? runTake : null;
    // Where the audio sits against the click: the calibrated latency, plus the Guitar Pro sync the pass used.
    const takeLatencyMs = (lineInput.calibration?.latencyMs ?? 0) + (rhythmRun?.kind === 'result' ? rhythmRun.syncMs : 0);
    const { stop: stopTake } = takePlayer;
    // Another take, or the metronome or the score start: the playback stops.
    useEffect(() => { stopTake(); }, [take, isMetronomePlaying, isScorePlaying, stopTake]);
    // Every complete evaluated pass is kept (exercise history, automatic plan) and compared with the earlier ones.
    const passHistory = usePassHistory(!isFree && exercise?.id ? exercise.id : null, rhythmRun,
        rhythmRun?.source.kind === 'score' ? scoreView?.bars : null);
    // Offer the measured verdict to the tempo goal only for a whole run at its tempo, full speed, trainer off.
    const goalBpm = tempoGoal.goal?.current_bpm;
    const rhythmSuggestion = rhythmRun?.kind === 'result' && rhythmRun.clean !== null && rhythmRun.scope.complete
        && passHistory.status !== 'discarded' && rhythmRun.bpm === goalBpm && rhythmRun.speedPct === 100 && !rhythmRun.trainerOn
        ? { id: rhythmRun.id, pct: rhythmRun.result.pct, clean: rhythmRun.clean }
        : null;

    const timerLabel = timerDone ? t('labels.timerCompleted') : t(`timer.${timerStatus}`);

    const goalField = showBpmInputs ? {
        value: bpmGoal,
        onChange: isRoutine || guide ? null : setBpmGoal,
        onEditTempoGoal: goalBpmFromTempoGoal && !guide ? () => tempoGoal.setEditOpen(true) : null,
    } : null;
    const metronomeControls = shouldShowMetronome && !guide && (
        <MetronomeControls
            metronome={metronome}
            onNudgeBpm={nudgeMetronomeBpm}
            onResetTempo={resetMetronomeTempo}
            /* With the sidebar, Space is its Play. */
            playbackKeysEnabled={!sidebarSlots}
            shortcutsEnabled={!showEndModal}
            rampTargetDefault={tempoGoal.goal?.target_bpm ?? (parseInt(bpmGoal) || null)}
            sidebar={!!sidebarSlots}
            stage={!!stageSlot}
        />
    );
    const inputControls = showLineInput && guide !== 'along' && (
        <LineInputControls input={lineInput} metronome={metronome} context={lineInputContext}
            onBeforeCalibrate={() => apiRef?.current?.pause()} prominent={!sidebarSlots} align="end" sidebar={!!sidebarSlots} />
    );
    const tunerControls = tunerEnabled && !guide && <TunerControls input={lineInput} compact sidebar={!!sidebarSlots} />;

    return (
        <>
            {sidebarSlots?.clickSettings && createPortal(metronomeControls, sidebarSlots.clickSettings)}
            {sidebarSlots?.clickOnly && createPortal(<ClickOnlyStatus metronome={metronome} />, sidebarSlots.clickOnly)}
            {sidebarSlots?.input && createPortal(<>{inputControls}{tunerControls}</>, sidebarSlots.input)}

            {stageSlot && metronomeControls && createPortal(
                <MetronomeStage metronome={metronome} onSetTempo={setTempo} settings={metronomeControls} goal={goalField} />, stageSlot)}

            <div className={styles['ph-root']}>
                {/* One row: what this is · where in the routine · tempo · time · finish. What plays is in the sidebar;
                    without one (a PDF, a tool with no score) the metronome and the input come here. */}
                <div className={styles['ph-frame']}>
                <div className={styles['ph-bar']}>
                    <TitleSection isFree={isFree} isRoutine={isRoutine} routineName={routineName} modeLabel={modeLabel}
                        exercise={exercise} fileName={fileName} onFileLoaded={onFileLoaded} t={t} />

                    {!isFree && isRoutine && routineLength > 1 && (
                        <RoutineNavigation currentIndex={currentIndex} routineLength={routineLength} nextTitle={nextTitle} t={t}
                            onPrev={() => handlePrev(onPrev)} onNext={() => handleNext(onNext)} />
                    )}

                    {(showBpmInputs || shouldShowMetronome) && !stageSlot && (
                        <TempoControl
                            key={exercise?.id ?? 'free'}
                            value={showBpmInputs ? bpmCurrent : metronomeBpm ? String(metronomeBpm) : ''}
                            bpm={metronomeBaseBpm}
                            disabled={disableBpmInputs}
                            onChange={value => {
                                const bpm = parseInt(value);
                                if (!showBpmInputs) { setMetronomeBpm(isNaN(bpm) ? 0 : bpm); return; }
                                setBpmCurrent(value);
                                if (bpm > 0) onBpmChange(bpm);
                            }}
                            onSet={setTempo}
                            goal={goalField}
                            scoreBpm={showTempoPresets ? originalBpm! : null}
                            /* Only when it says something the tempo or the score don't already. */
                            suggested={!showBpmInputs || guide || bpmSuggested === originalBpm || String(bpmSuggested) === bpmCurrent ? null : bpmSuggested}
                        />
                    )}

                    {!sidebarSlots && !stageSlot && metronomeControls && (
                        <div className={styles.metronomeRow}>
                            <button type="button" onClick={handleToggleMetronome} aria-pressed={isMetronomePlaying}
                                title={isMetronomePlaying ? t('tooltips.pauseMetronome') : t('tooltips.startMetronome')}
                                aria-label={isMetronomePlaying ? t('tooltips.pauseMetronome') : t('tooltips.startMetronome')}
                                className={cx(styles.metronomeButton, metronomePrimary && styles.metronomeButtonMain)}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    {isMetronomePlaying ? <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" stroke="none" />
                                        : <><path d="M8.5 3h7l3 18h-13z" /><path d="M12 21V4" /><circle cx="12" cy="13" r="2.5" fill="currentColor" stroke="none" /></>}
                                </svg>
                            </button>
                            {metronomeControls}
                        </div>
                    )}
                    {!sidebarSlots && (inputControls || tunerControls) && (
                        <div className={styles.inputRow}>{inputControls}{tunerControls}</div>
                    )}

                    {/* Free practice isn't timed. */}
                    {!isFree && !guide && <div className={styles['ph-timer']}>
                        <button type="button" className={cx(styles['ph-timer-btn'], (timerDone || isTimerRunning) && styles.timerRunning)}
                            onClick={onTimerButton}
                            title={t(isTimerRunning ? 'timer.pause' : 'timer.start')} aria-label={t(isTimerRunning ? 'timer.pause' : 'timer.start')}>
                            {isTimerRunning ? (
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="3" width="5" height="18" rx="1" /><rect x="14" y="3" width="5" height="18" rx="1" /></svg>
                            ) : (
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" className={styles.icon} aria-hidden="true"><path d="M5 3L19 12L5 21V3Z" /></svg>
                            )}
                        </button>
                        <div className={styles['ph-timer-text']}>
                            <span className={styles['ph-timer-val']}>
                                {formatClock(displaySeconds || 0)}
                                {routineTargetDuration && <span className={styles['ph-timer-target']}> / {formatClock(routineTargetDuration)}</span>}
                            </span>
                            <span className={cx(styles['ph-timer-state'], (timerDone || isTimerRunning) && styles.timerStateOn)}>{timerLabel}</span>
                        </div>
                    </div>}

                    {errorMsg && <span className={styles.errorMsgLabel}>{errorMsg}</span>}

                    {!(isFree && !fileName) && (
                        <button type="button" className={styles['ph-finish-btn']} title={isRoutine ? undefined : t('tooltips.finish')}
                            onClick={() => handleCloseClick(onEndSession)}>
                            {t('labels.closeExercise')}
                        </button>
                    )}

                    {!isFree && timerPct !== null && (
                        <div className={styles['ph-timer-track']}>
                            <div className={styles['ph-timer-fill']} style={{ width: `${timerPct}%`, background: timerDone ? 'var(--success)' : 'var(--gold)' }} />
                        </div>
                    )}
                </div>
                </div>

                {timerStatus === 'idle' && !showEndModal && (
                    <div className={styles.idle} role="status">
                        <p className={styles.idleText}>{t('idle.title')} <span className={styles.idleHint}>{t('idle.hint')}</span></p>
                        <button type="button" className={styles.idleButton} onClick={onKeepCounting}>{t('idle.keep')}</button>
                    </div>
                )}

                {firstSession && !isFree && (
                    <FirstSessionCoach
                        exerciseId={exercise?.id ?? null}
                        isScoreLoaded={isScoreLoaded}
                        isScorePlaying={isScorePlaying}
                        scoreBpm={originalBpm ?? null}
                        onSetTempo={setTempo}
                        input={lineInput}
                        run={rhythmRun}
                        onPlayAlong={onPlayAlong}
                        onDismiss={onGuideDismiss}
                        onFinish={() => handleCloseClick(onEndSession)}
                    />
                )}

                {rhythmRun && (
                    <RhythmResultBar run={rhythmRun} onDismiss={dismissRhythmRun} onStrictness={lineInput.setStrictness}
                        comparison={passHistory.comparison}
                        saveStatus={passHistory.status}
                        onDiscard={passHistory.discard}
                        take={take ? {
                            playing: takePlayer.playing,
                            position: takePlayer.position,
                            duration: takeTimeline(take, takeLatencyMs / 1000).duration,
                            withClick: takePlayer.withClick,
                            onToggle: () => (takePlayer.playing ? stopTake() : takePlayer.play(take, takeLatencyMs)),
                            onToggleClick: takePlayer.toggleClick,
                            onPlayAt: time => takePlayer.play(take, takeLatencyMs, time),
                        } : undefined}
                        onExport={process.env.NODE_ENV === 'development' && rhythmRun.source.kind === 'score' && take && scoreRhythm.pass?.id === rhythmRun.id && !scoreRhythm.pass.analysing
                            ? () => savePassExport({
                                pass: scoreRhythm.pass!, run: rhythmRun, take,
                                latencyMs: lineInput.calibration?.latencyMs ?? null,
                                strictness: lineInput.strictness,
                                sync: lineInput.scoreSyncAuto ? 'auto' : lineInput.scoreOffsetMs,
                                device: { label: lineInput.activeLabel, channel: lineInput.channel, sensitivity: lineInput.sensitivity },
                                playback: (() => {
                                    const api = apiRef?.current;
                                    const track = api?.tracks?.[0];
                                    return {
                                        trackMuted: track ? !!track.playbackInfo.isMute : null,
                                        trackVolume: track ? track.playbackInfo.volume : null,
                                        masterVolume: api?.masterVolume ?? null,
                                        clickVolume: api?.metronomeVolume ?? null,
                                        countInVolume: api?.countInVolume ?? null,
                                    };
                                })(),
                                exercise: { id: exercise?.id ?? null, title: exercise?.title ?? null, fileName: fileName ?? null },
                            })
                            : undefined}
                        analysisProgress={rhythmRun.source.kind === 'score' ? scoreRhythm.analysisProgress : null}
                        onOpenSettings={() => lineInput.setPanelOpen(true)}
                        sync={rhythmRun.source.kind === 'score' && rhythmRun.kind === 'result'
                            ? {
                                ms: rhythmRun.syncMs, auto: lineInput.scoreSyncAuto,
                                onChange: lineInput.setScoreOffset,
                                onAuto: on => lineInput.setScoreSyncAuto(on, rhythmRun.syncMs),
                            }
                            : undefined}
                        bars={rhythmRun.source.kind === 'score' && scoreView
                            ? {
                                stats: scoreView.bars,
                                barOf: n => (n.key === undefined ? undefined : scoreView.attacks[n.key]?.bar),
                                stringOf: n => (n.key === undefined ? undefined : scoreView.attacks[n.key]?.string),
                                onSelect: scoreRhythm.select,
                            }
                            : undefined} />
                )}

                {!isFree && !guide && goalEnabled && exercise && (
                    <TempoGoalBar
                        tempoGoal={tempoGoal}
                        /* A new goal proposes the goal BPM as shown in the header (typed, not saved yet). */
                        exercise={{ ...exercise, bpm_goal: parseInt(bpmGoal) || exercise.bpm_goal }}
                        currentBpm={parseInt(bpmCurrent) || null}
                        speedPct={metronome.settings.speedPct}
                        trainerOn={metronome.trainerOn}
                        onGoToTempo={goToGoalTempo}
                        canCreate={!isRoutine}
                        shortcutsEnabled={!showEndModal}
                        rhythmSuggestion={rhythmSuggestion}
                    />
                )}
            </div>

            {showEndModal && sessionId && (
                <EndSessionModal
                    sessionId={sessionId}
                    isTimerRunning={isTimerRunning}
                    onToggleTimer={() => { if (resumeOnBack) onToggleTimer(); }}
                    onClose={() => setShowEndModal(false)}
                    onEndSession={secs => { setShowEndModal(false); onEndSession(secs); }}
                    localSessionLogs={localSessionLogs}
                    routineList={routineList}
                />
            )}
        </>
    );
}