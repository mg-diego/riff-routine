"use client";

import React from 'react';
import { useTranslations } from 'next-intl';
import { Exercise } from '@/lib/types';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { practiceHref } from '@/lib/library';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { ExerciseThumb } from './ExerciseThumb';
import { cx } from '@/lib/cx';
import styles from './CatalogItemPanel.module.css';

interface CatalogItemPanelProps {
    /** Already translated. */
    exercise: Exercise;
    bpmGoal: string | number;
    setBpmGoal: (v: string) => void;
    saving: boolean;
    error: string | null;
    onSave: () => void;
    onDuplicate: () => void;
    onRemove: () => void;
}

/**
 * A saved catalog score: its content belongs to the catalog (and gets its fixes),
 * so only the user's goal is editable. Duplicating gives an own copy to change freely.
 */
export function CatalogItemPanel({ exercise, bpmGoal, setBpmGoal, saving, error, onSave, onDuplicate, onRemove }: CatalogItemPanelProps) {
    const t = useTranslations('CatalogItemPanel');
    const tr = useTranslations('ExerciseRow');
    const { describe } = useTaxonomy();
    const d = describe(exercise);
    const cats = [d.areaLabel, ...(d.format !== 'exercise' ? [d.formatLabel] : []), ...d.techniqueLabels];
    const diff = exercise.difficulty || 1;

    return (
        <div className={styles.layout}>
            {/* Main card: what the exercise is */}
            <div className={cx('surface-card', styles.main)}>
                <div className={styles.header}>
                    <ExerciseThumb area={d.area} coverUrl={exercise.cover_url} label={d.areaLabel} size="xl" />
                    <div className={styles.identity}>
                        <span className={styles.badge}>{tr('systemBadge')}</span>
                        <h1 className={styles.title}>{exercise.title}</h1>
                        <div className={styles.meta}>
                            <span style={{ color: DIFFICULTY_COLORS[diff] }}>{tr('level', { level: diff })}</span>
                            {cats.map(c => <span key={c}>{c}</span>)}
                            {exercise.bpm_suggested && <span>{t('suggested', { bpm: exercise.bpm_suggested })}</span>}
                        </div>
                    </div>
                </div>

                {exercise.notes && <p className={styles.notes}>{exercise.notes}</p>}
            </div>

            {/* Side card: the user's own goal and actions */}
            <div className={cx('surface-card', styles.side)}>
                <div className={styles.goal}>
                    <label className={styles.label} htmlFor="catalog-goal">{t('goalLabel')}</label>
                    <input
                        id="catalog-goal" type="number" min="20" max="300" inputMode="numeric"
                        value={bpmGoal} onChange={e => setBpmGoal(e.target.value)}
                        placeholder={t('goalPlaceholder')} className={styles.input}
                    />
                    <p className={styles.hint}>{t('goalHint')}</p>
                </div>

                {error && <div className="alert-error">⚠ {error}</div>}

                <div className={styles.actions}>
                    <button onClick={onSave} disabled={saving} className={styles.primary}>
                        {saving ? t('saving') : t('save')}
                    </button>
                    <a href={practiceHref(exercise)} className={styles.secondary}>{tr('play')}</a>
                </div>

                <div className={styles.more}>
                    <div>
                        <p className={styles.moreTitle}>{t('duplicateTitle')}</p>
                        <p className={styles.hint}>{t('duplicateHint')}</p>
                    </div>
                    <button onClick={onDuplicate} disabled={saving} className={styles.secondary}>{t('duplicate')}</button>
                </div>
                <div className={styles.more}>
                    <div>
                        <p className={styles.moreTitle}>{t('removeTitle')}</p>
                        <p className={styles.hint}>{t('removeHint')}</p>
                    </div>
                    <button onClick={onRemove} disabled={saving} className={styles.danger}>{t('remove')}</button>
                </div>
            </div>
        </div>
    );
}
