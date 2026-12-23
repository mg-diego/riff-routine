"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AREAS, FORMATS, TECHNIQUE_GROUPS, TECHNIQUES_LIST, parseClassification, type Classification, type Technique, type TechniqueGroup } from '@/lib/taxonomy';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTranslations } from 'next-intl';
import { useExerciseActions } from '@/hooks/useExerciseActions';
import styles from './page.module.css';
import ui from '@/components/ui/ui.module.css';
import { cx } from '@/lib/cx';

interface ParsedExercise {
    id: string;
    title: string;
    classification: Classification;
    /** Something of the classification was written or picked (a row can't be saved without it). */
    classified: boolean;
    /** Words that are no technique, format or area of the library. */
    unknown: string[];
    bpm_goal: string;
}

const BPM_RANGE = { min: 20, max: 400 };
/** "120", "120 BPM", or empty. Anything else ("10 min") is pointed out instead of saved as a tempo. */
const readBpm = (text: string) => text.replace(/\s*bpm$/i, '').trim();
const isValidGoal = (bpm: string) => bpm === '' || (/^\d+$/.test(bpm) && +bpm >= BPM_RANGE.min && +bpm <= BPM_RANGE.max);

export default function ImportExercisesPage() {
    const router = useRouter();
    const t = useTranslations('ImportExercisesPage');
    
    // --- Integramos el Hook ---
    const { saving, error: hookError, setError: setHookError, validateLimit, importBulkExercises } = useExerciseActions();

    const [inputText, setInputText] = useState('');
    const [parsedData, setParsedData] = useState<ParsedExercise[]>([]);
    const [globalError, setGlobalError] = useState<string | null>(null);
    const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

    const { t: tx, areaLabel, techniqueLabel, formatLabel, summary } = useTaxonomy();
    // The library's own names, as they show in it (plus their ids and the names the list took before).
    const readTags = (text: string) => parseClassification(text, [
        ...AREAS.map(value => ({ kind: 'area' as const, value, label: areaLabel(value) })),
        ...TECHNIQUES_LIST.map(value => ({ kind: 'technique' as const, value, label: techniqueLabel(value) })),
        ...FORMATS.map(value => ({ kind: 'format' as const, value, label: formatLabel(value) })),
    ]);

    const rowError = (row: ParsedExercise): string | undefined =>
        row.unknown.length > 0 ? t('errors.invalidTechnique', { techs: row.unknown.join(', ') })
            : !row.classified ? t('errors.techniqueRequired') : undefined;
    const hasError = (row: ParsedExercise) => !!rowError(row) || !row.title.trim() || !isValidGoal(row.bpm_goal);

    const parseText = async () => {
        setGlobalError(null);
        setHookError(null);
        const lines = inputText.split('\n');
        const extracted: ParsedExercise[] = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;

            const parts = line.split('--').map(p => p.trim());
            if (parts.length > 0 && parts[0] !== '') {
                const title = parts[0];
                extracted.push({
                    id: crypto.randomUUID(),
                    title,
                    ...readTags(parts[1] || ''),
                    bpm_goal: readBpm(parts[2] || ''),
                });
            }
        }

        if (extracted.length === 0) {
            setGlobalError(t('errors.noValidExercises'));
            setParsedData([]);
            return;
        }

        // --- Validación limpia a través del hook ---
        const canProceed = await validateLimit(extracted.length);
        if (!canProceed) return; // El modal se dispara automáticamente desde el hook

        setParsedData(extracted);
    };

    const handleUpdateRow = (id: string, fields: Partial<ParsedExercise>) =>
        setParsedData(prev => prev.map(row => (row.id === id ? { ...row, ...fields } : row)));

    // Picking from the list settles the row: the words it couldn't read go.
    const classify = (row: ParsedExercise, fields: Partial<Classification>) =>
        handleUpdateRow(row.id, { classification: { ...row.classification, ...fields }, classified: true, unknown: [] });
    const toggleTechnique = (row: ParsedExercise, tech: Technique) => {
        const { techniques } = row.classification;
        classify(row, { techniques: techniques.includes(tech) ? techniques.filter(x => x !== tech) : [...techniques, tech] });
    };

    const handleRemoveRow = (id: string) => {
        setParsedData(prev => prev.filter(row => row.id !== id));
    };

    const handleImport = async () => {
        const hasErrors = parsedData.some(hasError);
        if (hasErrors) {
            setGlobalError(t('errors.fixErrors'));
            return;
        }

        if (parsedData.length === 0) return;

        // --- Ejecución limpia a través del hook ---
        const success = await importBulkExercises(parsedData);
        if (success) {
            router.push('/library');
        }
    };

    const hasInvalidRows = parsedData.some(hasError);
    const displayError = globalError || hookError;

    return (
        <div className={styles.back}>
            <button
                onClick={() => router.push('/library')}
                className={ui.backLink}
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
                </svg>
                {t('back')}
            </button>

            <h1 className={cx('page-title', styles.title)}>{t('title')}</h1>

            {parsedData.length === 0 ? (
                <div className={styles.layout}>
                    {/* Main card: paste the list */}
                    <div className={cx('surface-card', styles.main)}>
                        <p className={styles.textText}>{t('instructions.text')}</p>

                        <textarea
                            value={inputText}
                            onChange={(e) => {
                                setInputText(e.target.value);
                                if (globalError) setGlobalError(null);
                            }}
                            placeholder={t('input.placeholder')}
                            className={styles.placeholderTextarea}
                        />

                        {displayError && (
                            <div className={`alert-error ${styles.block}`}>
                                ⚠ {displayError}
                            </div>
                        )}

                        <button
                            onClick={parseText}
                            disabled={inputText.trim() === ''}
                            className={styles.analyzeButton} style={{ cursor: inputText.trim() === '' ? 'not-allowed' : 'pointer' }}
                        >
                            {t('input.analyzeButton')}
                        </button>
                    </div>

                    {/* Side card: the format reference, in view while typing */}
                    <div className={cx('surface-card', styles.side)}>
                        <div className={styles.formatRequiredBox}>
                            <p className={styles.formatRequiredText}>{t('instructions.formatRequired')}</p>
                            <code className={styles.formatExampleCode}>{t('instructions.formatExample')}</code><br /><br />
                            <code className={styles.example1Code}>{t('instructions.example1')}</code><br />
                            <code className={styles.example1Code}>{t('instructions.example2')}</code>
                        </div>
                        {([
                            ['allowedTechniques', TECHNIQUES_LIST.map(techniqueLabel)],
                            ['allowedFormats', FORMATS.map(formatLabel)],
                            ['allowedAreas', AREAS.map(areaLabel)],
                        ] as const).map(([key, labels]) => (
                            <div key={key} className={styles.allowedTechniques}>
                                <p className={styles.allowedTechniquesText}>{t(`instructions.${key}`)}</p>
                                <div className={styles.row}>
                                    {labels.map(label => <span key={label} className={styles.label}>{label}</span>)}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="surface-card">
                    <div className={styles.titleRow}>
                        <h3 className={styles.titleSubheading}>{t('review.title', { count: parsedData.length })}</h3>
                        <button onClick={() => { setParsedData([]); setOpenDropdownId(null); }} className={styles.backToTextButton}>
                            {t('review.backToText')}
                        </button>
                    </div>

                    <div className={styles.titleStack}>
                        {parsedData.map((ex) => {
                            const error = rowError(ex);
                            const bpmOk = isValidGoal(ex.bpm_goal);
                            const isOpen = openDropdownId === ex.id;

                            return (
                                <div key={ex.id} className={styles.titleGrid} style={{ background: error ? 'rgba(231,76,60,0.05)' : 'rgba(0,0,0,0.2)', border: `1px solid ${error ? 'rgba(231,76,60,0.3)' : 'rgba(255,255,255,0.05)'}` }}>
                                    
                                    {/* Título */}
                                    <div className={styles.titleGridStack}>
                                        <label className={styles.titleFieldLabel}>{t('review.labels.title')}</label>
                                        <input type="text" value={ex.title} onChange={(e) => handleUpdateRow(ex.id, { title: e.target.value })} className={styles.input} style={{ border: `1px solid ${!ex.title.trim() ? '#e74c3c' : 'rgba(255,255,255,0.1)'}` }} />
                                    </div>

                                    {/* Técnica */}
                                    <div className={styles.techniqueStack}>
                                        <label className={styles.titleFieldLabel}>{t('review.labels.technique')}</label>
                                        {isOpen && <div className={styles.overlay} onClick={() => setOpenDropdownId(null)} />}
                                        <button onClick={() => setOpenDropdownId(isOpen ? null : ex.id)} className={styles.selectButton} style={{ border: `1px solid ${error ? '#e74c3c' : 'rgba(255,255,255,0.1)'}`, color: ex.classified ? 'var(--text)' : 'var(--muted)' }}>
                                            <span className={styles.selectLabel}>{ex.classified ? summary(ex.classification) : t('review.labels.select')}</span>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={styles.icon} style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }}><polyline points="6 9 12 15 18 9"></polyline></svg>
                                        </button>

                                        {isOpen && (
                                            <div className={styles.layer}>
                                                {(Object.keys(TECHNIQUE_GROUPS) as TechniqueGroup[]).map(group => (
                                                    <React.Fragment key={group}>
                                                        <p className={styles.optionGroup}>{tx(`groups.${group}`)}</p>
                                                        {TECHNIQUE_GROUPS[group].map(tech => (
                                                            <label key={tech} className={styles.fieldLabel}>
                                                                <input type="checkbox" checked={ex.classification.techniques.includes(tech)} onChange={() => toggleTechnique(ex, tech)} className={styles.techniqueStackInput} />
                                                                {techniqueLabel(tech)}
                                                            </label>
                                                        ))}
                                                    </React.Fragment>
                                                ))}
                                                <p className={styles.optionGroup}>{t('review.labels.format')}</p>
                                                {FORMATS.map(format => (
                                                    <label key={format} className={styles.fieldLabel}>
                                                        <input type="radio" name={`format-${ex.id}`} checked={ex.classified && ex.classification.format === format} onChange={() => classify(ex, { format })} className={styles.techniqueStackInput} />
                                                        {formatLabel(format)}
                                                    </label>
                                                ))}
                                                <p className={styles.optionGroup}>{t('review.labels.area')}</p>
                                                {AREAS.map(area => (
                                                    <label key={area} className={styles.fieldLabel}>
                                                        <input type="radio" name={`area-${ex.id}`} checked={ex.classified && ex.classification.area === area} onChange={() => classify(ex, { area })} className={styles.techniqueStackInput} />
                                                        {areaLabel(area)}
                                                    </label>
                                                ))}
                                            </div>
                                        )}
                                        {error && <span className={styles.errorLabel}>{error}</span>}
                                    </div>

                                    {/* BPM */}
                                    <div className={styles.titleGridStack}>
                                        <label className={styles.titleFieldLabel}>{t('review.labels.bpm')}</label>
                                        <input type="text" inputMode="numeric" value={ex.bpm_goal} aria-invalid={!bpmOk} onChange={(e) => handleUpdateRow(ex.id, { bpm_goal: e.target.value.trim() })} placeholder={t('review.labels.optional')} className={styles.optionalInput} />
                                        {!bpmOk && <span className={styles.errorLabel}>{t('errors.invalidBpm', BPM_RANGE)}</span>}
                                    </div>

                                    {/* Borrar Fila */}
                                    <div className={styles.deleteRow}>
                                        <button onClick={() => handleRemoveRow(ex.id)} className={styles.deleteRowButton} title={t('review.actions.deleteRow')}>
                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2-2v2"></path></svg>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {displayError && (
                        <div className={`alert-error ${styles.text}`}>
                            ⚠ {displayError}
                        </div>
                    )}

                    <button
                        onClick={handleImport}
                        disabled={saving || hasInvalidRows}
                        className={styles.savingButton} style={{ cursor: saving || hasInvalidRows ? 'not-allowed' : 'pointer', opacity: saving || hasInvalidRows ? 0.5 : 1 }}
                    >
                        {saving ? t('review.actions.saving') : t('review.actions.confirmSave')}
                    </button>
                </div>
            )}

        </div>
    );
}