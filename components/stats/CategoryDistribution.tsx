"use client";

import React from 'react';
import { useTranslations } from 'next-intl';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { usePracticeBreakdown } from '@/hooks/usePracticeBreakdown';
import styles from './CategoryDistribution.module.css';

interface Props { dateFilter: string; }

/** Ranked practice time per technique (taxonomy); time without techniques is noted apart. */
export function CategoryDistribution({ dateFilter }: Props) {
  const t = useTranslations('CategoryDistribution');
  const { techniqueLabel } = useTaxonomy();
  const { loading, breakdown } = usePracticeBreakdown(dateFilter);

  const formatTime = (totalMinutes: number) => {
    if (!totalMinutes) return `0 ${t('timeUnits.minute')}`;
    const m = Math.round(totalMinutes);
    if (m < 60) return `${m} ${t('timeUnits.minute')}`;
    const months = Math.floor(m / 43200); let rem = m % 43200;
    const days = Math.floor(rem / 1440); rem = rem % 1440;
    const hours = Math.floor(rem / 60); const mins = rem % 60;
    const parts: string[] = [];
    if (months > 0) parts.push(`${months} ${months > 1 ? t('timeUnits.months') : t('timeUnits.month')}`);
    if (days > 0) parts.push(`${days}${t('timeUnits.day')}`);
    if (hours > 0) parts.push(`${hours}${t('timeUnits.hour')}`);
    if (mins > 0) parts.push(`${mins}${t('timeUnits.minute')}`);
    return parts.join(' ');
  };

  if (loading) return (
    <div className={styles.frame}>
      <span className="loader" />
    </div>
  );

  const ranked = (breakdown?.byTechnique ?? []).filter(([, minutes]) => minutes >= 0.5);
  const untagged = breakdown?.withoutTechnique ?? 0;
  const techniqueTotal = ranked.reduce((acc, [, minutes]) => acc + minutes, 0);

  if (ranked.length === 0) return (
    <div className={`${styles.frame} ${styles.frameEmpty}`}>
      <h3 className={styles.title}>{t('title')}</h3>
      <p className={styles.empty}>{breakdown && breakdown.totalMinutes > 0 ? t('noTechniques') : t('noData')}</p>
    </div>
  );

  // Ranked list: each bar is the technique's share of technique time, scaled to the largest.
  const max = ranked[0][1] || 1;

  return (
    <div className={styles.frame}>
      <h3 className={styles.title}>{t('title')}</h3>
      <ol className={styles.list}>
        {ranked.map(([tech, minutes]) => {
          const pct = techniqueTotal > 0 ? (minutes / techniqueTotal) * 100 : 0;
          return (
            <li key={tech} className={styles.item}>
              <div className={styles.itemHead}>
                <span className={styles.name}>{techniqueLabel(tech)}</span>
                <span className={styles.figure}>
                  {formatTime(minutes)} <span className={styles.pct}>{pct.toFixed(1)}%</span>
                </span>
              </div>
              <div className={styles.bar} style={{ width: `${(minutes / max) * 100}%` }} />
            </li>
          );
        })}
      </ol>
      {untagged >= 1 && (
        <p className={styles.untagged}>{t('untagged', { time: formatTime(untagged) })}</p>
      )}
    </div>
  );
}
