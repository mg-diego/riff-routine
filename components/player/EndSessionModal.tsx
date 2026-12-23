"use client";

import { useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useTranslations } from 'next-intl';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { insertPracticeLog } from '@/lib/practiceLogs';
import { isTempoTool } from '@/lib/practiceModes';
import { formatClock } from '@/lib/utils';
import type { RoutineListItem } from '@/hooks/usePlayerContext';
import type { PracticeLogDetail, SessionLogDraft } from '@/lib/types';
import styles from './EndSessionModal.module.css';
import ui from '@/components/ui/ui.module.css';

interface EndSessionModalProps {
    sessionId: string;
    isTimerRunning: boolean;
    onToggleTimer: () => void;
    onClose: () => void;
    onEndSession: (overrideTotalSeconds?: number) => void;
    localSessionLogs: Record<string, SessionLogDraft>;
    routineList: RoutineListItem[];
}

interface FinalLog {
    exercise_id: string;
    title: string;
    hasBpm: boolean;
    bpm_used: string;
    detail: PracticeLogDetail | null;
    minutes: string;
    seconds: string;
}

const secondsOf = (log: FinalLog) =>
    Math.max(0, (parseInt(log.minutes, 10) || 0) * 60 + (parseInt(log.seconds, 10) || 0));

export function EndSessionModal({
    sessionId,
    isTimerRunning,
    onToggleTimer,
    onClose,
    onEndSession,
    localSessionLogs,
    routineList
}: EndSessionModalProps) {
    const t = useTranslations('EndSessionModal');
    const { formatExercise } = useTranslatedExercise();
    const [isSaving, setIsSaving] = useState(false);
    const [saveFailed, setSaveFailed] = useState(false);
    /** Off: what the timer counted, as it is. On: every exercise of the routine, to correct by hand. */
    const [isEditing, setIsEditing] = useState(false);

    const [finalLogs, setFinalLogs] = useState<FinalLog[]>(() => {
        const grouped = new Map<string, FinalLog>();
        routineList.forEach(({ exercise_id, exercises }) => {
            if (!exercise_id || grouped.has(exercise_id)) return;
            const local = localSessionLogs[exercise_id];
            const total = local?.seconds ?? 0;
            grouped.set(exercise_id, {
                exercise_id,
                title: (exercises && formatExercise(exercises).title) || t('exerciseLabel'),
                // Tempo tools log the metronome's tempo, so it can be checked here too.
                hasBpm: exercises?.has_bpm !== false || isTempoTool(exercises?.slug),
                bpm_used: local?.bpm != null ? String(local.bpm) : '',
                detail: local?.detail ?? null,
                minutes: total ? String(Math.floor(total / 60)) : '',
                seconds: total ? String(total % 60).padStart(2, '0') : '',
            });
        });
        return [...grouped.values()];
    });

    const shownLogs = isEditing ? finalLogs : finalLogs.filter(log => secondsOf(log) > 0);
    const totalSeconds = finalLogs.reduce((a, log) => a + secondsOf(log), 0);

    const updateFinalLog = (id: string, fields: Partial<FinalLog>) =>
        setFinalLogs(prev => prev.map(log => (log.exercise_id === id ? { ...log, ...fields } : log)));
    const clearLog = (id: string) => updateFinalLog(id, { minutes: '', seconds: '', bpm_used: '' });

    const savedRef = useRef(new Set<string>());
    const confirmEndSession = async () => {
        setIsSaving(true);
        setSaveFailed(false);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('User auth error');

            for (const log of finalLogs) {
                const seconds = secondsOf(log);
                // A second try after an error doesn't save again what went through.
                if (seconds === 0 || savedRef.current.has(log.exercise_id)) continue;
                const bpm = parseInt(log.bpm_used, 10);
                const bpmUsed = isNaN(bpm) || bpm <= 0 ? null : bpm;

                // The detail only means something next to the tempo it was played at.
                await insertPracticeLog({
                    user_id: user.id,
                    session_id: sessionId,
                    exercise_id: log.exercise_id,
                    bpm_used: bpmUsed,
                    duration_seconds: seconds,
                    created_at: new Date().toISOString(),
                }, bpmUsed != null ? log.detail : null);
                savedRef.current.add(log.exercise_id);
            }
            emitAppEvent(APP_EVENTS.END_ROUTINE_PRACTICE);
            onEndSession(totalSeconds);
        } catch (err) {
            console.error('Error saving the routine:', err);
            setSaveFailed(true);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className={ui.overlayBlur}>
            <div className={styles.titleStack} role="dialog" aria-modal="true" aria-labelledby="end-session-title">
                <div className={styles.title}>
                    <h2 id="end-session-title" className={styles.titleHeading}>{t('title')}</h2>
                    <p className={styles.subtitleText}>{isEditing ? t('subtitleEditing') : t('subtitle', { time: formatClock(totalSeconds) })}</p>
                </div>
                <div className={`logs-scroll ${styles.loadingStack}`}>
                    {shownLogs.length === 0 && <div className={styles.loading}>{t('noData')}</div>}
                    {!isEditing && shownLogs.map(log => (
                        <div key={log.exercise_id} className={styles.logRow}>
                            <span className={styles.logTitle}>{log.title}</span>
                            {log.bpm_used && <span className={styles.logBpm}>{log.bpm_used} BPM</span>}
                            <span className={styles.logTime}>{formatClock(secondsOf(log))}</span>
                        </div>
                    ))}
                    {isEditing && shownLogs.map(log => (
                        <div key={log.exercise_id} className={styles.bpmFinalLabelBox}>
                            <p className={styles.text}>{log.title}</p>

                            <div className={styles.bpmFinalLabelGrid}>
                                <div>
                                    {log.hasBpm ? (
                                        <label>
                                            <span className={styles.bpmFinalLabelFieldLabel}>{t('bpmFinalLabel')}</span>
                                            <input type="number" min="0" placeholder="-" value={log.bpm_used} onChange={e => updateFinalLog(log.exercise_id, { bpm_used: e.target.value })} className={styles.input} />
                                        </label>
                                    ) : (
                                        <div className={styles.noBpmLogRow}>
                                            <span className={styles.noBpmLogLabel}>{t('noBpmLog')}</span>
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <span className={styles.bpmFinalLabelFieldLabel}>{t('timeLabel')}</span>
                                    <div className={styles.row}>
                                        <input type="number" min="0" placeholder="0" aria-label={t('minutes')} value={log.minutes} onChange={e => updateFinalLog(log.exercise_id, { minutes: e.target.value })} className={styles.bpmFinalLabelGridInput} />
                                        <span className={styles.label}>:</span>
                                        <input type="number" min="0" max="59" placeholder="00" aria-label={t('seconds')} value={log.seconds} onChange={e => updateFinalLog(log.exercise_id, { seconds: e.target.value })} className={styles.bpmFinalLabelGridInput} />
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => clearLog(log.exercise_id)}
                                    title={t('clearLog')}
                                    aria-label={t('clearLog')}
                                    className={styles.clearLogButton}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
                {!isEditing && (
                    <button type="button" onClick={() => setIsEditing(true)} disabled={isSaving} className={styles.editButton}>{t('actions.edit')}</button>
                )}
                {saveFailed && <p className={styles.error} role="alert">{t('saveError')}</p>}
                <div className={styles.backToPracticeRow}>
                    <button type="button" onClick={() => { onClose(); if (!isTimerRunning) onToggleTimer(); }} disabled={isSaving} className={styles.backToPracticeButton}>
                        {t('actions.backToPractice')}
                    </button>
                    <button type="button" onClick={confirmEndSession} disabled={isSaving} className={styles.savingButton} style={{ cursor: isSaving ? 'not-allowed' : 'pointer', opacity: isSaving ? 0.5 : 1 }}>
                        {isSaving ? t('actions.saving') : t('actions.saveAndExit')}
                    </button>
                </div>
            </div>
        </div>
    );
}
