"use client";

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import styles from './WeekGoal.module.css';

interface Props {
  /** This week, Monday first: whether a session was saved that day. */
  days: boolean[];
  /** Days a week they mean to practise (null: not chosen yet). */
  target: number | null;
  onTarget: (days: number) => void;
  loading?: boolean;
}

const TARGETS = [1, 2, 3, 4, 5, 6, 7];

/**
 * The weekly goal, in place of the streak: days, not minutes; every Monday starts from zero;
 * missing it says nothing. Meeting it shows a quiet check (docs/primera-experiencia.md).
 */
export function WeekGoal({ days, target, onTarget, loading = false }: Props) {
  const t = useTranslations('WeekGoal');
  const locale = useLocale();
  const [editing, setEditing] = useState(false);
  const done = days.filter(Boolean).length;
  const met = target !== null && done >= target;
  const todayIndex = (new Date().getDay() + 6) % 7;

  // Narrow weekday names from the locale (Monday first)
  const monday = new Date(2024, 0, 1); // a Monday
  const dayNames = Array.from({ length: 7 }, (_, i) =>
    new Date(monday.getFullYear(), 0, 1 + i).toLocaleDateString(locale, { weekday: 'narrow' }));

  const choose = (d: number) => { onTarget(d); setEditing(false); };

  return (
    <div className={styles.goal}>
      <p className={styles.label}>
        <span className={styles.labelText}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          {t('label')}
        </span>
        {!loading && (
          <button type="button" className={styles.edit} onClick={() => setEditing(e => !e)} aria-expanded={editing}>
            {target === null ? t('set') : t('change')}
          </button>
        )}
      </p>

      {editing ? (
        <div className={styles.picker}>
          <span className={styles.pickerLabel}>{t('question')}</span>
          <div className={styles.chips} role="radiogroup" aria-label={t('question')}>
            {TARGETS.map(d => (
              <button key={d} type="button" role="radio" aria-checked={target === d}
                className={cx(styles.chip, target === d && styles.chipOn)} onClick={() => choose(d)}>{d}</button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p className={cx(styles.value, met && styles.valueMet)}>
            {loading ? '—' : target === null ? t('days', { count: done }) : t('ofTarget', { done, target })}
          </p>
          <div className={styles.week} aria-hidden="true">
            {days.map((on, i) => (
              <span key={i} className={styles.day}>
                <span className={cx(styles.dot, on && styles.dotOn, i === todayIndex && styles.dotToday)} />
                <span className={styles.dayName}>{dayNames[i]}</span>
              </span>
            ))}
          </div>
          {met && <p className={styles.note}>{t('met')}</p>}
        </>
      )}
    </div>
  );
}
