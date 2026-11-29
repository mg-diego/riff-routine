"use client";

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { Modal, ModalActions } from '@/components/ui/Modal';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { MIN_BPM, MAX_BPM } from '@/hooks/useMetronome';
import { cx } from '@/lib/cx';
import { Exercise } from '@/lib/types';
import {
    buildMilestones, createGoal, DUPLICATE_ACTIVE_GOAL, isMissingTableError, GOAL_DEFAULTS, GOAL_RUNS_OPTIONS, GOAL_STEP_OPTIONS,
    type TempoGoal, type TempoGoalMode,
} from '@/lib/tempoGoals';
import styles from './TempoGoalModal.module.css';

type GoalExercise = Pick<Exercise, 'id' | 'title' | 'technique' | 'bpm_goal' | 'bpm_suggested'> & { best_bpm?: number | null };

interface TempoGoalModalProps {
    /** Fixed exercise (opened from the player); otherwise the user picks one. */
    exercise?: GoalExercise | null;
    /** Exercises that already have an active goal, hidden from the picker. */
    excludeExerciseIds?: string[];
    onClose: () => void;
    onCreated: (goal: TempoGoal) => void;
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

export function TempoGoalModal({ exercise, excludeExerciseIds = [], onClose, onCreated }: TempoGoalModalProps) {
    const t = useTranslations('TempoGoals');
    const { formatExerciseList } = useTranslatedExercise();

    const [options, setOptions] = useState<GoalExercise[] | null>(exercise ? [exercise] : null);
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState<GoalExercise | null>(exercise ?? null);
    const [start, setStart] = useState(() => (exercise ? defaultsFor(exercise).start : 60));
    const [target, setTarget] = useState(() => (exercise ? defaultsFor(exercise).target : 100));
    const [step, setStep] = useState(GOAL_DEFAULTS.step_bpm);
    const [runs, setRuns] = useState(GOAL_DEFAULTS.runs_required);
    const [mode, setMode] = useState<TempoGoalMode>(GOAL_DEFAULTS.mode);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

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

    const handleSubmit = async () => {
        if (!selected) { setError(t('errors.pickExercise')); return; }
        if (target <= start) { setError(t('errors.targetAboveStart')); return; }
        setSaving(true); setError(null);
        try {
            const goal = await createGoal({ exercise_id: selected.id, start_bpm: start, target_bpm: target, step_bpm: step, runs_required: runs, mode });
            onCreated(goal);
        } catch (e) {
            const code = (e as { code?: string })?.code;
            setError(code === DUPLICATE_ACTIVE_GOAL ? t('errors.duplicate') : isMissingTableError(e) ? t('errors.missingTable') : t('errors.save'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal title={t('modal.title')} subtitle={t('modal.subtitle', { runs })} onClose={onClose}>
            {/* Exercise */}
            <div className={styles.field}>
                <span className={styles.label}>{t('modal.exercise')}</span>
                {selected ? (
                    <div className={styles.selected}>
                        <div>
                            <div className={styles.selectedTitle}>{selected.title}</div>
                            {selected.best_bpm ? <div className={styles.meta}>{t('modal.bestBpm', { bpm: selected.best_bpm })}</div> : null}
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
                            <span key={bpm} className={styles.pathItem}>
                                {i > 0 && <span className={styles.arrow}>→</span>}{bpm}
                            </span>
                        ))}
                    </div>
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
            </>)}

            {error && <div className={styles.error}>{error}</div>}

            <ModalActions onClose={onClose} onSubmit={valid ? handleSubmit : () => setError(selected ? t('errors.targetAboveStart') : t('errors.pickExercise'))}
                uploading={saving} label={t('modal.create')} />
        </Modal>
    );
}
