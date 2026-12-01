"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useTranslations, useLocale } from 'next-intl';
import styles from './ConsistencyHeatmap.module.css';

type ActivityLog = { created_at: string; duration_seconds: number | null };

/** Minutes per local day (YYYY-MM-DD). */
function minutesByDay(logs: ActivityLog[]): Record<string, number> {
  const activityMap: Record<string, number> = {};
  logs.forEach(({ created_at, duration_seconds }) => {
    if (!duration_seconds) return;
    const d = new Date(created_at);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    activityMap[dateKey] = (activityMap[dateKey] || 0) + (duration_seconds / 60);
  });
  return activityMap;
}

interface ConsistencyHeatmapProps {
  /** Logs already loaded (one exercise's history): drawn as they are, nothing is fetched. */
  logs?: ActivityLog[];
  /** Heading instead of the default one ("Practice consistency"). */
  title?: string;
}

export function ConsistencyHeatmap({ logs, title }: ConsistencyHeatmapProps = {}) {
  const t = useTranslations('ConsistencyHeatmap');
  const locale = useLocale();
  const [fetched, setFetched] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(!logs);
  const given = useMemo(() => (logs ? minutesByDay(logs) : null), [logs]);
  const data = given ?? fetched;

  useEffect(() => {
    if (logs) return;
    const fetchActivity = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Every practised minute is in a log; adding the sessions too would count it twice.
      const { data: logsData } = await supabase
        .from('practice_logs')
        .select('created_at, duration_seconds')
        .eq('user_id', user.id);

      setFetched(minutesByDay(logsData ?? []));
      setLoading(false);
    };

    fetchActivity();
  }, [logs]);

  const today = new Date();
  const days = [];
  const daysToShow = 365;
  
  const startDay = new Date(today);
  startDay.setDate(today.getDate() - daysToShow + 1);
  const startDayOfWeek = startDay.getDay();

  for (let i = 0; i < startDayOfWeek; i++) {
    days.push(null);
  }

  for (let i = 0; i < daysToShow; i++) {
    const d = new Date(startDay);
    d.setDate(startDay.getDate() + i);
    days.push(d);
  }

  const getColor = (minutes: number) => {
    if (minutes === 0) return 'var(--surface2)';
    if (minutes < 15) return 'rgba(220,185,138,0.2)';
    if (minutes < 30) return 'rgba(220,185,138,0.5)';
    if (minutes < 60) return 'rgba(220,185,138,0.8)';
    return 'var(--gold)';
  };

  const months = [
    t('months.0'), t('months.1'), t('months.2'), t('months.3'), 
    t('months.4'), t('months.5'), t('months.6'), t('months.7'), 
    t('months.8'), t('months.9'), t('months.10'), t('months.11')
  ];

  const columnsCount = Math.ceil(days.length / 7);
  const monthLabels = [];
  let lastMonth = -1;

  for (let i = 0; i < columnsCount; i++) {
    const dayIndex = i * 7;
    const dayInCol = days.slice(dayIndex, dayIndex + 7).find(d => d !== null);
    
    if (dayInCol) {
      const currentMonth = dayInCol.getMonth();
      if (currentMonth !== lastMonth) {
        monthLabels.push({ text: months[currentMonth], colIndex: i });
        lastMonth = currentMonth;
      }
    }
  }

  if (loading) return null;

  return (
    <div data-onboarding={logs ? undefined : 'stats-chart'} className={styles.titleBox}>
      <h3 className={styles.titleSubheading}>
        {title ?? t('title')}
      </h3>
      
      <div className={styles.monStack}>
        
        <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${columnsCount}, var(--cell))` }}>
          {monthLabels.map(label => (
            <span key={label.colIndex} className={styles.label} style={{ gridColumn: label.colIndex + 1 }}>
              {label.text}
            </span>
          ))}
        </div>

        <div className={styles.monRow}>
          <div className={styles.monGrid}>
            <span className={styles.monGridLabel}></span>
            <span className={styles.monGridLabel}>{t('weekdays.mon')}</span>
            <span className={styles.monGridLabel}></span>
            <span className={styles.monGridLabel}>{t('weekdays.wed')}</span>
            <span className={styles.monGridLabel}></span>
            <span className={styles.monGridLabel}>{t('weekdays.fri')}</span>
            <span className={styles.monGridLabel}></span>
          </div>

          <div className={styles.tooltipGrid}>
            {days.map((day, index) => {
              if (!day) {
                return <div key={`empty-${index}`} className={styles.block} />;
              }

              const dateKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
              const minutes = data[dateKey] || 0;
              
              const dateStr = day.toLocaleDateString(locale === 'es' ? 'es-ES' : 'en-US', { 
                day: 'numeric', 
                month: 'long', 
                year: 'numeric' 
              });

              return (
                <div
                  key={dateKey}
                  title={t('tooltip', { date: dateStr, minutes: Math.round(minutes) })}
                  className={styles.tooltip} style={{ backgroundColor: getColor(minutes) }}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.lessRow}>
        <span>{t('legend.less')}</span>
        <div className={styles.row}>
          <div className={styles.box} />
          <div className={styles.lessRowBox} />
          <div className={styles.box3} />
          <div className={styles.box4} />
          <div className={styles.box5} />
        </div>
        <span>{t('legend.more')}</span>
      </div>
    </div>
  );
}