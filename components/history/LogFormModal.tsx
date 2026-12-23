"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Modal } from '@/components/ui/Modal';
import { SPEED_SUBDIVISIONS, DEFAULT_SPEED_PER_BEAT } from '@/lib/speedLicks';
import type { PracticeLogDetail } from '@/lib/types';
import styles from './History.module.css';

/** Which tool detail the form asks for next to the BPM. */
export type LogDetailKind = 'speed' | 'rhythm' | null;

export interface LogFormValues {
    createdAt: string;
    bpm: number | null;
    durationSeconds: number;
    detail: PracticeLogDetail | null;
}

interface Props {
    /** The log being edited (undefined = a new one, dated now). */
    initial?: { created_at: string; bpm_used: number | null; duration_seconds: number | null; per_beat?: number | null; rhythm_level?: number | null };
    /** Show the BPM field at all. */
    hasBpm: boolean;
    /** The BPM is the point of the log (exercises with a logged BPM); optional for tempo tools. */
    bpmRequired: boolean;
    detailKind: LogDetailKind;
    onSubmit: (values: LogFormValues) => Promise<void>;
    onClose: () => void;
}

/** Value for <input type="datetime-local"> in local time. */
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function LogFormModal({ initial, hasBpm, bpmRequired, detailKind, onSubmit, onClose }: Props) {
    const t = useTranslations('ExerciseHistoryPage');
    const ts = useTranslations('SpeedPanel');
    const [date, setDate] = useState(toLocalInput(initial ? new Date(initial.created_at) : new Date()));
    const [bpm, setBpm] = useState(initial?.bpm_used ? String(initial.bpm_used) : '');
    const [minutes, setMinutes] = useState(initial?.duration_seconds ? String(Math.round(initial.duration_seconds / 60)) : '');
    const [perBeat, setPerBeat] = useState(String(initial?.per_beat ?? DEFAULT_SPEED_PER_BEAT));
    const [level, setLevel] = useState(initial?.rhythm_level ? String(initial.rhythm_level) : '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const bpmValue = parseInt(bpm, 10);
    const bpmGiven = hasBpm && bpm.trim() !== '';
    const canSave = !!date && !saving && (!bpmRequired || bpmGiven);

    const submit = async () => {
        setError(null);
        const when = new Date(date);
        if (isNaN(when.getTime())) return setError(t('errors.invalidDate'));
        if (bpmGiven && (isNaN(bpmValue) || bpmValue <= 0 || bpmValue > 400)) return setError(t('errors.invalidBpm'));
        const mins = parseInt(minutes, 10);
        // Only the minutes are edited: left as they were, the seconds stay too.
        const before = initial?.duration_seconds ?? 0;
        const durationSeconds = isNaN(mins) ? 0 : before && mins === Math.round(before / 60) ? before : mins * 60;
        if (minutes.trim() && (isNaN(mins) || mins < 0)) return setError(t('errors.invalidMinutes'));

        const tempo = bpmGiven ? bpmValue : null;
        // The detail says what the tempo means, so it goes with a tempo only.
        const detail: PracticeLogDetail | null = tempo === null ? null
            : detailKind === 'speed' ? { per_beat: parseInt(perBeat, 10) }
            : detailKind === 'rhythm' ? { rhythm_level: level ? parseInt(level, 10) : null }
            : null;

        setSaving(true);
        try {
            await onSubmit({ createdAt: when.toISOString(), bpm: tempo, durationSeconds, detail });
        } catch (err) {
            setError(`${t('errors.saveFailed')} ${(err as { message?: string })?.message ?? String(err)}`);
            setSaving(false);
        }
    };

    return (
        <Modal
            title={initial ? t('manualEntry.editTitle') : t('manualEntry.title')}
            subtitle={initial ? t('manualEntry.editSubtitle') : t('manualEntry.subtitle')}
            onClose={onClose}
        >
            <label className={styles.field}>
                <span className={styles.fieldLabel}>{t('manualEntry.dateTime')}</span>
                <input type="datetime-local" className={styles.input} value={date} onChange={e => setDate(e.target.value)} />
            </label>

            <div className={styles.fieldGrid}>
                {hasBpm && (
                    <label className={styles.field}>
                        <span className={styles.fieldLabel}>{bpmRequired ? t('manualEntry.bpm') : t('manualEntry.bpmOptional')}</span>
                        <input type="number" min={1} max={400} inputMode="numeric" className={styles.input}
                            placeholder={t('manualEntry.bpmPlaceholder')} value={bpm} onChange={e => setBpm(e.target.value)} />
                    </label>
                )}
                <label className={styles.field}>
                    <span className={styles.fieldLabel}>{t('manualEntry.minutes')}</span>
                    <input type="number" min={0} inputMode="numeric" className={styles.input}
                        placeholder={t('manualEntry.minutesPlaceholder')} value={minutes} onChange={e => setMinutes(e.target.value)} />
                </label>
                {detailKind === 'speed' && (
                    <label className={styles.field}>
                        <span className={styles.fieldLabel}>{t('manualEntry.perBeat')}</span>
                        <select className={styles.input} value={perBeat} onChange={e => setPerBeat(e.target.value)} disabled={!bpmGiven}>
                            {SPEED_SUBDIVISIONS.map(s => <option key={s.value} value={s.value}>{ts(`sub.${s.key}`)}</option>)}
                        </select>
                    </label>
                )}
                {detailKind === 'rhythm' && (
                    <label className={styles.field}>
                        <span className={styles.fieldLabel}>{t('manualEntry.level')}</span>
                        <select className={styles.input} value={level} onChange={e => setLevel(e.target.value)} disabled={!bpmGiven}>
                            <option value="">{t('manualEntry.levelNone')}</option>
                            {[1, 2, 3, 4, 5].map(l => <option key={l} value={l}>{t('list.level', { level: l })}</option>)}
                        </select>
                    </label>
                )}
            </div>

            {error && <p className={styles.formError} role="alert">{error}</p>}

            <div className={styles.actions}>
                <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={saving}>{t('manualEntry.cancel')}</button>
                <button type="button" className={styles.primaryButton} onClick={() => void submit()} disabled={!canSave}>
                    {saving ? t('manualEntry.saving') : t('manualEntry.save')}
                </button>
            </div>
        </Modal>
    );
}
