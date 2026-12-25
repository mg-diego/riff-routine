"use client";

import React from 'react';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { useTranslations } from 'next-intl';
import { FORMATS, type Classification } from '@/lib/taxonomy';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import styles from './ExerciseForm.module.css';
import { cx } from '@/lib/cx';
import { CoverPicker } from './CoverPicker';
import { AreaPicker, TechniquePicker, chipStyle } from './TaxonomyFields';

interface ExerciseFormProps {
    name: string;
    setName: React.Dispatch<React.SetStateAction<string>>;
    classification: Classification;
    setClassification: React.Dispatch<React.SetStateAction<Classification>>;
    bpmSuggested: number | string;
    setBpmSuggested: React.Dispatch<React.SetStateAction<number | string>>;
    bpmGoal: number | string;
    setBpmGoal: React.Dispatch<React.SetStateAction<number | string>>;
    difficulty: number;
    setDifficulty: React.Dispatch<React.SetStateAction<number>>;
    notes: string;
    setNotes: React.Dispatch<React.SetStateAction<string>>;
    /** Album cover (songs, solos, riffs). Omit both to hide the picker. */
    cover?: string | null;
    setCover?: (value: string | null) => void;
    /** Top of the side column: the score file drop zone. */
    file?: React.ReactNode;
    /** Optional recording of the song, under the score file. */
    audio?: React.ReactNode;
    /** Bottom of the side column: error and save button, kept in view while the classification scrolls. */
    footer?: React.ReactNode;
}

const labelStyle: React.CSSProperties = {
    display: 'block', fontSize: '0.875rem', fontWeight: 500,
    color: 'var(--text)',
    marginBottom: '0.5rem',
};

export function ExerciseForm({
    name, setName, classification, setClassification, bpmSuggested, setBpmSuggested, bpmGoal, setBpmGoal, difficulty, setDifficulty, notes, setNotes, cover = null, setCover, file, audio, footer
}: ExerciseFormProps) {
    const t = useTranslations('ExerciseForm');
    const tConstants = useTranslations('MusicConstants');
    const { formatLabel } = useTaxonomy();

    return (
        <div className={styles.layout}>
            {/* Main column: what the exercise is */}
            <div className={cx('surface-card', styles.main)}>
                <div>
                    <label style={labelStyle}>{t('name')}</label>
                    <input type="text" value={name} onChange={e => setName(e.target.value)}
                        placeholder={t('namePlaceholder')}
                        className={cx(styles.input, styles.nameInput)} />
                </div>

                <div className={styles.taxonomy}>
                    {/* Area: what skill it trains (one, required) */}
                    <div>
                        <label style={labelStyle}>{t('area')}</label>
                        <AreaPicker value={classification.area} onChange={area => setClassification(prev => ({ ...prev, area }))} />
                    </div>

                    {/* Format: what kind of piece it is (one) */}
                    <div>
                        <label style={labelStyle}>{t('format')}</label>
                        <div className={styles.chipRow}>
                            {FORMATS.map(f => (
                                <button key={f} type="button" aria-pressed={classification.format === f}
                                    onClick={() => setClassification(prev => ({ ...prev, format: f }))}
                                    className={styles.button} style={chipStyle(classification.format === f)}>
                                    {formatLabel(f)}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Techniques: which mechanics it drills (optional, several) */}
                    <div>
                        <label style={labelStyle}>
                            {t('techniques')}
                            <span className={styles.optionalLabel}>{t('optional')}</span>
                            {classification.techniques.length > 0 && (
                                <span className={styles.selectedLabel}>
                                    {t('selected', { count: classification.techniques.length })}
                                </span>
                            )}
                        </label>
                        <TechniquePicker value={classification.techniques} onChange={techniques => setClassification(prev => ({ ...prev, techniques }))} />
                    </div>
                </div>
            </div>

            {/* Side column: file, cover and practice details, with the save action at the bottom */}
            <div className={cx('surface-card', styles.side)}>
                {file}

                {audio}

                {setCover && (
                    <CoverPicker title={name} area={classification.area} value={cover} onChange={setCover} />
                )}

                <div className={styles.bpmSuggestedGrid}>
                    <div>
                        <label style={labelStyle}>{t('bpmSuggested')}</label>
                        <input type="number" min="20" max="300" value={bpmSuggested} onChange={e => setBpmSuggested(e.target.value)}
                            placeholder={t('bpmSuggestedPlaceholder')} className={`${styles.input} ${styles.inputFocusable}`} />
                    </div>
                    <div>
                        <label style={labelStyle}>{t('bpmGoal')}</label>
                        <input type="number" min="20" max="300" value={bpmGoal} onChange={e => setBpmGoal(e.target.value)}
                            placeholder={t('bpmGoalPlaceholder')} className={`${styles.input} ${styles.bpmGoalPlaceholderFocusable}`} />
                    </div>
                </div>

                <div>
                    <label style={labelStyle}>
                        {t('difficulty')}
                        <span className={styles.difficultyLevelLabel} style={{ color: DIFFICULTY_COLORS[difficulty] }}>
                            {t('difficultyLevel', { level: difficulty, label: tConstants(`difficulty.${difficulty}`) })}
                        </span>
                    </label>
                    <div className={styles.row}>
                        {[1, 2, 3, 4, 5].map(n => (
                            <button key={n} onClick={() => setDifficulty(n)} className={styles.button2} style={{ background: difficulty >= n ? DIFFICULTY_COLORS[n] : 'rgba(255,255,255,0.05)', color: difficulty >= n ? 'var(--on-primary)' : 'var(--muted)', transform: difficulty === n ? 'scale(1.08)' : 'scale(1)' }}>{n}</button>
                        ))}
                    </div>
                </div>

                <div>
                    <label style={labelStyle}>{t('notes')}</label>
                    <textarea value={notes} onChange={e => setNotes(e.target.value)}
                        placeholder={t('notesPlaceholder')}
                        rows={3} className={cx(styles.input, styles.notesPlaceholderTextarea)} />
                </div>

                {footer}
            </div>
        </div>
    );
}