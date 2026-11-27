"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { getStartDate } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { Exercise } from '@/lib/types';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import styles from './CategoryDistribution.module.css';

interface DistributionData { name: string; value: number; }

interface Props { dateFilter: string; }

export function CategoryDistribution({ dateFilter }: Props) {
  const t = useTranslations('CategoryDistribution');
  const [data, setData] = useState<DistributionData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchDistribution(); }, [dateFilter]);

  const { formatExercise } = useTranslatedExercise();

  const fetchDistribution = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    let query = supabase
      .from('practice_logs')
      .select('duration_seconds, exercises(id, user_id, title, technique)')
      .eq('user_id', user.id);

    const startDate = getStartDate(dateFilter);
    if (startDate) query = query.gte('created_at', startDate);

    const { data: logs } = await query;

    if (logs) {
      const stats: Record<string, number> = {};

      logs.forEach((log: any) => {
        const rawExercise = Array.isArray(log.exercises) ? log.exercises[0] : log.exercises;
        const translatedEx = formatExercise(rawExercise as Exercise);
        const techniqueField = translatedEx?.technique || t('generalFallback');
        const seconds = log.duration_seconds || 0;
        const techniqueList = techniqueField.split(',').map((t: string) => t.trim()).filter(Boolean);

        if (techniqueList.length > 0) {
          const secsEach = seconds / techniqueList.length;
          techniqueList.forEach((tech: string) => {
            stats[tech] = (stats[tech] || 0) + secsEach;
          });
        }
      });

      setData(
        Object.entries(stats)
          .map(([name, secs]) => ({ name, value: Number((secs / 60).toFixed(1)) }))
          .filter(d => d.value > 0)
          .sort((a, b) => b.value - a.value)
      );
    }
    setLoading(false);
  };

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

  const totalMinutesAllCategories = useMemo(() => {
    return data.reduce((acc, curr) => acc + curr.value, 0);
  }, [data]);

  if (loading) return (
    <div className={styles.frame}>
      <span className="loader" />
    </div>
  );

  if (data.length === 0) return (
    <div className={`${styles.frame} ${styles.frameEmpty}`}>
      <h3 className={styles.title}>{t('title')}</h3>
      <p className={styles.empty}>{t('noData')}</p>
    </div>
  );

  // Ranked list: the bar is each technique's share of practice time, scaled to the largest
  const max = data[0]?.value || 1;

  return (
    <div className={styles.frame}>
      <h3 className={styles.title}>{t('title')}</h3>
      <ol className={styles.list}>
        {data.map(d => {
          const pct = totalMinutesAllCategories > 0 ? (d.value / totalMinutesAllCategories) * 100 : 0;
          return (
            <li key={d.name} className={styles.item}>
              <div className={styles.itemHead}>
                <span className={styles.name}>{d.name}</span>
                <span className={styles.figure}>
                  {formatTime(d.value)} <span className={styles.pct}>{pct.toFixed(1)}%</span>
                </span>
              </div>
              <div className={styles.bar} style={{ width: `${(d.value / max) * 100}%` }} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
