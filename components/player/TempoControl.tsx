"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { clampBpm } from '@/hooks/useMetronome';
import { cx } from '@/lib/cx';
import styles from './TempoControl.module.css';

/** Quick tempos, as a share of the score's own. */
const PRESETS = [50, 75, 100];
const STEP = 5;

export interface TempoGoalField {
    /** As typed or resolved; empty = none. */
    value: string;
    /** Null where it is only shown (inside a routine, the guided session). */
    onChange: ((value: string) => void) | null;
    /** An active tempo goal sets it: it is edited there. */
    onEditTempoGoal: (() => void) | null;
}

interface Props {
    /** The tempo as typed ('' while the field is being rewritten). */
    value: string;
    /** What plays meanwhile. */
    bpm: number;
    onChange: (value: string) => void;
    onSet: (bpm: number) => void;
    /** Nothing to set yet. */
    disabled?: boolean;
    goal: TempoGoalField | null;
    /** The score's own tempo, for the shares of it (null = none to offer). */
    scoreBpm: number | null;
    suggested: number | null;
}

/** The exercise's one tempo (score, recording and click) and its goal: one block in the header, its controls in a panel. */
export function TempoControl({ value, bpm, onChange, onSet, disabled = false, goal, scoreBpm, suggested }: Props) {
    const t = useTranslations('PlayerHeader');
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onPointer = (e: PointerEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const shown = disabled ? '---' : value || String(bpm);

    return (
        <div ref={rootRef} className={styles.root}>
            <button type="button" className={styles.trigger} disabled={disabled} onClick={() => setOpen(o => !o)}
                aria-expanded={open} aria-haspopup="dialog" title={t('tooltips.tempo')}>
                <span className={styles.tempo}>
                    <span className={styles.value}>{shown}</span>
                    <span className={styles.unit}>BPM</span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                </span>
                {goal && <span className={styles.goal}>{goal.value ? t('labels.goal', { bpm: goal.value }) : t('labels.noGoal')}</span>}
            </button>

            {open && !disabled && (
                <div className={styles.panel} role="dialog" aria-label={t('labels.tempo')}>
                    <div className={styles.stepper}>
                        <button type="button" className={styles.step} onClick={() => onSet(clampBpm(bpm - STEP))} aria-label={t('labels.slower', { n: STEP })}>−</button>
                        <input type="number" inputMode="numeric" className={styles.field} value={value} aria-label={t('labels.currentBpm')}
                            placeholder={String(bpm)} onChange={e => onChange(e.target.value)} />
                        <button type="button" className={styles.step} onClick={() => onSet(clampBpm(bpm + STEP))} aria-label={t('labels.faster', { n: STEP })}>+</button>
                    </div>

                    {scoreBpm && (
                        <div className={styles.group}>
                            <span className={styles.label}>{t('labels.tempoPresets')}</span>
                            <div className={styles.presets} role="group" aria-label={t('labels.tempoPresets')}>
                                {PRESETS.map(pct => {
                                    const target = clampBpm((scoreBpm * pct) / 100);
                                    return (
                                        <button key={pct} type="button" aria-pressed={target === bpm}
                                            className={cx(styles.preset, target === bpm && styles.presetOn)}
                                            title={t('tooltips.tempoPreset', { pct, bpm: target })}
                                            onClick={() => onSet(target)}>{pct}%</button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {goal && (goal.onEditTempoGoal || goal.onChange) && (
                        <div className={styles.row}>
                            <span className={styles.label}>{t('labels.targetBpm')}</span>
                            {goal.onEditTempoGoal ? (
                                <button type="button" className={styles.link} title={t('tooltips.goalFromTempoGoal')}
                                    onClick={() => { setOpen(false); goal.onEditTempoGoal?.(); }}>{t('labels.editGoal', { bpm: goal.value || '---' })}</button>
                            ) : (
                                <input type="number" inputMode="numeric" className={styles.goalField} value={goal.value} placeholder="---"
                                    aria-label={t('labels.targetBpm')} onChange={e => goal.onChange?.(e.target.value)} />
                            )}
                        </div>
                    )}

                    {suggested && (
                        <div className={styles.row}>
                            <span className={styles.label}>{t('labels.suggestedBpm')}</span>
                            <button type="button" className={styles.link} onClick={() => onSet(clampBpm(suggested))}>{suggested} BPM</button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
