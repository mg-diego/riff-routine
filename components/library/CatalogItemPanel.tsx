"use client";

import { useTranslations } from 'next-intl';
import type { Exercise } from '@/lib/types';
import { cx } from '@/lib/cx';
import { ExerciseOverview } from './ExerciseOverview';
import styles from './CatalogItemPanel.module.css';

interface CatalogItemPanelProps {
    /** Already translated. */
    exercise: Exercise;
    bpmGoal: string | number;
    setBpmGoal: (v: string) => void;
    saving: boolean;
    /** The goal in the field is the saved one, just written. */
    saved: boolean;
    error: string | null;
    onSave: () => void;
    onDuplicate: () => void;
    onRemove: () => void;
}

/**
 * A saved catalog score: its content belongs to the catalog (and gets its fixes),
 * so only the user's goal is editable. Duplicating gives an own copy to change freely.
 */
export function CatalogItemPanel({ exercise, bpmGoal, setBpmGoal, saving, saved, error, onSave, onDuplicate, onRemove }: CatalogItemPanelProps) {
    const t = useTranslations('CatalogItemPanel');

    return (
        <ExerciseOverview exercise={exercise}>
            <div className={styles.side}>
                {exercise.notes && (
                    <section className={cx('surface-card', styles.card)}>
                        <h2 className={styles.heading}>{t('notesTitle')}</h2>
                        <p className={styles.notes}>{exercise.notes}</p>
                    </section>
                )}

                <form className={cx('surface-card', styles.card)} onSubmit={e => { e.preventDefault(); onSave(); }}>
                    <label className={styles.heading} htmlFor="catalog-goal">{t('goalLabel')}</label>
                    <div className={styles.goalRow}>
                        <input
                            id="catalog-goal" type="number" min="20" max="300" inputMode="numeric"
                            value={bpmGoal} onChange={e => setBpmGoal(e.target.value)}
                            placeholder={t('goalPlaceholder')} className={styles.input}
                        />
                        <button type="submit" disabled={saving} className={styles.secondary}>
                            {saving ? t('saving') : t('save')}
                        </button>
                        <span role="status" className={styles.hint}>{saved ? t('saved') : ''}</span>
                    </div>
                    <p className={styles.hint}>{t('goalHint')}</p>
                </form>

                {error && <div className="alert-error">⚠ {error}</div>}

                <div className={styles.more}>
                    <div>
                        <button type="button" onClick={onDuplicate} disabled={saving} className={styles.quiet}>{t('duplicate')}</button>
                        <p className={styles.hint}>{t('duplicateHint')}</p>
                    </div>
                    <div>
                        <button type="button" onClick={onRemove} disabled={saving} className={styles.quiet}>{t('remove')}</button>
                        <p className={styles.hint}>{t('removeHint')}</p>
                    </div>
                </div>
            </div>
        </ExerciseOverview>
    );
}
