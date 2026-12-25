"use client";

import { useEffect, useMemo, useState } from 'react';
import { localDayKey, practisedDays } from '@/lib/practiceDay';
import { getStartDate, wholeMinutes } from '@/lib/utils';
import { supabase } from '@/lib/supabase';
import { GlobalKpis } from '@/components/stats/GlobalKpis';
import { RecentActivity } from '@/components/stats/RecentActivity';
import { ConsistencyHeatmap } from '@/components/stats/ConsistencyHeatmap';
import { TimeBreakdown } from '@/components/stats/TimeBreakdown';
import { BpmRise } from '@/components/stats/BpmRise';
import { goalsReached, type RiseLog } from '@/lib/bpmRise';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import type { Exercise } from '@/lib/types';
import { useTranslations } from 'next-intl';
import { SUBSCRIPTION_TIERS, SubscriptionTier } from '@/lib/constants';
import { FREE_TIER_LIMITS, fetchSubscriptionTier } from '@/lib/subscription';
import { BecomeProModal } from '@/components/ui/BecomeProModal';
import styles from './page.module.css';

export default function StatsPage() {
  const t = useTranslations('StatsPage');
  const p = useTranslations('BecomeProModal');

  const DATE_OPTIONS = [
    { value: '7',  label: t('dateOptions.7days') },
    { value: '30', label: t('dateOptions.30days') },
    { value: '90', label: t('dateOptions.90days') },
    { value: 'all', label: t('dateOptions.allTime') },
  ];

  const [dateFilter, setDateFilter] = useState('30');
  const [loading, setLoading] = useState(true);
  const [totalTimeMinutes, setTotalTimeMinutes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [activeDays, setActiveDays] = useState(0);
  const [goals, setGoals] = useState(0);
  const [logs, setLogs] = useState<RiseLog[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const { formatExercise } = useTranslatedExercise();

  const [userTier, setUserTier] = useState<SubscriptionTier>(SUBSCRIPTION_TIERS.FREE);
  const [showProModal, setShowProModal] = useState(false);

  useEffect(() => { fetchGlobalStats(); }, []);

  const fetchGlobalStats = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    setUserTier(await fetchSubscriptionTier(user.id));

    // Finished sessions only (like the home page): one opened and left without practising has no total.
    const { data: sessionsData } = await supabase
      .from('practice_sessions')
      .select('id, started_at, total_duration_seconds')
      .eq('user_id', user.id)
      .not('total_duration_seconds', 'is', null);

    const [{ data: logsData }, { data: library }] = await Promise.all([
      supabase
        .from('practice_logs')
        .select('id, exercise_id, bpm_used, created_at, duration_seconds, session_id')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      // Each exercise with this user's goal
      supabase.from('library_exercises').select('*'),
    ]);
    setLogs((logsData ?? []) as RiseLog[]);
    setExercises((library ?? []) as Exercise[]);
    setGoals(goalsReached(library ?? [], logsData ?? []));

    let totalSecs = 0;
    // Days with enough practice to count (lib/practiceDay): opening an exercise is not one.
    const allDates = practisedDays(sessionsData ?? [], logsData ?? [], { wholeHistory: true });

    sessionsData?.forEach(s => {
      totalSecs += s.total_duration_seconds || 0;
    });

    logsData?.forEach(log => {
      if (!log.session_id) {
        totalSecs += log.duration_seconds || 0;
      }
    });

    setTotalTimeMinutes(wholeMinutes(totalSecs));
    setActiveDays(allDates.size);

    const today = new Date();
    const todayStr = localDayKey(today);
    const yesterday = new Date(today); 
    yesterday.setDate(today.getDate() - 1);
    const yesterdayStr = localDayKey(yesterday);
    
    let currentStreak = 0;
    
    if (allDates.has(todayStr) || allDates.has(yesterdayStr)) {
      const startRef = allDates.has(todayStr) ? today : yesterday;
      let d = 0;
      while (true) {
        const check = new Date(startRef); 
        check.setDate(startRef.getDate() - d);
        if (allDates.has(localDayKey(check))) { 
          currentStreak++; 
          d++; 
        } else {
          break;
        }
      }
    }
    
    setStreak(currentStreak);
    setLoading(false);
  };

  // The tempo of a tool (or of an exercise without BPM) is not a climb to show
  const withTempo = useMemo(
    () => new Map(exercises.filter(e => e.kind !== 'tool' && e.has_bpm !== false).map(e => [e.id, { title: formatExercise(e).title, goal: e.bpm_goal ?? null }])),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- formatExercise is new on every render
    [exercises],
  );
  const from = getStartDate(dateFilter);
  const periodLogs = useMemo(
    () => logs.filter(l => withTempo.has(l.exercise_id) && (!from || new Date(l.created_at) >= new Date(from))),
    [logs, withTempo, from],
  );

  const isPro = userTier !== SUBSCRIPTION_TIERS.FREE;

  return (
    <div className={styles.titleStack}>

      <div className={styles.titleRow}>
        <div>
          <h1 className="page-title">
            {t('title')}
          </h1>
          <p className="page-subtitle">
            {t('subtitle')}
          </p>
        </div>
        <div className={styles.row}>
          {DATE_OPTIONS.map(opt => {
            const isLocked = !isPro && (opt.value === 'all' || Number(opt.value) > FREE_TIER_LIMITS.statsDays);
            
            return (
              <button
                key={opt.value}
                onClick={() => isLocked ? setShowProModal(true) : setDateFilter(opt.value)}
                aria-pressed={dateFilter === opt.value}
                className={styles.button} style={{ background: dateFilter === opt.value ? 'var(--surface3)' : 'transparent', color: isLocked ? 'var(--faint)' : (dateFilter === opt.value ? 'var(--text)' : 'var(--muted)'), fontWeight: dateFilter === opt.value ? 550 : 450 }}
              >
                {opt.label}
                {isLocked && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={styles.icon}>
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? <div className="loader-container"><span className="loader" /></div> : (
        <>
          <BpmRise key={dateFilter} logs={periodLogs} from={from} exercises={withTempo} />
          <GlobalKpis totalTimeMinutes={totalTimeMinutes} activeDays={activeDays} streak={streak} goals={goals} />
        </>
      )}

      <ConsistencyHeatmap />

      <div className={styles.grid}>
        <div className={styles.titleStackBlock}>
          <TimeBreakdown dateFilter={dateFilter} />
        </div>
        <div className={styles.titleStackBlock}>
          <RecentActivity dateFilter={dateFilter} />
        </div>
      </div>

      {showProModal && (
        <BecomeProModal onClose={() => setShowProModal(false)} description={p('statsLimit')} />
      )}
    </div>
  );
}