"use client";

import { useCallback, useEffect, useState } from 'react';
import { useTranslations, useFormatter } from 'next-intl';
import { DeleteButton } from '@/components/ui/DeleteButton';
import { EditButton } from '@/components/ui/EditButton';
import { DeleteConfirmModal } from '@/components/ui/DeleteConfirmModal';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { Exercise } from '@/lib/types';
import {
    buildMilestones, currentMilestoneIndex, deleteGoal, fetchGoals, goalProgress, isMissingTableError,
    type TempoGoalWithExercise,
} from '@/lib/tempoGoals';
import { TempoGoalModal } from './TempoGoalModal';
import { RunDots } from './RunDots';
import styles from './TempoGoalsTab.module.css';

export function TempoGoalsTab() {
    const t = useTranslations('TempoGoals');
    const format = useFormatter();
    const { formatExercise } = useTranslatedExercise();

    const [goals, setGoals] = useState<TempoGoalWithExercise[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [showCreate, setShowCreate] = useState(false);
    const [toEdit, setToEdit] = useState<TempoGoalWithExercise | null>(null);
    const [toDelete, setToDelete] = useState<TempoGoalWithExercise | null>(null);
    const [deleting, setDeleting] = useState(false);

    const load = useCallback(async () => {
        try {
            setGoals(await fetchGoals());
            setError(null);
        } catch (e) {
            setGoals([]);
            setError(isMissingTableError(e) ? t('errors.missingTable') : t('errors.load'));
        }
    }, [t]);

    useEffect(() => { void load(); }, [load]);

    const titleOf = (g: TempoGoalWithExercise) =>
        g.exercises ? formatExercise(g.exercises as unknown as Exercise).title : t('list.deletedExercise');

    const practice = (g: TempoGoalWithExercise) => {
        emitAppEvent(APP_EVENTS.PLAY_EXERCISE);
        window.location.href = `/practice?id=${g.exercise_id}`;
    };

    const confirmDelete = async () => {
        if (!toDelete) return;
        setDeleting(true);
        try {
            await deleteGoal(toDelete.id);
            setGoals(prev => prev?.filter(g => g.id !== toDelete.id) ?? null);
            setToDelete(null);
        } catch {
            setError(t('errors.delete'));
        } finally {
            setDeleting(false);
        }
    };

    const active = goals?.filter(g => !g.completed_at) ?? [];
    const done = goals?.filter(g => g.completed_at) ?? [];

    return (
        <div className={styles.root}>
            <div className={styles.toolbar}>
                <p className={styles.intro}>{t('list.intro')}</p>
                <button type="button" className={styles.newBtn} onClick={() => setShowCreate(true)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    {t('list.new')}
                </button>
            </div>

            {error && <div className={`alert-error ${styles.error}`}>{error}</div>}

            {goals === null ? (
                <div className="loader-container"><span className="loader" /></div>
            ) : goals.length === 0 ? (
                <div className="empty-state">
                    <p className={styles.emptyTitle}>{t('list.emptyTitle')}</p>
                    <p className={styles.emptyText}>{t('list.emptyText')}</p>
                </div>
            ) : (<>
                {active.length > 0 && (
                    <section>
                        <h2 className={styles.sectionTitle}>{t('list.active', { count: active.length })}</h2>
                        <div className={styles.list}>
                            {active.map(g => {
                                const milestones = buildMilestones(g.start_bpm, g.target_bpm, g.step_bpm);
                                const idx = currentMilestoneIndex(g);
                                return (
                                    <div key={g.id} className={styles.item}>
                                        <div className={styles.main}>
                                            <div className={styles.title}>{titleOf(g)}</div>
                                            <div className={styles.meta}>
                                                {t('list.milestone', { current: idx + 1, total: milestones.length })}
                                                <span className={styles.dot}>·</span>
                                                {t(`list.mode_${g.mode}`, { runs: g.runs_required })}
                                            </div>
                                        </div>
                                        <div className={styles.progress}>
                                            <div className={styles.bpmRow}>
                                                <span className={styles.bpmNow}>{g.current_bpm}</span>
                                                <span className={styles.bpmTarget}>→ {g.target_bpm} BPM</span>
                                                <RunDots done={g.clean_runs} total={g.runs_required} />
                                            </div>
                                            <div className={styles.track}><div className={styles.fill} style={{ width: `${goalProgress(g) * 100}%` }} /></div>
                                        </div>
                                        <div className={styles.actions}>
                                            <button type="button" className={styles.playBtn} onClick={() => practice(g)}>
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z" /></svg>
                                                {t('list.practice')}
                                            </button>
                                            <EditButton onClick={() => setToEdit(g)} />
                                            <DeleteButton onClick={() => setToDelete(g)} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {done.length > 0 && (
                    <section>
                        <h2 className={styles.sectionTitle}>{t('list.completed', { count: done.length })}</h2>
                        <div className={styles.list}>
                            {done.map(g => (
                                <div key={g.id} className={styles.item}>
                                    <div className={styles.main}>
                                        <div className={styles.title}>{titleOf(g)}</div>
                                        <div className={styles.meta}>
                                            {t('list.completedOn', { date: format.dateTime(new Date(g.completed_at!), { dateStyle: 'medium' }) })}
                                        </div>
                                    </div>
                                    <div className={styles.progress}>
                                        <div className={styles.bpmRow}>
                                            <span className={styles.bpmDone}>{g.start_bpm} → {g.target_bpm} BPM</span>
                                        </div>
                                    </div>
                                    <div className={styles.actions}>
                                        <DeleteButton onClick={() => setToDelete(g)} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </>)}

            {showCreate && (
                <TempoGoalModal
                    excludeExerciseIds={active.map(g => g.exercise_id)}
                    onClose={() => setShowCreate(false)}
                    onSaved={() => { setShowCreate(false); void load(); }}
                />
            )}

            {toEdit && (
                <TempoGoalModal
                    goal={toEdit}
                    exercise={{ id: toEdit.exercise_id, title: titleOf(toEdit), technique: toEdit.exercises?.technique ?? null, bpm_goal: null, bpm_suggested: null }}
                    onClose={() => setToEdit(null)}
                    onSaved={saved => {
                        setGoals(prev => prev?.map(g => (g.id === saved.id ? { ...g, ...saved } : g)) ?? null);
                        setToEdit(null);
                    }}
                    onDeleted={() => {
                        setGoals(prev => prev?.filter(g => g.id !== toEdit.id) ?? null);
                        setToEdit(null);
                    }}
                />
            )}

            {toDelete && (
                <DeleteConfirmModal
                    title={t('deleteModal.title')} itemName={titleOf(toDelete)}
                    warningMessage={t('deleteModal.warning')} isDeleting={deleting}
                    onConfirm={confirmDelete} onCancel={() => setToDelete(null)}
                />
            )}
        </div>
    );
}
