"use client";

import React from 'react';
import { BpmVelocityKpi } from './BpmVelocityKpi';
import { formatTime } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import styles from './GlobalKpis.module.css';
import { cx } from '@/lib/cx';

interface GlobalKpisProps {
  totalTimeMinutes: number;
  activeDays: number;
  streak: number;
  loading: boolean;
}

export function GlobalKpis({ totalTimeMinutes, activeDays, streak, loading }: GlobalKpisProps) {
  const t = useTranslations('GlobalKpis');

  if (loading) return (
    <div className="loader-container">
      <span className="loader" />
    </div>
  );

  const getStreakMessage = (count: number) => {
    if (count >= 30) return t('streakMessages.epic');
    if (count >= 14) return t('streakMessages.incredible');
    return t('streakMessages.great');
  };

  return (
    <div data-onboarding="stats-01" className={styles.strip}>

      <div className={styles.cell}>
        <p className={styles.label}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          {t('totalTime')}
        </p>
        <p className={styles.value}>
          {formatTime(totalTimeMinutes).map((part: { value: number; unit: string }, index: number) => (
            <React.Fragment key={index}>
              <span>{part.value}</span>
              <span className={styles.unit}>{part.unit}</span>
            </React.Fragment>
          ))}
        </p>
      </div>

      <div className={styles.cell}>
        <p className={styles.label}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          {t('activeDays')}
        </p>
        <p className={styles.value}>
          {activeDays}
          <span className={styles.unit}>{t('daysUnit', { count: activeDays })}</span>
        </p>
      </div>

      <div className={styles.cell}>
        <p className={styles.label}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>
          {t('currentStreak')}
        </p>
        <p className={cx(styles.value, streak > 0 && styles.valueLive)}>
          {streak}
          <span className={styles.unit}>{t('daysUnit', { count: streak })}</span>
        </p>
        {streak >= 7 && (
          <p className={styles.caption}>{getStreakMessage(streak)}</p>
        )}
      </div>

      <BpmVelocityKpi />
    </div>
  );
}
