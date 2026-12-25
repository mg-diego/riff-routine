"use client";

import React from 'react';
import { useTranslations } from 'next-intl';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { usePracticeBreakdown } from '@/hooks/usePracticeBreakdown';
import { formatMinutes } from '@/lib/utils';
import styles from './CategoryDistribution.module.css';

interface Props { dateFilter: string; }

/** Ranked practice time per technique (taxonomy); time without techniques is noted apart. */
export function CategoryDistribution({ dateFilter }: Props) {
  const t = useTranslations('CategoryDistribution');
  const { techniqueLabel } = useTaxonomy();
  const { loading, breakdown } = usePracticeBreakdown(dateFilter);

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
                  {formatMinutes(minutes)} <span className={styles.pct}>{pct.toFixed(1)}%</span>
                </span>
              </div>
              <div className={styles.bar} style={{ width: `${(minutes / max) * 100}%` }} />
            </li>
          );
        })}
      </ol>
      {untagged >= 1 && (
        <p className={styles.untagged}>{t('untagged', { time: formatMinutes(untagged) })}</p>
      )}
    </div>
  );
}
