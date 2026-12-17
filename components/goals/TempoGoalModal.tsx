"use client";

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { Modal, ModalActions } from '@/components/ui/Modal';
import { DeleteConfirmModal } from '@/components/ui/DeleteConfirmModal';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { MIN_BPM, MAX_BPM } from '@/hooks/useMetronome';
import { cx } from '@/lib/cx';
import { Exercise } from '@/lib/types';
import {
    applyEdit, buildMilestones, createGoal, deleteGoal, DUPLICATE_ACTIVE_GOAL, isMissingTableError, updateGoal,
    GOAL_DEFAULTS, GOAL_RUNS_OPTIONS, GOAL_STEP_OPTIONS,
    type TempoGoal, type TempoGoalMode,
} from '@/lib/tempoGoals';
import styles from './TempoGoalModal.module.css';

type GoalExercise = Pick<Exercise, 'id' | 'title' | 'technique' | 'bpm_goal' | 'bpm_suggested'> & { best_bpm?: number | null };

interface TempoGoalModalProps {
    /** Fixed exercise (opened from the player, or the goal being edited); otherwise the user picks one. */
    exercise?: GoalExercise | null;
    /** An active goal to edit instead of creating one: its exercise is `exercise`. */
    goal?: TempoGoal | null;
    /** Exercises that already have an active goal, hidden from the picker. */
    excludeExerciseIds?: string[];
    onClose: () => void;
    /** The goal created, or the edited one as saved. */
    onSaved: (goal: TempoGoal) => void;
    /** Editing only: offers "delete goal" (with its confirmation) and is called once it is gone. */
    onDeleted?: () => void;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

function defaultsFor(ex: GoalExercise) {
    const start = clamp(ex.best_bpm || ex.bpm_suggested || 60, MIN_BPM, MAX_BPM - 10);
    const target = ex.bpm_goal && ex.bpm_goal > start ? clamp(ex.bpm_goal, start + 1, MAX_BPM) : clamp(start + 40, start + 1, MAX_BPM);
    return { start, target };
}

function BpmStepper({ label, value, onChange, min, max }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number }) {
    // Free text only while the field is being edited; otherwise it mirrors `value`.
    const [draft, setDraft] = useState<string | null>(null);
    const commit = (raw: string) => {
        const n = parseInt(raw);
        onChange(Number.isNaN(n) ? value : clamp(n, min, max));
        setDraft(null);
    };
    return (
        <label className={styles.field}>
            <span className={styles.label}>{label}</span>
            <div className={styles.stepper}>
                <button type="button" className={styles.stepBtn} onClick={() => onChange(clamp(value - 5, min, max))} aria-label="-5">−</button>
                <input className={styles.stepInput} inputMode="numeric" value={draft ?? String(value)}
                    onFocus={() => setDraft(String(value))}
                    onChange={e => setDraft(e.target.value.replace(/\D/g, ''))}
                    onBlur={e => commit(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') commit((e.target as HTMLInputElement).value); }} />
                <button type="button" className={styles.stepBtn} onClick={() => onChange(clamp(value + 5, min, max))} aria-label="+5">+</button>
            </div>
        </label>
    );
}

export function TempoGoalModal({ exercise, goal = null, excludeExerciseIds = [], onClose, onSaved, onDeleted }: TempoGoalModalProps) {
    const t = useTranslations('TempoGoals');
    const { formatExerciseList } = useTranslatedExercise();
    const editing = !!goal;

    const [options, setOptions] = useState<GoalExercise[] | null>(exercise ? [exercise] : null);
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState<GoalExercise | null>(exercise ?? null);
    const [start, setStart] = useState(() => goal?.start_bpm ?? (exercise ? defaultsFor(exercise).start : 60));
    const [target, setTarget] = useState(() => goal?.target_bpm ?? (exercise ? defaultsFor(exercise).target : 100));
    const [step, setStep] = useState(goal?.step_bpm ?? GOAL_DEFAULTS.step_bpm);
    const [runs, setRuns] = useState(goal?.runs_required ?? GOAL_DEFAULTS.runs_required);
    const [mode, setMode] = useState<TempoGoalMode>(goal?.mode ?? GOAL_DEFAULTS.mode);
    const [restart, setRestart] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);

    // Picker: the user's own exercises that use a tempo, with their best logged BPM.
    useEffect(() => {
        if (exercise) return;
        let alive = true;
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            // The library: own exercises and saved catalog scores (with the user's goal).
            const { data: exs } = await supabase.from('library_exercises')
                .select('id, user_id, title, technique, bpm_goal, bpm_suggested, has_bpm, translations')
                .order('added_at', { ascending: false });
            const list = formatExerciseList((exs ?? []) as Exercise[]).filter(e => e.has_bpm !== false);
            const ids = list.map(e => e.id);
            const best: Record<string, number> = {};
            if (ids.length) {
                const { data: logs } = await supabase.from('practice_logs').select('exercise_id, bpm_used')
                    .eq('user_id', user.id).in('exercise_id', ids);
                logs?.forEach(l => { if (l.bpm_used && (!best[l.exercise_id] || l.bpm_used > best[l.exercise_id])) best[l.exercise_id] = l.bpm_used; });
            }
            if (alive) setOptions(list.map(e => ({ ...e, best_bpm: best[e.id] ?? null })));
        })();
        return () => { alive = false; };
        // formatExerciseList is recreated every render; the list only needs loading once.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [exercise]);

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        return (options ?? [])
            .filter(e => !excludeExerciseIds.includes(e.id))
            .filter(e => !q || e.title.toLowerCase().includes(q) || e.technique?.toLowerCase().includes(q));
    }, [options, search, excludeExerciseIds]);

    const pick = (ex: GoalExercise) => {
        setSelected(ex);
        const d = defaultsFor(ex);
        setStart(d.start);
        setTarget(d.target);
        setError(null);
    };

    const milestones = buildMilestones(start, target, step);
    const valid = !!selected && target > start;
    const settings = { start_bpm: start, target_bpm: target, step_bpm: step, runs_required: runs, mode };
    // Editing: where the climb stands on the new path (the tempo it is on, the runs it keeps).
    const landing = goal && valid ? applyEdit(goal, settings, restart) : null;

    const handleSubmit = async () => {
        if (!selected) { setError(t('errors.pickExercise')); return; }
        if (target <= start) { setError(t('errors.targetAboveStart')); return; }
        setSaving(true); setError(null);
        try {
            onSaved(goal ? await updateGoal(goal, settings, restart) : await createGoal({ exercise_id: selected.id, ...settings }));
        } catch (e) {
            const code = (e as { code?: string })?.code;
            setError(code === DUPLICATE_ACTIVE_GOAL ? t('errors.duplicate') : isMissingTableError(e) ? t('errors.missingTable') : t('errors.save'));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!goal) return;
        setDeleting(true);
        try {
            await deleteGoal(goal.id);
            onDeleted?.();
        } catch {
            setConfirmDelete(false);
            setError(t('errors.delete'));
        } finally {
            setDeleting(false);
        }
    };

    if (confirmDelete && selected) {
        return (
            <DeleteConfirmModal
                title={t('deleteModal.title')} itemName={selected.title}
                warningMessage={t('deleteModal.warning')} isDeleting={deleting}
                onConfirm={handleDelete} onCancel={() => setConfirmDelete(false)}
            />
        );
    }

    return (
        <Modal title={editing ? t('modal.editTitle') : t('modal.title')} subtitle={t('modal.subtitle', { runs })} onClose={onClose}>
            {/* Exercise */}
            <div className={styles.field}>
                <span className={styles.label}>{t('modal.exercise')}</span>
                {selected ? (
                    <div className={styles.selected}>
                        <div>
                            <div className={styles.selectedTitle}>{selected.title}</div>
                            {!editing && selected.best_bpm ? <div className={styles.meta}>{t('modal.bestBpm', { bpm: selected.best_bpm })}</div> : null}
                        </div>
                        {!exercise && (
                            <button type="button" className={styles.linkBtn} onClick={() => setSelected(null)}>{t('modal.change')}</button>
                        )}
                    </div>
                ) : (
                    <>
                        <input className={styles.search} placeholder={t('modal.search')} value={search} onChange={e => setSearch(e.target.value)} autoFocus />
                        <div className={styles.list}>
                            {options === null ? (
                                <div className={styles.empty}>{t('modal.loading')}</div>
                            ) : visible.length === 0 ? (
                                <div className={styles.empty}>{t('modal.noExercises')}</div>
                            ) : visible.map(ex => (
                                <button key={ex.id} type="button" className={styles.option} onClick={() => pick(ex)}>
                                    <span className={styles.optionTitle}>{ex.title}</span>
                                    <span className={styles.meta}>
                                        {ex.best_bpm ? `${ex.best_bpm} BPM` : ex.bpm_suggested ? `~${ex.bpm_suggested} BPM` : ''}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {selected && (<>
                <div className={styles.row}>
                    <BpmStepper label={t('modal.startBpm')} value={start} min={MIN_BPM} max={MAX_BPM - 1}
                        onChange={v => { setStart(v); if (target <= v) setTarget(Math.min(MAX_BPM, v + step)); }} />
                    <BpmStepper label={t('modal.targetBpm')} value={target} min={MIN_BPM + 1} max={MAX_BPM} onChange={setTarget} />
                </div>

                <div className={styles.field}>
                    <span className={styles.label}>{t('modal.step')}</span>
                    <div className={styles.segmented}>
                        {GOAL_STEP_OPTIONS.map(s => (
                            <button key={s} type="button" className={cx(styles.seg, step === s && styles.segOn)} onClick={() => setStep(s)}>+{s}</button>
                        ))}
                    </div>
                </div>

                <div className={styles.preview}>
                    <span className={styles.meta}>{t('modal.milestones', { count: milestones.length, runs })}</span>
                    <div className={styles.path}>
                        {milestones.map((bpm, i) => (
                            <span key={bpm} className={cx(styles.pathItem, landing?.current_bpm === bpm && styles.pathCurrent)}>
                                {i > 0 && <span className={styles.arrow}>→</span>}<span className={styles.pathBpm}>{bpm}</span>
                            </span>
                        ))}
                    </div>
                    {goal && landing && (
                        <span className={styles.meta}>
                            {restart
                                ? t('modal.progressRestart', { bpm: landing.current_bpm })
                                : landing.current_bpm !== goal.current_bpm
                                    ? t('modal.progressMoved', { from: goal.current_bpm, bpm: landing.current_bpm })
                                    : t('modal.progressKept', { bpm: landing.current_bpm, done: landing.clean_runs, runs })}
                        </span>
                    )}
                </div>

                <div className={styles.row}>
                    <div className={styles.field}>
                        <span className={styles.label}>{t('modal.runs')}</span>
                        <div className={styles.segmented}>
                            {GOAL_RUNS_OPTIONS.map(r => (
                                <button key={r} type="button" className={cx(styles.seg, runs === r && styles.segOn)} onClick={() => setRuns(r)}>{r}</button>
                            ))}
                        </div>
                    </div>
                    <div className={styles.field}>
                        <span className={styles.label}>{t('modal.mode')}</span>
                        <div className={styles.segmented}>
                            {(['streak', 'total'] as const).map(m => (
                                <button key={m} type="button" className={cx(styles.seg, mode === m && styles.segOn)} onClick={() => setMode(m)}>{t(`modal.mode_${m}`)}</button>
                            ))}
                        </div>
                    </div>
                </div>
                <span className={styles.hint}>{t(`modal.modeHint_${mode}`)}</span>

                {editing && (
                    <div className={styles.manage}>
                        <label className={styles.check}>
                            <input type="checkbox" checked={restart} onChange={e => setRestart(e.target.checked)} />
                            {t('modal.restart')}
                        </label>
                        {onDeleted && (
                            <button type="button" className={styles.dangerLink} onClick={() => setConfirmDelete(true)}>{t('modal.delete')}</button>
                        )}
                    </div>
                )}
            </>)}

            {error && <div className={styles.error}>{error}</div>}

            <ModalActions onClose={onClose} onSubmit={valid ? handleSubmit : () => setError(selected ? t('errors.targetAboveStart') : t('errors.pickExercise'))}
                uploading={saving} label={editing ? t('modal.save') : t('modal.create')} />
        </Modal>
    );
}
