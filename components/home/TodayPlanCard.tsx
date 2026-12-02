"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { loadPlanCandidates, planMinutes, savePlanRoutine, type PlanCandidate, type PlanItem } from '@/lib/autoPlan';
import { buildTodayPlan } from '@/lib/firstWeek';
import type { PracticeFocus } from '@/lib/firstSession';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { usePlanReasonText } from '@/hooks/usePlanReasonText';
import { cx } from '@/lib/cx';
import styles from './TodayPlanCard.module.css';

const SHOWN_ITEMS = 5;

interface Props {
  minutes: number;
  focus: PracticeFocus[] | null;
  /** Seconds already practised today (the card then offers another round). */
  todaySeconds: number;
  /** The catalog slugs in today's plan (the home skips a new thing the plan already brings). */
  onPlanSlugs?: (slugs: string[]) => void;
  className?: string;
}

/**
 * The home's lead during the first week: today's session, already prepared by the automatic
 * plan from what they chose at the welcome and what they played (the first session's tempo
 * goal comes first). One click starts it as the "Today's plan" routine.
 */
export function TodayPlanCard({ minutes, focus, todaySeconds, onPlanSlugs, className }: Props) {
  const t = useTranslations('TodayPlan');
  const tp = useTranslations('AutoPlan');
  const locale = useLocale();
  const router = useRouter();
  const { formatExercise } = useTranslatedExercise();
  const reasonText = usePlanReasonText();
  const [candidates, setCandidates] = useState<PlanCandidate[] | null>(null);
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadPlanCandidates()
      .then(rows => { if (alive) setCandidates(rows); })
      .catch(() => { if (alive) { setCandidates([]); setFailed(true); } });
    return () => { alive = false; };
  }, []);

  // Built once per visit: the order and the reasons don't reshuffle while the page is open
  const plan: PlanItem[] = useMemo(
    () => (candidates ? buildTodayPlan(candidates, minutes, focus) : []),
    [candidates, minutes, focus],
  );
  const byId = useMemo(() => new Map((candidates ?? []).map(c => [c.exercise.id, c])), [candidates]);
  const total = planMinutes(plan);

  useEffect(() => {
    if (!candidates || !onPlanSlugs) return;
    onPlanSlugs(plan.map(p => byId.get(p.exerciseId)?.exercise.slug).filter((s): s is string => !!s));
  }, [candidates, plan, byId, onPlanSlugs]);
  const todayMinutes = Math.round(todaySeconds / 60);

  const start = async () => {
    if (!plan.length) return;
    setStarting(true);
    try {
      const date = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'short' });
      const id = await savePlanRoutine(plan, tp('routineTitle'), tp('routineDescription', { minutes: total, date }));
      router.push(`/practice?routine=${id}`);
    } catch {
      setFailed(true);
      setStarting(false);
    }
  };

  return (
    <section className={cx(styles.card, className)}>
      <p className={styles.label}>
        {todayMinutes > 0 ? t('labelAgain', { minutes: todayMinutes }) : t('label')}
      </p>
      <h2 className={styles.title}>{t('title', { minutes: total || minutes })}</h2>

      {candidates === null ? (
        <ul className={styles.list} aria-hidden="true">
          {[0, 1, 2].map(i => <li key={i} className={styles.skeleton} />)}
        </ul>
      ) : plan.length === 0 ? (
        <p className={styles.empty}>{failed ? t('error') : t('empty')}</p>
      ) : (
        <ol className={styles.list}>
          {plan.slice(0, SHOWN_ITEMS).map(item => {
            const c = byId.get(item.exerciseId);
            if (!c) return null;
            const reason = item.reasons[0];
            return (
              <li key={item.exerciseId} className={styles.item}>
                <span className={styles.itemMain}>
                  <span className={styles.itemTitle}>{formatExercise(c.exercise).title}</span>
                  {reason && <span className={styles.itemReason}>{reasonText(reason)}</span>}
                </span>
                <span className={styles.itemMinutes}>{item.minutes} <small>min</small></span>
              </li>
            );
          })}
          {plan.length > SHOWN_ITEMS && (
            <li className={styles.more}>{t('more', { count: plan.length - SHOWN_ITEMS })}</li>
          )}
        </ol>
      )}

      <div className={styles.actions}>
        <button className={styles.primary} onClick={start} disabled={starting || !plan.length}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3" /></svg>
          {todayMinutes > 0 ? t('startAgain') : t('start')}
        </button>
        <Link href="/routines/plan" className={styles.text}>{t('adjust')}</Link>
      </div>
    </section>
  );
}
