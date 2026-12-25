"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { cx } from '@/lib/cx';
import { createGoal, fetchActiveGoal, GOAL_DEFAULTS, type TempoGoal } from '@/lib/tempoGoals';
import { clearFirstSession, markOnboardingDone, readFirstSession, saveWeeklyDays, type FirstSessionRecord } from '@/lib/firstSession';
import { track } from '@/lib/track';
import { wholeMinutes } from '@/lib/utils';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import type { Exercise } from '@/lib/types';
import { WelcomeFrame } from '../WelcomeFrame';
import styles from '../welcome.module.css';

const GOAL_STEP = 5;
const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7];

/** Closing screen of the guided first session: only what really happened, and what comes next. */
export default function FirstSessionDonePage() {
  const t = useTranslations('WelcomeDone');
  const router = useRouter();
  const { formatExercise } = useTranslatedExercise();
  const [record] = useState<FirstSessionRecord | null>(() => readFirstSession());
  const [seconds, setSeconds] = useState<number | null>(null);
  const [exerciseTitle, setExerciseTitle] = useState<string | null>(null);
  const [goal, setGoal] = useState<TempoGoal | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Time actually saved since the guided session started (an hour back if there's no record)
      const since = record?.startedAt ?? new Date(Date.now() - 3600_000).toISOString();
      const { data: sessions } = await supabase.from('practice_sessions')
        .select('total_duration_seconds').eq('user_id', user.id)
        .gte('started_at', new Date(new Date(since).getTime() - 60_000).toISOString())
        .not('total_duration_seconds', 'is', null);
      const total = (sessions ?? []).reduce((a, s) => a + (s.total_duration_seconds || 0), 0);
      setSeconds(total);

      const passes = record?.passes ?? [];
      track('first_session_done', { seconds: total, passes: passes.length, pcts: passes.map(p => p.pct) });
      await markOnboardingDone();

      if (!record?.exerciseId) return;
      const { data: ex } = await supabase.from('library_exercises').select('*').eq('id', record.exerciseId).maybeSingle();
      if (ex) setExerciseTitle(formatExercise(ex as Exercise).title);

      // A tempo goal from the tempo played to the score's own, once
      const existing = await fetchActiveGoal(record.exerciseId).catch(() => null);
      if (existing) { setGoal(existing); return; }
      const start = Math.max(30, Math.min(290, record.playedBpm ?? passes[passes.length - 1]?.bpm ?? 0));
      if (!record.playedBpm && !passes.length) return;
      const target = Math.min(300, record.scoreBpm && record.scoreBpm > start ? record.scoreBpm : start + 20);
      try {
        setGoal(await createGoal({
          exercise_id: record.exerciseId, start_bpm: start, target_bpm: target, step_bpm: GOAL_STEP,
          runs_required: GOAL_DEFAULTS.runs_required, mode: GOAL_DEFAULTS.mode,
        }));
      } catch { /* the goals table may be missing: the screen works without it */ }
    })();
  }, [record, formatExercise]);

  const chooseDays = (d: number) => { setDays(d); saveWeeklyDays(d); };

  const goHome = () => { clearFirstSession(); router.push('/home'); };

  const passes = record?.passes ?? [];
  const minutes = seconds === null ? null : wholeMinutes(seconds);
  const bpm = record?.playedBpm ?? passes[passes.length - 1]?.bpm ?? null;
  const first = passes[0]?.pct;
  const last = passes[passes.length - 1]?.pct;

  return (
    <WelcomeFrame
      titleLines={[t('titleLine1'), t('titleLine2'), t('titleLine3')]}
      lead={passes.length ? t('leadPasses', { count: passes.length }) : t('lead')}
    >
      <h2 className={styles.title}>{t('summaryTitle')}</h2>

      <section className={styles.stats}>
        <div className={styles.stat}>
          <p className={styles.statLabel}>{t('time')}</p>
          <p className={styles.statValue}>{minutes === null ? '—' : t('minutes', { m: minutes })}</p>
        </div>
        {bpm && (
          <div className={styles.stat}>
            <p className={styles.statLabel}>{t('tempo')}</p>
            <p className={styles.statValue}>{bpm} <small>BPM</small></p>
          </div>
        )}
        {first !== undefined && (
          <div className={styles.stat}>
            <p className={styles.statLabel}>{t('accuracy')}</p>
            <p className={styles.statValue}>
              {passes.length > 1 ? <>{first} % <span className={styles.arrow}>→</span> <span className={styles.data}>{last} %</span></> : <span className={styles.data}>{first} %</span>}
            </p>
          </div>
        )}
      </section>

      {goal && (
        <section className={styles.question}>
          <h2 className={styles.qTitle}>{t('goal.title')}</h2>
          <p className={styles.text}>
            {t('goal.text', {
              exercise: exerciseTitle ?? '',
              start: goal.start_bpm, target: goal.target_bpm, step: goal.step_bpm, runs: goal.runs_required,
            })}
          </p>
        </section>
      )}

      <section className={styles.question}>
        <h2 className={styles.qTitle}>{t('week.title')}</h2>
        <div className={styles.chips} role="radiogroup" aria-label={t('week.title')}>
          {WEEK_DAYS.map(d => (
            <button key={d} type="button" role="radio" aria-checked={days === d}
              className={cx(styles.chip, styles.dayChip, days === d && styles.chipOn)} onClick={() => chooseDays(d)}>
              {d}
            </button>
          ))}
        </div>
        <p className={styles.note}>{t('week.hint')}</p>
      </section>

      <footer className={styles.foot}>
        <button className={styles.primaryButton} onClick={goHome}>{t('cta')}</button>
      </footer>
    </WelcomeFrame>
  );
}
