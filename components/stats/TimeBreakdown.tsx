"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { CategoryDistribution } from './CategoryDistribution';
import { SkillsRadar } from './SkillsRadar';
import styles from './TimeBreakdown.module.css';

const VIEWS = ['focus', 'radar'] as const;

/** Practice time of the period, by technique or by area. */
export function TimeBreakdown({ dateFilter }: { dateFilter: string }) {
  const t = useTranslations('TimeBreakdown');
  const [view, setView] = useState<typeof VIEWS[number]>('focus');

  return (
    <div className={styles.frame}>
      <div className={styles.switch} role="group" aria-label={t('label')}>
        {VIEWS.map(v => (
          <button key={v} type="button" aria-pressed={v === view} className={cx(styles.option, v === view && styles.on)} onClick={() => setView(v)}>
            {t(v)}
          </button>
        ))}
      </div>
      {view === 'focus' ? <CategoryDistribution dateFilter={dateFilter} /> : <SkillsRadar dateFilter={dateFilter} />}
    </div>
  );
}
