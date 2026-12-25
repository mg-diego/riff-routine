"use client";

import { useTranslations } from 'next-intl';
import { formatMinutes } from '@/lib/utils';
import styles from './GlobalKpis.module.css';

interface GlobalKpisProps {
  totalTimeMinutes: number;
  activeDays: number;
  streak: number;
  goals: number;
}

/** Four figures since the account began, whatever the period chosen above. */
export function GlobalKpis({ totalTimeMinutes, activeDays, streak, goals }: GlobalKpisProps) {
  const t = useTranslations('GlobalKpis');
  const cells = [
    [formatMinutes(totalTimeMinutes), t('totalTime')],
    [activeDays, t('activeDays', { count: activeDays })],
    [t('days', { count: streak }), t('currentStreak')],
    [goals, t('goals', { count: goals })],
  ];
  return (
    <dl className={styles.strip}>
      {cells.map(([value, label]) => (
        <div key={label} className={styles.cell}>
          <dt className={styles.label}>{label}</dt>
          <dd className={styles.value}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
