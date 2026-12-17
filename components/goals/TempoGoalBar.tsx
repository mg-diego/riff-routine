"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { buildMilestones, currentMilestoneIndex } from '@/lib/tempoGoals';
import type { TempoGoalState } from '@/hooks/useTempoGoal';
import { TempoGoalModal } from './TempoGoalModal';
import { RunDots } from './RunDots';
import styles from './TempoGoalBar.module.css';

interface TempoGoalBarProps {
    tempoGoal: TempoGoalState;
    exercise: { id: string; title: string; technique: string | null; bpm_goal: number | null; bpm_suggested: number | null };
    /** Tempo the player is set to right now. */
    currentBpm: number | null;
    /** Metronome slow-down; a run only counts at 100 %. */
    speedPct: number;
    /** Ramp / slow-fast trainer running: runs don't count until it is off. */
    trainerOn: boolean;
    /** Puts the player back on the milestone tempo at full speed. */
    onGoToTempo: (bpm: number) => void;
    /** Offer "create a goal" when the exercise has none. */
    canCreate: boolean;
    shortcutsEnabled: boolean;
    /** Verdict measured through the audio input for the last run at this goal's tempo; the player confirms it. */
    rhythmSuggestion?: { id: number; pct: number; clean: boolean } | null;
}

export function TempoGoalBar({ tempoGoal, exercise, currentBpm, speedPct, trainerOn, onGoToTempo, canCreate, shortcutsEnabled, rhythmSuggestion = null }: TempoGoalBarProps) {
    const t = useTranslations('TempoGoals');
    const { goal, loaded, busy, error, feedback, mark: markGoal, setGoal, editOpen: showEdit, setEditOpen: setShowEdit } = tempoGoal;
    const [showCreate, setShowCreate] = useState(false);
    /** Suggestion already answered (each measured run is suggested once). */
    const [usedSuggestionId, setUsedSuggestionId] = useState<number | null>(null);
    const suggestion = rhythmSuggestion && rhythmSuggestion.id !== usedSuggestionId ? rhythmSuggestion : null;
    const mark = (clean: boolean) => {
        if (suggestion) setUsedSuggestionId(suggestion.id);
        return markGoal(clean);
    };

    const onTempo = !!goal && currentBpm === goal.current_bpm && speedPct === 100 && !trainerOn;
    const canMark = !!goal && !goal.completed_at && onTempo && !busy;

    // V (✓) = clean run, X (✗) = failed run (free keys: the score player uses Space, Esc, M, L, C, F, R, +/−).
    const markRef = useRef(mark);
    useEffect(() => { markRef.current = mark; });
    const modalOpen = showCreate || showEdit;
    useEffect(() => {
        if (!shortcutsEnabled || !canMark || modalOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
            const el = e.target as HTMLElement;
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable) return;
            if (e.code === 'KeyV') { e.preventDefault(); void markRef.current(true); }
            else if (e.code === 'KeyX') { e.preventDefault(); void markRef.current(false); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [shortcutsEnabled, canMark, modalOpen]);

    if (!loaded) return null;

    if (!goal) {
        if (!canCreate) return null;
        return (
            <div className={cx(styles.bar, styles.slim)}>
                <button type="button" className={styles.createLink} onClick={() => setShowCreate(true)}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    {t('bar.create')}
                </button>
                {showCreate && (
                    <TempoGoalModal
                        exercise={{ ...exercise, best_bpm: currentBpm }}
                        onClose={() => setShowCreate(false)}
                        onSaved={g => { setShowCreate(false); setGoal(g); }}
                    />
                )}
            </div>
        );
    }

    const editButton = (
        <button type="button" className={styles.iconBtn} onClick={() => setShowEdit(true)} title={t('list.edit')} aria-label={t('list.edit')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
        </button>
    );

    const milestones = buildMilestones(goal.start_bpm, goal.target_bpm, goal.step_bpm);
    const idx = currentMilestoneIndex(goal);
    const completed = !!goal.completed_at;

    const feedbackText = (() => {
        if (error) return t('bar.saveError');
        if (!feedback) return null;
        switch (feedback.outcome) {
            case 'progress': return t('bar.fbClean', { done: goal.clean_runs, total: goal.runs_required });
            case 'reset': return t('bar.fbReset');
            case 'kept': return goal.mode === 'total' ? t('bar.fbKept') : t('bar.fbMiss');
            case 'milestone': return t('bar.fbMilestone', { bpm: goal.current_bpm });
            case 'completed': return null;
        }
    })();

    return (
        <div className={cx(styles.bar, completed && styles.done)}>
            <div className={styles.info}>
                <span className={styles.kicker}>{t('bar.title')}</span>
                {completed ? (
                    <span className={styles.headline}>{t('bar.completed', { start: goal.start_bpm, target: goal.target_bpm })}</span>
                ) : (
                    <span className={styles.headline}>
                        <strong className={styles.bpm}>{goal.current_bpm}</strong>
                        <span className={styles.muted}> → {goal.target_bpm} BPM</span>
                        <span className={styles.sep}>·</span>
                        <span className={styles.muted}>{t('list.milestone', { current: idx + 1, total: milestones.length })}</span>
                    </span>
                )}
            </div>

            <div className={styles.track} aria-hidden="true">
                {milestones.map((bpm, i) => {
                    const fill = completed || i < idx ? 1 : i === idx ? goal.clean_runs / goal.runs_required : 0;
                    return (
                        <span key={bpm} className={cx(styles.segment, i === idx && !completed && styles.segmentCurrent)} title={`${bpm} BPM`}>
                            <span className={styles.segmentFill} style={{ width: `${fill * 100}%` }} />
                        </span>
                    );
                })}
            </div>

            {completed ? (
                <div className={styles.actions}>
                    <button type="button" className={styles.secondary} onClick={() => setShowCreate(true)}>{t('bar.newGoal')}</button>
                </div>
            ) : onTempo ? (
                <div className={styles.actions}>
                    {suggestion && (
                        <span className={styles.suggestion}>
                            {suggestion.clean ? t('bar.suggestClean', { pct: suggestion.pct }) : t('bar.suggestMiss', { pct: suggestion.pct })}
                        </span>
                    )}
                    <RunDots done={goal.clean_runs} total={goal.runs_required} size="lg" />
                    <button type="button" className={cx(styles.miss, suggestion && !suggestion.clean && styles.suggested)} onClick={() => mark(false)} disabled={!canMark}>
                        {t('bar.miss')} <kbd>X</kbd>
                    </button>
                    <button type="button" className={cx(styles.clean, suggestion?.clean && styles.suggested)} onClick={() => mark(true)} disabled={!canMark}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                        {t('bar.clean')} <kbd>V</kbd>
                    </button>
                    {editButton}
                </div>
            ) : (
                <div className={styles.actions}>
                    <span className={styles.offTempo}>{trainerOn ? t('bar.trainerOn') : t('bar.offTempo', { bpm: goal.current_bpm })}</span>
                    <button type="button" className={styles.secondary} onClick={() => onGoToTempo(goal.current_bpm)}>
                        {t('bar.goToTempo', { bpm: goal.current_bpm })}
                    </button>
                    {editButton}
                </div>
            )}

            {feedbackText && (
                <div key={feedback?.id ?? 'err'} className={cx(styles.feedback, feedback?.outcome === 'milestone' && styles.feedbackStrong, !!error && styles.feedbackError)}
                    role="status">
                    {feedbackText}
                </div>
            )}

            {showCreate && (
                <TempoGoalModal
                    exercise={{ ...exercise, best_bpm: goal.target_bpm }}
                    onClose={() => setShowCreate(false)}
                    onSaved={g => { setShowCreate(false); setGoal(g); }}
                />
            )}

            {showEdit && (
                <TempoGoalModal
                    goal={goal}
                    exercise={exercise}
                    onClose={() => setShowEdit(false)}
                    onSaved={g => { setShowEdit(false); setGoal(g); }}
                    onDeleted={() => { setShowEdit(false); setGoal(null); }}
                />
            )}
        </div>
    );
}
