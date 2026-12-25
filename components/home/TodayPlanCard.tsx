"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { loadPlanCandidates, planMinutes, savePlanRoutine, type PlanCandidate, type PlanItem } from '@/lib/autoPlan';
import { buildTodayPlan } from '@/lib/firstWeek';
import { CLOSE_PCT, isPlanCurrent, leadItem, readTodayPlan, writeTodayPlan, type StoredPlan } from '@/lib/todayPlan';
import { wholeMinutes } from '@/lib/utils';
import type { PracticeLevel } from '@/lib/playerLevel';
import type { PracticeFocus } from '@/lib/firstSession';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { usePlanReasonText } from '@/hooks/usePlanReasonText';
import { ExerciseArt } from '@/components/library/ExerciseArt';
import { cx } from '@/lib/cx';
import styles from './TodayPlanCard.module.css';

const SHOWN_ITEMS = 5;

interface Props {
  userId: string;
  minutes: number;
  focus: PracticeFocus[] | null;
  level: PracticeLevel | null;
  /** Seconds already practised today (the card then offers another round). */
  todaySeconds: number;
  /** The catalog slugs in today's plan and its lead exercise (the home doesn't show either twice). */
  onPlan?: (plan: { slugs: string[]; leadId: string | null }) => void;
  className?: string;
}

/**
 * The home's lead: today's session, already prepared by the automatic plan from what they chose
 * at the welcome and what they played (tempo goals come first). The exercise nearest its goal goes
 * in large, with its picture; the whole session is below. One click starts it as the "Today's
 * plan" routine.
 */
export function TodayPlanCard({ userId, minutes, focus, level, todaySeconds, onPlan, className }: Props) {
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

  // The same plan on every visit until it's finished or "Another plan" is pressed (lib/todayPlan)
  const [asked, setAsked] = useState<StoredPlan | null>(null);
  const stored: StoredPlan | null = useMemo(() => {
    if (!candidates) return null;
    const request = { userId, minutes, focus, level };
    const kept = asked ?? readTodayPlan();
    if (isPlanCurrent(kept, request, candidates)) return kept;
    return { ...request, createdAt: new Date().toISOString(), plan: buildTodayPlan(candidates, minutes, focus, level) };
  }, [candidates, userId, minutes, focus, level, asked]);
  useEffect(() => { if (stored?.plan.length) writeTodayPlan(stored); }, [stored]);
  const plan: PlanItem[] = useMemo(() => stored?.plan ?? [], [stored]);
  const another = () => {
    if (!candidates) return;
    setAsked({ userId, minutes, focus, level, createdAt: new Date().toISOString(), plan: buildTodayPlan(candidates, minutes, focus, level) });
  };
  const byId = useMemo(() => new Map((candidates ?? []).map(c => [c.exercise.id, c])), [candidates]);
  const total = planMinutes(plan);

  const lead = useMemo(() => leadItem(plan, candidates ?? []), [plan, candidates]);
  const leadCandidate = lead ? byId.get(lead.exerciseId) : undefined;
  const leadExercise = leadCandidate ? formatExercise(leadCandidate.exercise) : null;
  const leadReason = plan.find(p => p.exerciseId === lead?.exerciseId)?.reasons.find(r => r.kind !== 'tempoGoal');

  useEffect(() => {
    if (!candidates || !onPlan) return;
    onPlan({ slugs: plan.map(p => byId.get(p.exerciseId)?.exercise.slug).filter((s): s is string => !!s), leadId: lead?.exerciseId ?? null });
  }, [candidates, plan, byId, lead, onPlan]);
  const todayMinutes = wholeMinutes(todaySeconds);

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

  const tempo = lead?.tempo;
  const close = !!tempo && tempo.pct >= CLOSE_PCT;

  return (
    <section className={cx(styles.card, className)} aria-busy={candidates === null}>
      <div className={styles.lead}>
        <div className={styles.leadText}>
          <p className={styles.label}>
            {todayMinutes > 0 ? t('labelAgain', { minutes: todayMinutes }) : t('label', { minutes: total || minutes })}
          </p>

          {candidates === null ? (
            <div className={styles.skeleton} aria-hidden="true" />
          ) : !leadExercise ? (
            <p className={styles.empty}>{failed ? t('error') : t('empty')}</p>
          ) : (
            <>
              <h2 className={styles.title}>{close ? t('close', { goal: tempo.goal }) : leadExercise.title}</h2>
              {tempo ? (
                <>
                  <p className={styles.sub}>
                    {close ? t('leftIn', { count: tempo.goal - tempo.bpm, title: leadExercise.title }) : t('left', { count: tempo.goal - tempo.bpm })}
                  </p>
                  <p className={styles.figure}>{tempo.bpm}<span className={styles.figureOf}> / {tempo.goal} BPM</span></p>
                  <div className={styles.track} aria-hidden="true"><div className={styles.fill} style={{ width: `${tempo.pct}%` }} /></div>
                </>
              ) : leadReason && <p className={styles.sub}>{reasonText(leadReason)}</p>}
            </>
          )}

          <div className={styles.actions}>
            <button className={styles.primary} onClick={start} disabled={starting || !plan.length}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3" /></svg>
              {todayMinutes > 0 ? t('startAgain') : t('start')}
            </button>
            {plan.length > 0 && (
              <button type="button" className={styles.text} onClick={another} disabled={starting}>{t('another')}</button>
            )}
            <Link href="/routines/plan" className={styles.text}>{t('adjust')}</Link>
          </div>
          {failed && plan.length > 0 && <p className={styles.sub} role="alert">{t('error')}</p>}
        </div>

        <div className={styles.art}>
          {leadExercise && <ExerciseArt key={leadExercise.id} exercise={leadExercise} size="hero" />}
        </div>
      </div>

      {/* A single exercise is already the lead */}
      {plan.length > 1 && (
        <ol className={styles.list} aria-label={t('session')}>
          {plan.slice(0, SHOWN_ITEMS).map((item, i) => {
            const c = byId.get(item.exerciseId);
            if (!c) return null;
            const reason = item.reasons[0];
            const exercise = formatExercise(c.exercise);
            return (
              <li key={item.exerciseId} className={cx(styles.item, item.exerciseId === lead?.exerciseId && styles.itemLead)}>
                <p className={styles.itemHead}>
                  <span>{i + 1}</span>
                  <span>{item.minutes} min</span>
                </p>
                <p className={styles.itemTitle}>{exercise.title}</p>
                {reason && <p className={styles.itemReason}>{reasonText(reason)}</p>}
                <ExerciseArt exercise={exercise} className={styles.itemArt} />
              </li>
            );
          })}
        </ol>
      )}
      {plan.length > SHOWN_ITEMS && <p className={styles.more}>{t('more', { count: plan.length - SHOWN_ITEMS })}</p>}
    </section>
  );
}
