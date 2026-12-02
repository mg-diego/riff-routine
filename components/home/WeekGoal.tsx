"use client";

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { formatKpiTime } from '@/lib/utils';
import styles from './WeekGoal.module.css';

interface Props {
  /** This week, Monday first: whether a session was saved that day. */
  days: boolean[];
  /** This week, Monday first: seconds practised that day. */
  seconds: number[];
  /** Seconds practised last week up to this same moment (0: nothing to compare with). */
  prevSeconds: number;
  /** Days a week they mean to practise (null: not chosen yet). */
  target: number | null;
  onTarget: (days: number) => void;
  loading?: boolean;
  className?: string;
}

const TARGETS = [1, 2, 3, 4, 5, 6, 7];

/**
 * The week at a glance, in place of the streak: days against the weekly goal (days, not minutes;
 * every Monday starts from zero; missing it says nothing), the time played and a bar per day.
 * Meeting the goal turns the figure gold (docs/primera-experiencia.md).
 */
export function WeekGoal({ days, seconds, prevSeconds, target, onTarget, loading = false, className }: Props) {
  const t = useTranslations('WeekGoal');
  const locale = useLocale();
  const [editing, setEditing] = useState(false);
  const done = days.filter(Boolean).length;
  const met = target !== null && done >= target;
  const todayIndex = (new Date().getDay() + 6) % 7;
  const total = seconds.reduce((a, s) => a + s, 0);
  const deltaMin = Math.round((total - prevSeconds) / 60);
  const peak = Math.max(...seconds, 1);

  // Short weekday names from the locale (Monday first)
  const dayNames = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }).replace('.', ''));

  const choose = (d: number) => { onTarget(d); setEditing(false); };

  return (
    <section className={cx(styles.card, className)}>
      <header className={styles.head}>
        <h2 className={styles.label}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          {t('title')}
        </h2>
        {!loading && (
          <button type="button" className={styles.edit} onClick={() => setEditing(e => !e)} aria-expanded={editing}>
            {editing ? t('cancel') : target === null ? t('set') : t('change')}
          </button>
        )}
      </header>

      {editing ? (
        <div className={styles.picker}>
          <p className={styles.question}>{t('question')}</p>
          <div className={styles.chips} role="radiogroup" aria-label={t('question')}>
            {TARGETS.map(d => (
              <button key={d} type="button" role="radio" aria-checked={target === d}
                className={cx(styles.chip, target === d && styles.chipOn)} onClick={() => choose(d)}>
                <span className={styles.chipNum}>{d}</span>
                <span className={styles.chipUnit}>{t('dayUnit', { count: d })}</span>
              </button>
            ))}
          </div>
          <p className={styles.hint}>{t('hint')}</p>
        </div>
      ) : (
        <>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <p className={styles.statLabel}>{t('label')}</p>
              <p className={cx(styles.value, met && styles.valueMet)}>
                {loading ? '—' : (
                  <>
                    {done}
                    <span className={styles.valueTarget}>
                      {target === null ? ` ${t('dayUnit', { count: done })}` : ` / ${target} ${t('dayUnit', { count: target })}`}
                    </span>
                  </>
                )}
              </p>
              {!loading && target !== null && (
                <div className={styles.segments} aria-hidden="true">
                  {Array.from({ length: target }, (_, i) => (
                    <span key={i} className={cx(styles.segment, i < done && styles.segmentOn)} />
                  ))}
                </div>
              )}
              {!loading && (
                <p className={styles.sub}>{met ? t('met') : target === null ? t('noGoal') : t('left', { count: target - done })}</p>
              )}
            </div>

            <div className={styles.stat}>
              <p className={styles.statLabel}>{t('time')}</p>
              <p className={styles.value}>{loading ? '—' : formatKpiTime(total, t('min'))}</p>
              {!loading && prevSeconds > 0 && deltaMin !== 0 && (
                <p className={cx(styles.sub, deltaMin > 0 && styles.subUp)}>
                  {deltaMin > 0 ? '+' : '−'}{t('vsLastWeek', { delta: Math.abs(deltaMin) })}
                </p>
              )}
            </div>
          </div>

          <ol className={styles.bars} aria-label={t('perDay')}>
            {seconds.map((s, i) => {
              const future = i > todayIndex;
              const time = formatKpiTime(s, t('min'));
              return (
                <li key={i} className={cx(styles.bar, i === todayIndex && styles.barToday, future && styles.barFuture)}
                  title={future ? undefined : `${dayNames[i]} · ${time}`}>
                  <span className={styles.barTrack}>
                    <span className={cx(styles.barFill, (s > 0 || days[i]) && styles.barFillOn)}
                      style={{ height: s > 0 ? `${Math.max(8, (s / peak) * 100)}%` : undefined }} />
                  </span>
                  <span className={styles.barDay}>{dayNames[i]}</span>
                  <span className={styles.srOnly}>{future ? '' : time}</span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
