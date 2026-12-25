"use client";

import { useEffect, useRef } from 'react';
import type { Exercise, SessionLogDraft } from '@/lib/types';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { isSpecialMode, PracticeMode } from '@/lib/practiceModes';
import { formatClock } from '@/lib/utils';
import { DropZone } from './DropZone';
import { EndSessionModal } from './EndSessionModal';
import { MetronomeControls } from './MetronomeControls';
import { LineInputControls } from './LineInputControls';
import { RhythmResultBar } from './RhythmResultBar';
import { TunerControls } from './TunerControls';
import { FirstSessionCoach } from './FirstSessionCoach';
import { TempoGoalBar } from '@/components/goals/TempoGoalBar';
import { useTranslations } from 'next-intl';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { usePlayerHeader } from '@/hooks/usePlayerHeader';
import { useLineInput } from '@/hooks/useLineInput';
import { clampBpm } from '@/hooks/useMetronome';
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
    /** Practice has begun; until then the timer waits for something to be played. */
    hasStarted: boolean;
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

function TitleSection({ isFree, isRoutine, routineName, modeLabel, exercise, fileName, onFileLoaded, t, isPdf }: any) {
    // Free practice: the drop chip only once a file is open (the body has the big drop target before that)
    if (isFree) return (
        <div className={styles.block}>
            {fileName && <DropZone onFileLoaded={onFileLoaded ?? (() => { })} fileName={fileName} />}
        </div>
    );

    const hasFile = !!(exercise?.file_url || fileName);

    return (
        <div className={styles['ph-title-stack']}>
            {/* Small line above the name: what kind of session (or which routine) and the level. */}
            <div className={styles['ph-kicker']}>
                {isRoutine && routineName
                    ? <>{t('labels.routine')} <span className={styles['ph-routine-name-val']}>{routineName}</span></>
                    : modeLabel}
                {exercise?.difficulty && (
                    <span style={{ color: DIFFICULTY_COLORS[exercise.difficulty] }}>· {t('labels.level', { diff: exercise.difficulty })}</span>
                )}
            </div>
            <div className={styles.noFileRow}>
                <h1 className={styles['ph-title']} title={exercise?.title || fileName || t('labels.noFile')}>
                    {exercise?.title || fileName || t('labels.loading')}
                </h1>
                {hasFile && (
                    <span className={styles.noFileRowLabel}>
                        {isPdf ? 'PDF' : 'GP5'}
                    </span>
                )}
            </div>
        </div>
    );
}

/** Quick tempos, as a share of the score's own. */
const TEMPO_PRESETS = [50, 75, 100];

/** 50 / 75 / 100 % of the score's tempo: they set the one tempo (track and metronome). */
function TempoPresets({ scoreBpm, tempo, onSelect, t }: {
    scoreBpm: number; tempo: number; onSelect: (bpm: number) => void; t: ReturnType<typeof useTranslations>;
}) {
    return (
        <div className={styles['ph-bpm-block']}>
            <span className={styles['ph-bpm-label']} title={t('tooltips.tempoPresets', { bpm: scoreBpm })}>{t('labels.tempoPresets')}</span>
            <div className={styles.tempoPresets} role="group" aria-label={t('labels.tempoPresets')}>
                {TEMPO_PRESETS.map(pct => {
                    const bpm = clampBpm((scoreBpm * pct) / 100);
                    const on = bpm === tempo;
                    return (
                        <button key={pct} type="button" aria-pressed={on}
                            className={cx(styles.tempoPreset, on && styles.tempoPresetOn)}
                            title={t('tooltips.tempoPreset', { pct, bpm })}
                            onClick={() => onSelect(bpm)}>
                            {pct}%
                        </button>
                    );
                })}
            </div>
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
                    <span className={styles.navNextText}>{t('labels.next')}<span className={styles.navNextTitle}>: {nextTitle}</span></span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="9 18 15 12 9 6" /></svg>
                </button>
            )}
        </div>
    );
}

/** `onEditTempoGoal`: the goal BPM is an active tempo goal's target; clicking it opens that goal instead of a field. */
function BpmInputs({ disableBpmInputs, bpmCurrent, bpmGoal, setBpmCurrent, setBpmGoal, onBpmChange, isRoutine, bpmSuggested, t, onEditTempoGoal, goalReadOnly }: any) {
    const disabled = disableBpmInputs;
    return (
        <div className={cx(styles['ph-bpm-section'], styles.currentBpm)}>
            <div className={styles['ph-bpm-block']}>
                <span className={styles['ph-bpm-label']}>{t('labels.currentBpm')}</span>
                <input
                    type={disabled ? 'text' : 'number'} className={styles['ph-bpm-input']}
                    value={disabled ? '---' : bpmCurrent} disabled={disabled}
                    onChange={e => { if (disabled) return; setBpmCurrent(e.target.value); const v = parseInt(e.target.value); if (!isNaN(v) && v > 0) onBpmChange(v); }}
                    placeholder="---"
                />
            </div>
            <div className={styles['ph-bpm-sep']} />
            <div className={styles['ph-bpm-block']}>
                <span className={cx(styles['ph-bpm-label'], styles.targetBpmLabel)}>{t('labels.targetBpm')}</span>
                {onEditTempoGoal && !disabled ? (
                    <button type="button" className={cx(styles['ph-bpm-input'], styles.input, styles.goalBpmBtn)}
                        onClick={onEditTempoGoal} title={t('tooltips.goalFromTempoGoal')}>
                        {bpmGoal || '---'}
                    </button>
                ) : isRoutine || disabled || goalReadOnly ? (
                    <span className={cx(styles['ph-bpm-val'], styles.currentBpmLabel)} style={{ opacity: disabled ? 0.3 : 1 }}>
                        {disabled ? '---' : (bpmGoal || '---')}
                    </span>
                ) : (
                    <input type="number" className={cx(styles['ph-bpm-input'], styles.input)}
                        value={bpmGoal} onChange={e => setBpmGoal(e.target.value)} placeholder="---" />
                )}
            </div>
            {bpmSuggested && !disabled && (
                <div className={styles.suggestedBpm}>
                    {t('labels.suggestedBpm')}<br />
                    <strong className={styles.strong}>{bpmSuggested} BPM</strong>
                </div>
            )}
        </div>
    );
}

export function PlayerHeader({
    mode, routineList, routineLength, currentIndex, onPrev, onNext, onEndSession,
    exercise, routineTargetBpm = null, routineTargetDuration = null,
    elapsedSeconds, isTimerRunning, onToggleTimer, hasStarted, onPlaying, onEnsureSession, toolTempo = null,
    onSaveExerciseLog, onBpmChange = NOOP, originalBpm, routineName,
    fileName, onFileLoaded, sessionId, disableBpmInputs = false, localSessionLogs,
    isScoreLoaded = false, isScorePlaying = false, metronomeTarget = GRID_TARGET, rhythmEvalEnabled = true, metronomeEnabled = true, onMetronomeTempo,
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
        displaySeconds, timerPct, showTimerTooltip,
        metronomeBpm, setMetronomeBpm,
        isRoutine, isFree,
        showBpmInputs, bpmSuggested,
        metronome, nudgeMetronomeBpm, resetMetronomeTempo, setTempo,
        tempoGoal, goalEnabled, goToGoalTempo, goalBpmFromTempoGoal,
        handleNext, handlePrev, handleCloseClick,
    } = usePlayerHeader({
        mode, exercise, routineTargetBpm, routineTargetDuration,
        elapsedSeconds, isTimerRunning, onToggleTimer, hasStarted, onPlaying, onEnsureSession, toolTempo,
        practisedInRoutine: Object.values(localSessionLogs).some(l => l.seconds > 0),
        onSaveExerciseLog, onBpmChange, originalBpm, disableBpmInputs, initialSessionBpm: localSessionLogs[exercise?.id || '']?.bpm,
        isScoreLoaded, isScorePlaying, fileName, firstSession,
    });

    // Always there (also next to a Guitar Pro score, as a click of its own), except in tools that keep their own time.
    const shouldShowMetronome = metronomeEnabled;
    const { isMetronomePlaying, handleToggleMetronome, setIsMetronomePlaying } = metronome;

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
    const showTempoPresets = hasFile && !isPdf && isScoreLoaded && !!originalBpm && (!showBpmInputs || !disableBpmInputs);
    useEffect(() => { onMetronomeTempo?.(metronomeBaseBpm); }, [metronomeBaseBpm, onMetronomeTempo]);

    const lineInput = useLineInput(metronome.getAudioContext);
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
    // What the metronome is for, next to a track (hover on its label).
    const metronomeHint = hasScoreFile && isScoreLoaded ? t('tooltips.metronomeFree')
        : isScoreLoaded ? t('tooltips.metronomeWithTrack') : undefined;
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

    return (
        <>

            <div className={styles['ph-root']}>
                {/* One row: what this is · tempo and metronome · input and tuner · time · finish */}
                <div className={styles['ph-bar']}>
                    <TitleSection isFree={isFree} isRoutine={isRoutine} routineName={routineName} modeLabel={modeLabel}
                        exercise={exercise} fileName={fileName} onFileLoaded={onFileLoaded} t={t} isPdf={isPdf} />

                    {!isFree && isRoutine && routineLength > 1 && (
                        <RoutineNavigation currentIndex={currentIndex} routineLength={routineLength} nextTitle={nextTitle} t={t}
                            onPrev={() => handlePrev(onPrev)} onNext={() => handleNext(onNext)} />
                    )}

                    {/* Free practice has the same tools (tempo, metronome, evaluation, tuner); only the session time goes. */}
                    <>
                        {showBpmInputs && (
                            <BpmInputs
                                disableBpmInputs={disableBpmInputs}
                                bpmCurrent={bpmCurrent} bpmGoal={bpmGoal}
                                setBpmCurrent={setBpmCurrent} setBpmGoal={setBpmGoal}
                                onBpmChange={onBpmChange} isRoutine={isRoutine}
                                /* Only when it says something the tempo or the score don't already. */
                                bpmSuggested={guide || bpmSuggested === originalBpm || String(bpmSuggested) === bpmCurrent ? null : bpmSuggested} t={t}
                                goalReadOnly={!!guide}
                                onEditTempoGoal={goalBpmFromTempoGoal && !guide ? () => tempoGoal.setEditOpen(true) : null}
                            />
                        )}

                        {shouldShowMetronome && !guide && (
                            <div className={styles.metronomeRow}>
                                {!showBpmInputs && (
                                    <div className={styles['ph-bpm-block']}>
                                        <span className={cx(styles['ph-bpm-label'], styles.metronomeLabel)} title={metronomeHint}>{t('labels.metronome')}</span>
                                        <div className={styles.row}>
                                            <input type="number" min="30" max="240" className={cx(styles['ph-bpm-input'], styles.metronomeRowInput)} value={metronomeBpm || ''}
                                                onChange={e => setMetronomeBpm(isNaN(parseInt(e.target.value)) ? 0 : parseInt(e.target.value))}
                                                onBlur={() => setMetronomeBpm(Math.min(240, Math.max(30, metronomeBpm || 30)))}
                                            />
                                            <span className={styles.metronomeRowLabel}>BPM</span>
                                        </div>
                                    </div>
                                )}
                                {showTempoPresets && (
                                    <TempoPresets scoreBpm={originalBpm!} tempo={metronomeBaseBpm} onSelect={setTempo} t={t} />
                                )}
                                <button onClick={handleToggleMetronome} title={isMetronomePlaying ? t('tooltips.pauseMetronome') : t('tooltips.startMetronome')}
                                    aria-label={isMetronomePlaying ? t('tooltips.pauseMetronome') : t('tooltips.startMetronome')}
                                    className={cx(styles.pauseMetronomeButton, isMetronomePlaying && styles.pauseMetronomeButtonOn)}>
                                    {isMetronomePlaying ? (
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M8.5 3h7l3 18h-13z" /><path d="M12 21l4.5-16" /><circle cx="14.25" cy="13" r="2.5" fill="currentColor" stroke="none" /><path d="M4.5 12.5A8.5 8.5 0 0 1 9 9" opacity="0.7" />
                                        </svg>
                                    ) : (
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M8.5 3h7l3 18h-13z" /><path d="M12 21V4" /><circle cx="12" cy="13" r="2.5" fill="currentColor" stroke="none" />
                                        </svg>
                                    )}
                                </button>
                                <MetronomeControls
                                    metronome={metronome}
                                    onNudgeBpm={nudgeMetronomeBpm}
                                    onResetTempo={resetMetronomeTempo}
                                    playbackKeysEnabled={!isScoreLoaded}
                                    shortcutsEnabled={!showEndModal}
                                    rampTargetDefault={tempoGoal.goal?.target_bpm ?? (parseInt(bpmGoal) || null)}
                                />
                            </div>
                        )}

                        <div className={styles['ph-end']}>
                            {/* Rate my playing (the feature to find) and the tuner, which uses the same input. */}
                            {showLineInput && guide !== 'along' && (
                                <LineInputControls input={lineInput} metronome={metronome} context={lineInputContext}
                                    onBeforeCalibrate={() => apiRef?.current?.pause()} prominent align="end" />
                            )}
                            {!guide && <TunerControls input={lineInput} compact />}

                            {/* Session time: small, it's looked at far less than the tempo. Free practice isn't timed. */}
                            {!isFree && !guide && <div className={styles['ph-timer']}>
                                {showTimerTooltip && !firstSession && !isPdf && (
                                    <div className={`${styles['ph-timer-tooltip']} ${styles.entering} ${styles.leaving}`}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                                        </svg>
                                        {t('labels.timerWaits')}
                                    </div>
                                )}
                                <button
                                    className={cx(styles['ph-timer-btn'], timerDone ? styles.timerDone : isTimerRunning ? styles.timerRunning : styles.timerPaused)}
                                    onClick={onToggleTimer}
                                    title={timerDone ? t('labels.timerCompleted') : isTimerRunning ? t('labels.timerRunning') : t('labels.timerPaused')}
                                    aria-label={timerDone ? t('labels.timerCompleted') : isTimerRunning ? t('labels.timerRunning') : t('labels.timerPaused')}
                                >
                                    {timerDone ? (
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                                    ) : isTimerRunning ? (
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="3" width="6" height="18" rx="1" /><rect x="14" y="3" width="6" height="18" rx="1" /></svg>
                                    ) : (
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className={styles.icon}><path d="M5 3L19 12L5 21V3Z" /></svg>
                                    )}
                                </button>
                                <span className={cx(styles['ph-timer-val'], timerDone && styles.timerValDone)}>
                                    {formatClock(displaySeconds || 0)}
                                    {routineTargetDuration && <span className={styles['ph-timer-target']}> / {formatClock(routineTargetDuration)}</span>}
                                </span>
                            </div>}

                            {errorMsg && <span className={styles.errorMsgLabel}>{errorMsg}</span>}

                            {!(isFree && !fileName) && (
                                <button className={styles['ph-finish-btn']}
                                    title={isRoutine ? undefined : t('tooltips.finish')}
                                    onClick={() => handleCloseClick(onEndSession)}>
                                    {isRoutine ? t('labels.endRoutine') : t('labels.closeExercise')}
                                </button>
                            )}
                        </div>
                    </>

                    {!isFree && timerPct !== null && (
                        <div className={styles['ph-timer-track']}>
                            <div className={styles['ph-timer-fill']} style={{ width: `${timerPct}%`, background: timerDone ? 'var(--success)' : 'var(--gold)' }} />
                        </div>
                    )}
                </div>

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
                    onToggleTimer={onToggleTimer}
                    onClose={() => setShowEndModal(false)}
                    onEndSession={secs => { setShowEndModal(false); onEndSession(secs); }}
                    localSessionLogs={localSessionLogs}
                    routineList={routineList}
                />
            )}
        </>
    );
}