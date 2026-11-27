"use client";

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useTranslations } from 'next-intl';
import styles from './BpmVelocityKpi.module.css';
import kpi from './GlobalKpis.module.css';

export function BpmVelocityKpi() {
  const t = useTranslations('BpmVelocityKpi');
  const [velocity, setVelocity] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBpmVelocity = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: logs } = await supabase
        .from('practice_logs')
        .select('exercise_id, bpm_used, created_at')
        .eq('user_id', user.id);

      if (!logs || logs.length === 0) {
        setVelocity(0);
        setLoading(false);
        return;
      }

      const now = new Date();
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(now.getDate() - 7);

      const recentMaxBpm = new Map<string, number>();
      const pastMaxBpm = new Map<string, number>();

      logs.forEach(log => {
        const logDate = new Date(log.created_at);
        const isRecent = logDate >= sevenDaysAgo;

        if (isRecent) {
          const currentMax = recentMaxBpm.get(log.exercise_id) || 0;
          if (log.bpm_used > currentMax) {
            recentMaxBpm.set(log.exercise_id, log.bpm_used);
          }
        } else {
          const currentMax = pastMaxBpm.get(log.exercise_id) || 0;
          if (log.bpm_used > currentMax) {
            pastMaxBpm.set(log.exercise_id, log.bpm_used);
          }
        }
      });

      let totalDelta = 0;
      let count = 0;

      recentMaxBpm.forEach((recentBpm, exerciseId) => {
        const pastBpm = pastMaxBpm.get(exerciseId);
        if (pastBpm !== undefined && pastBpm > 0) {
          totalDelta += (recentBpm - pastBpm);
          count++;
        }
      });

      if (count > 0) {
        setVelocity(Math.round(totalDelta / count));
      } else {
        setVelocity(0);
      }
      
      setLoading(false);
    };

    fetchBpmVelocity();
  }, []);

  const isPositive = velocity !== null && velocity > 0;
  const isNeutral = !velocity;
  const sign = isPositive ? '+' : '';

  // Shares the KPI strip's cell styles so it reads as the strip's fourth figure
  return (
    <div className={kpi.cell}>
      <p className={kpi.label}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg>
        {t('title')}
      </p>
      <p className={kpi.value}>
        {loading ? (
          <span className={styles.placeholder} />
        ) : (
          <span className={isPositive ? styles.up : isNeutral ? undefined : styles.down}>{sign}{velocity}</span>
        )}
        <span className={kpi.unit}>{t('unit')}</span>
      </p>
      <p className={kpi.caption}>{t('description')}</p>
    </div>
  );
}
