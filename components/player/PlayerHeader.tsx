"use client";

import { useEffect, useMemo, useState } from 'react';
import { Exercise } from '@/lib/types';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { PracticeMode } from '@/lib/practiceModes';
import { formatClock } from '@/lib/utils';
import { DropZone } from './DropZone';
import { EndSessionModal } from './EndSessionModal';
import { MetronomeControls } from './MetronomeControls';
import { LineInputControls } from './LineInputControls';
import { RhythmResultBar } from './RhythmResultBar';
import { TempoGoalBar } from '@/components/goals/TempoGoalBar';
import { useTranslations } from 'next-intl';
import { usePlayerHeader } from '@/hooks/usePlayerHeader';
import { useLineInput } from '@/hooks/useLineInput';
import { useRhythmEval, type MetronomeTarget } from '@/hooks/useRhythmEval';
import { useScoreRhythm } from '@/hooks/useScoreRhythm';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import type { ScoreRhythmView } from '@/lib/scoreRhythm';
import { RoutineListItem } from '@/hooks/usePlayerContext';
import styles from './PlayerHeader.module.css';
import { cx } from '@/lib/cx';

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
    onSaveExerciseLog: (currentBpm: number | null, goalBpm: number | null, overrideSeconds?: number) => Promise<void>;
    onBpmChange: (bpm: number | null) => void;
    originalBpm?: number | null;
    routineName?: string;
    fileName?: string | null;
    onFileLoaded?: (file: File) => void;
    sessionId?: string | null;
    disableBpmInputs?: boolean;
    localSessionLogs: Record<string, { bpm: number | null, seconds: number }>;
    /** alphaTab has a score loaded: its own shortcuts own Space/Enter then. */
    isScoreLoaded?: boolean;
    /** What metronome runs are evaluated against with the line input on (grid, or the speed tab's pattern). */
    metronomeTarget?: MetronomeTarget;
    /** The line input (and its results) only where there is something to score against: not in improvisation, ear training… */
    rhythmEvalEnabled?: boolean;
    /** Tempo the metronome plays at (base, before the slow-down), whenever it changes. */
    onMetronomeTempo?: (bpm: number) => void;
    /** alphaTab: with a Guitar Pro score loaded, its playbacks are evaluated against the score's notes. */
    apiRef?: AlphaTabApiRef;
    /** Result of the last score playback (null when there is none), to draw on the tab. */
    onScoreRhythm?: (view: ScoreRhythmView | null) => void;
}

const GRID_TARGET: MetronomeTarget = { kind: 'grid' };

function ModeBadge({ cfg }: { cfg: { label: string } }) {
    return (
        <div className={styles['ph-badge']}>
            {cfg.label}
        </div>
    );
}

function TitleSection({ isFree, isRoutine, routineName, exercise, fileName, onFileLoaded, t, isPdf }: any) {
    // Free practice: the drop chip only once a file is open (the body has the big drop target before that)
    if (isFree) return (
        <div className={styles.block}>
            {fileName && <DropZone onFileLoaded={onFileLoaded ?? (() => { })} fileName={fileName} />}
        </div>
    );

    const hasFile = !!(exercise?.file_url || fileName);

    return (
        <>
            <div className={styles['ph-title-stack']}>
                {isRoutine && routineName && (
                    <div className={styles['ph-routine-name']}>
                        {t('labels.routine')} <span className={styles['ph-routine-name-val']}>{routineName}</span>
                    </div>
                )}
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
            {exercise?.difficulty && (
                <div className={styles['ph-diff']} style={{ color: DIFFICULTY_COLORS[exercise.difficulty] }}>
                    {t('labels.level', { diff: exercise.difficulty })}
                </div>
            )}
        </>
    );
}

function RoutineNavigation({ currentIndex, routineLength, onPrev, onNext }: any) {
    return (
        <div data-onboarding="practice-03" className={styles['ph-routine-nav']}>
            <button className={styles['ph-nav-btn']} onClick={onPrev} disabled={currentIndex === 0}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
            </button>
            <div className={styles['ph-nav-counter']}>{currentIndex + 1} / {routineLength}</div>
            <button className={styles['ph-nav-btn']} onClick={onNext} disabled={currentIndex === routineLength - 1}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
            </button>
        </div>
    );
}

function BpmInputs({ disableBpmInputs, bpmCurrent, bpmGoal, setBpmCurrent, setBpmGoal, onBpmChange, isRoutine, bpmSuggested, t }: any) {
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
                {isRoutine || disabled ? (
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
    elapsedSeconds, isTimerRunning, onToggleTimer,
    onSaveExerciseLog, onBpmChange, originalBpm, routineName,
    fileName, onFileLoaded, sessionId, disableBpmInputs = false, localSessionLogs,
    isScoreLoaded = false, metronomeTarget = GRID_TARGET, rhythmEvalEnabled = true, onMetronomeTempo,
    apiRef, onScoreRhythm,
}: PlayerHeaderProps) {
    const t = useTranslations('PlayerHeader');

    const MODE_CONFIG: Record<PracticeMode, { label: string }> = useMemo(() => ({
        free: { label: t('modes.free') },
        library: { label: t('modes.library') },
        routine: { label: t('modes.routine') },
        scales: { label: t('modes.scales') },
        improvisation: { label: t('modes.improvisation') },
        composition: { label: t('modes.composition') },
        chords: { label: t('modes.chords') },
        rhythm: { label: t('modes.rhythm') },        
        earTraining: { label: t('modes.earTraining') },
        harmonization: { label: t('modes.harmonization') },        
        speed: { label: t('modes.speed') }
    }), [t]);

    const cfg = MODE_CONFIG[mode] ?? MODE_CONFIG.free;

    const hasFile = !!(exercise?.file_url || fileName);
    const isLocalPdf = fileName?.toLowerCase().endsWith('.pdf');
    const isDbPdf = exercise?.file_type === 'pdf' || !!(exercise?.file_url?.toLowerCase().includes('.pdf'));
    const isPdf = isDbPdf || isLocalPdf;

    const {
        bpmCurrent, setBpmCurrent, bpmGoal, setBpmGoal,
        isSaving, saved, errorMsg,
        timerDone, showEndModal, setShowEndModal,
        displaySeconds, timerPct, showTimerTooltip,
        metronomeBpm, setMetronomeBpm,
        isRoutine, isFree,
        showBpmInputs, showMetronome, bpmSuggested,
        metronome, nudgeMetronomeBpm, resetMetronomeTempo,
        tempoGoal, goalEnabled, goToGoalTempo,
        handleNext, handlePrev, handleCloseClick, handleSave,
    } = usePlayerHeader({
        mode, exercise, routineTargetBpm, routineTargetDuration,
        elapsedSeconds, isTimerRunning, onToggleTimer,
        onSaveExerciseLog, onBpmChange, originalBpm, sessionId, disableBpmInputs, initialSessionBpm: localSessionLogs[exercise?.id || '']?.bpm
    });

    const shouldShowMetronome = showMetronome || isPdf || !hasFile;
    const { isMetronomePlaying, handleToggleMetronome } = metronome;

    const metronomeBaseBpm = metronome.baseBpm;
    useEffect(() => { onMetronomeTempo?.(metronomeBaseBpm); }, [metronomeBaseBpm, onMetronomeTempo]);

    const lineInput = useLineInput(metronome.getAudioContext);
    const rhythm = useRhythmEval(metronome, lineInput, metronomeTarget);
    // Guitar Pro on screen: alphaTab playbacks are scored against the notes of the part.
    const scoreActive = rhythmEvalEnabled && !!apiRef && isScoreLoaded && !isPdf && !isFree;
    const scoreRhythm = useScoreRhythm({ apiRef, active: scoreActive, input: lineInput, getAudioContext: metronome.getAudioContext });
    const scoreRun = scoreActive ? scoreRhythm.run : null;
    const scoreView = scoreActive ? scoreRhythm.view : null;
    useEffect(() => { onScoreRhythm?.(scoreView); }, [scoreView, onScoreRhythm]);
    // The latest run wins (ids are shared by both evaluators).
    const metronomeRun = shouldShowMetronome && rhythmEvalEnabled ? rhythm.run : null;
    const rhythmRun = !scoreRun ? metronomeRun : !metronomeRun ? scoreRun : scoreRun.id > metronomeRun.id ? scoreRun : metronomeRun;
    const { dismiss: dismissMetronomeRun } = rhythm;
    const { dismiss: dismissScoreRun } = scoreRhythm;
    const dismissRhythmRun = () => { dismissMetronomeRun(); dismissScoreRun(); };
    // Offer the measured verdict to the tempo goal only for a run at its tempo, full speed, trainer off.
    const goalBpm = tempoGoal.goal?.current_bpm;
    const rhythmSuggestion = rhythmRun?.kind === 'result' && rhythmRun.clean !== null
        && rhythmRun.bpm === goalBpm && rhythmRun.speedPct === 100 && !rhythmRun.trainerOn
        ? { id: rhythmRun.id, pct: rhythmRun.result.pct, clean: rhythmRun.clean }
        : null;

    return (
        <>

            <div data-onboarding="practice-01" className={styles['ph-root']}>
                <div className={styles['ph-row1']}>
                    <ModeBadge cfg={cfg} />
                    {!(isFree && !fileName) && <div className={styles['ph-divider']} />}
                    <TitleSection isFree={isFree} isRoutine={isRoutine} routineName={routineName}
                        exercise={exercise} fileName={fileName} onFileLoaded={onFileLoaded} t={t} isPdf={isPdf} />

                    {!isFree && isRoutine && routineLength > 1 && (
                        <RoutineNavigation currentIndex={currentIndex} routineLength={routineLength}
                            onPrev={() => handlePrev(onPrev)} onNext={() => handleNext(onNext)} />
                    )}

                    {!(isFree && !fileName) && (
                        <button data-onboarding="practice-04" className={styles['ph-close-btn']}
                            onClick={() => handleCloseClick(onEndSession)}>
                            {isRoutine ? t('labels.endRoutine') : t('labels.closeExercise')}
                        </button>
                    )}
                </div>

                {!isFree && (
                    <div className={styles['ph-row2']}>
                        {showBpmInputs && (
                            <BpmInputs
                                disableBpmInputs={disableBpmInputs}
                                bpmCurrent={bpmCurrent} bpmGoal={bpmGoal}
                                setBpmCurrent={setBpmCurrent} setBpmGoal={setBpmGoal}
                                onBpmChange={onBpmChange} isRoutine={isRoutine}
                                bpmSuggested={bpmSuggested} t={t}
                            />
                        )}

                        {shouldShowMetronome && (
                            <div className={cx(styles['ph-bpm-section'], styles.metronome)} style={{ paddingLeft: showBpmInputs ? 0 : '1.75rem' }}>
                                <div className={styles.metronomeRow}>
                                    {!showBpmInputs && (
                                        <div className={styles['ph-bpm-block']}>
                                            <span className={cx(styles['ph-bpm-label'], styles.metronomeLabel)}>{t('labels.metronome')}</span>
                                            <div className={styles.row}>
                                                <input type="number" min="30" max="240" className={cx(styles['ph-bpm-input'], styles.metronomeRowInput)} value={metronomeBpm || ''}
                                                    onChange={e => setMetronomeBpm(isNaN(parseInt(e.target.value)) ? 0 : parseInt(e.target.value))}
                                                    onBlur={() => setMetronomeBpm(Math.min(240, Math.max(30, metronomeBpm || 30)))}
                                                />
                                                <span className={styles.metronomeRowLabel}>BPM</span>
                                            </div>
                                        </div>
                                    )}
                                    <div className={cx(styles['ph-bpm-block'], styles.metronome2)}>
                                        {showBpmInputs && <span className={cx(styles['ph-bpm-label'], styles.metronomeLabel2)}>{t('labels.metronome')}</span>}
                                        <button onClick={handleToggleMetronome} title={isMetronomePlaying ? t('tooltips.pauseMetronome') : t('tooltips.startMetronome')}
                                            className={styles.pauseMetronomeButton} style={{ background: isMetronomePlaying ? 'rgba(var(--danger-rgb),0.15)' : 'var(--primary)', color: isMetronomePlaying ? 'var(--danger)' : 'var(--on-primary)', border: 'none'}}
                                        >
                                            {isMetronomePlaying ? (
                                                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M8.5 3h7l3 18h-13z" /><path d="M12 21l4.5-16" /><circle cx="14.25" cy="13" r="2.5" fill="currentColor" stroke="none" /><path d="M4.5 12.5A8.5 8.5 0 0 1 9 9" opacity="0.7" />
                                                </svg>
                                            ) : (
                                                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M8.5 3h7l3 18h-13z" /><path d="M12 21V4" /><circle cx="12" cy="13" r="2.5" fill="currentColor" stroke="none" />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                    <MetronomeControls
                                        metronome={metronome}
                                        onNudgeBpm={nudgeMetronomeBpm}
                                        onResetTempo={resetMetronomeTempo}
                                        playbackKeysEnabled={!isScoreLoaded}
                                        shortcutsEnabled={!showEndModal}
                                        rampTargetDefault={tempoGoal.goal?.target_bpm ?? (parseInt(bpmGoal) || null)}
                                    />
                                    {rhythmEvalEnabled && <LineInputControls input={lineInput} metronome={metronome} context={metronomeTarget.kind} />}
                                </div>
                            </div>
                        )}

                        {scoreActive && !shouldShowMetronome && (
                            <div className={cx(styles['ph-bpm-section'], styles.scoreInput)}>
                                <LineInputControls input={lineInput} metronome={metronome} context="score"
                                    onBeforeCalibrate={() => apiRef?.current?.pause()} />
                            </div>
                        )}

                        <div className={cx(styles['ph-timer-section'], styles.timerAutoStarted)}>
                            <div className={styles.timerAutoStarted2}>
                                {showTimerTooltip && (
                                    <div className={`${styles['ph-timer-tooltip']} ${styles.entering} ${styles.leaving}`}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                                        </svg>
                                        {t('labels.timerAutoStarted')}
                                    </div>
                                )}
                                <button
                                    className={cx(`${styles['ph-timer-btn']}${timerDone ? ` ${styles.done}` : ''}`, styles.button)}
                                    onClick={onToggleTimer}
                                    style={{ color: timerDone ? '#4ade80' : isTimerRunning ? '#e74c3c' : '#4ade80', background: timerDone ? 'rgba(74,222,128,0.12)' : isTimerRunning ? 'rgba(231,76,60,0.1)' : 'rgba(255,255,255,0.05)', border: `1px solid ${timerDone ? 'rgba(74,222,128,0.3)' : isTimerRunning ? 'rgba(231,76,60,0.2)' : 'rgba(255,255,255,0.07)'}` }}
                                >
                                    {timerDone ? (
                                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                                    ) : isTimerRunning ? (
                                        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="3" width="6" height="18" rx="1" /><rect x="14" y="3" width="6" height="18" rx="1" /></svg>
                                    ) : (
                                        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" className={styles.icon}><path d="M5 3L19 12L5 21V3Z" /></svg>
                                    )}
                                </button>
                            </div>

                            <div className={styles['ph-timer-display']}>
                                <span className={styles['ph-timer-status']} style={{ color: timerDone ? 'var(--success)' : isTimerRunning ? 'var(--gold)' : 'var(--faint)' }}>
                                    {timerDone ? t('labels.timerCompleted') : isTimerRunning ? t('labels.timerRunning') : t('labels.timerPaused')}
                                </span>
                                <div className={styles.routineTargetDurationRow}>
                                    <span className={styles['ph-timer-val']} style={{ color: timerDone ? 'var(--success)' : 'var(--text)' }}>
                                        {formatClock(displaySeconds || 0)}
                                    </span>
                                    {routineTargetDuration && (
                                        <span className={styles['ph-timer-target']}>/ {formatClock(routineTargetDuration)}</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className={styles['ph-right-section']}>
                            {isRoutine ? (
                                <div data-onboarding="practice-03" className={styles.progressStack}>
                                    <span className={styles.progressLabel}>
                                        {t('labels.progress')}
                                    </span>
                                    <div className={cx(styles['ph-steps'], styles.progressStackBlock)}>
                                        {Array.from({ length: routineLength }).map((_, i) => (
                                            <div key={i} className={`${styles['ph-step']} ${i < currentIndex ? styles.done : i === currentIndex ? styles.active : ''}`} />
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className={styles.metronomeRow}>
                                    {errorMsg && <span className={styles.errorMsgLabel}>{errorMsg}</span>}
                                    <button className={`${styles['ph-save-btn']} ${saved ? styles.saved : styles.normal}`}
                                        onClick={handleSave} disabled={isSaving || saved}>
                                        {isSaving ? t('labels.saving') : saved ? t('labels.saved') : t('labels.saveProgress')}
                                    </button>
                                </div>
                            )}
                        </div>

                        {timerPct !== null && (
                            <div className={styles['ph-timer-track']}>
                                <div className={styles['ph-timer-fill']} style={{ width: `${timerPct}%`, background: timerDone ? 'var(--success)' : 'var(--gold)' }} />
                            </div>
                        )}
                    </div>
                )}

                {!isFree && rhythmRun && (
                    <RhythmResultBar run={rhythmRun} onDismiss={dismissRhythmRun} onStrictness={lineInput.setStrictness}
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

                {!isFree && goalEnabled && exercise && (
                    <TempoGoalBar
                        tempoGoal={tempoGoal}
                        exercise={exercise}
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