"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getStartDate } from '@/lib/utils';
import { useTranslations, useLocale } from 'next-intl';
import { Exercise } from '@/lib/types';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import styles from './RecentActivity.module.css';
import { cx } from '@/lib/cx';

interface Props { dateFilter: string; }

interface ActivityLog {
  id: string;
  created_at: string;
  bpm_used: number | null;
  duration_seconds: number | null;
  exercises: { id: string; title: string };
}

interface GroupedDay {
  dateLabel: string;
  logs: ActivityLog[];
}

const ITEMS_PER_PAGE = 6;

export function RecentActivity({ dateFilter }: Props) {
  const router = useRouter();
  const t = useTranslations('RecentActivity');
  const locale = useLocale();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => { setPage(1); }, [dateFilter]);
  useEffect(() => { fetchActivity(); }, [page, dateFilter]);

  const { formatExercise } = useTranslatedExercise();

  const fetchActivity = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    const from = (page - 1) * ITEMS_PER_PAGE;
    const to = from + ITEMS_PER_PAGE - 1;

    let query = supabase
      .from('practice_logs')
      .select('id, created_at, bpm_used, duration_seconds, exercises(id, user_id, title, translations)', { count: 'exact' })
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    const startDate = getStartDate(dateFilter);
    if (startDate) query = query.gte('created_at', startDate);

    const { data, count } = await query.range(from, to);

    if (data) {
      setLogs(data.map((log: any) => {
        const rawExercise = Array.isArray(log.exercises) ? log.exercises[0] : log.exercises;
        const translatedEx = formatExercise(rawExercise as Exercise);

        return {
          id: log.id,
          created_at: log.created_at,
          bpm_used: log.bpm_used,
          duration_seconds: log.duration_seconds,
          exercises: {
            id: rawExercise?.id || '',
            title: translatedEx?.title || '',
          }
        };
      }));
    }
    if (count !== null) setTotalCount(count);
    setLoading(false);
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '—';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m} min` : `${s} s`;
  };

  const getDateLabel = (iso: string) => {
    const date = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    const isToday = date.toDateString() === today.toDateString();
    const isYesterday = date.toDateString() === yesterday.toDateString();
    if (isToday) return t('dates.today');
    if (isYesterday) return t('dates.yesterday');
    return date.toLocaleDateString(locale === 'es' ? 'es-ES' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  };

  const grouped: GroupedDay[] = [];
  logs.forEach(log => {
    const label = getDateLabel(log.created_at);
    const existing = grouped.find(g => g.dateLabel === label);
    if (existing) existing.logs.push(log);
    else grouped.push({ dateLabel: label, logs: [log] });
  });

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  if (loading) return (
    <div className={styles.row}>
      <span className="loader" />
    </div>
  );

  if (logs.length === 0 && page === 1) return (
    <div className={styles.emptyBox}>
      <p className={styles.emptyText}>{t('empty')}</p>
    </div>
  );

  return (
    <div className={styles.card}>
      <div className={styles.titleRow}>
        <h2 className={styles.titleHeading}>
          {t('title')}
        </h2>
        <span className={styles.totalCountLabel}>{t('totalCount', { count: totalCount })}</span>
      </div>

      <div className={styles.days}>
        {grouped.map(group => (
          <div key={group.dateLabel}>
            <div className={styles.dateLabelRow}>
              <span className={styles.dateLabel}>
                {group.dateLabel}
              </span>
            </div>

            <div className={styles.items}>
              {group.logs.map(log => {
                const isClickable = log.bpm_used != null && log.exercises?.id;

                return (
                  <div key={log.id} 
                    onClick={() => {
                      if (isClickable) {
                        router.push(`/library/${log.exercises.id}/history`);
                      }
                    }}
                    className={cx(styles.item, isClickable && styles.clickable)}
                  >
                    <span className={styles.name}>{log.exercises?.title || t('unknownExercise')}</span>
                    <span className={styles.time}>{formatDuration(log.duration_seconds)}</span>
                    <span className={styles.bpm}>{log.bpm_used ? `${log.bpm_used} BPM` : ''}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className={styles.paginationRow}>
          <span className={styles.paginationLabel}>
            {t('pagination', { current: page, total: totalPages })}
          </span>
          <div className={styles.prevRow}>
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className={styles.prevButton}
            >
              {t('prev')}
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className={styles.prevButton}
            >
              {t('next')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}