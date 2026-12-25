"use client";

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CLOSE_PCT, type PlanRequest } from '@/lib/todayPlan';
import { useTodayPlan } from '@/hooks/useTodayPlan';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { ExerciseArt } from '@/components/library/ExerciseArt';
import { PlayIcon } from '@/components/ui/PlayIcon';
import ui from '@/components/ui/ui.module.css';
import styles from './PlanCard.module.css';

const SHOWN_ITEMS = 5;

/** Top of the routines page: the day's plan, the same one the home leads with, as a strip in playing order. */
export function PlanCard({ request }: { request: PlanRequest | null }) {
    const t = useTranslations('PlanCard');
    const tp = useTranslations('TodayPlan');
    const { formatExercise } = useTranslatedExercise();
    const { candidates, plan, byId, total, lead, starting, failed, start, another } = useTodayPlan(request);

    const leadCandidate = lead ? byId.get(lead.exerciseId) : undefined;
    const leadTitle = leadCandidate ? formatExercise(leadCandidate.exercise).title : null;
    const near = !!lead?.tempo && lead.tempo.pct >= CLOSE_PCT;

    return (
        <section className={styles.card} aria-busy={candidates === null}>
            <div className={styles.head}>
                <div className={styles.text}>
                    <p className={styles.label}>{plan.length ? t('label', { minutes: total }) : t('labelLoading')}</p>
                    {candidates === null ? <div className={styles.skeleton} aria-hidden="true" />
                        : leadTitle ? <h2 className={styles.title}>{near ? t('near', { title: leadTitle }) : leadTitle}</h2>
                        : <p className={styles.empty}>{failed ? tp('error') : tp('empty')}</p>}
                </div>
                <div className={styles.actions}>
                    <Link href="/routines/plan" className={ui.pillQuiet}>{tp('adjust')}</Link>
                    {plan.length > 0 && <button type="button" className={ui.pillQuiet} onClick={another} disabled={starting}>{tp('another')}</button>}
                    <button type="button" className={ui.pillPrimary} onClick={start} disabled={starting || !plan.length}>
                        <PlayIcon />{t('start')}
                    </button>
                </div>
            </div>
            {failed && plan.length > 0 && <p className={styles.empty} role="alert">{tp('error')}</p>}

            {plan.length > 0 && (
                <ol className={styles.strip} aria-label={tp('session')}>
                    {plan.slice(0, SHOWN_ITEMS).map(item => {
                        const c = byId.get(item.exerciseId);
                        if (!c) return null;
                        const exercise = formatExercise(c.exercise);
                        return (
                            <li key={item.exerciseId} className={styles.item}>
                                <ExerciseArt exercise={exercise} className={styles.art} />
                                <span className={styles.itemText}>
                                    <span>{exercise.title}</span>
                                    <span className={styles.minutes}>{t('minutes', { count: item.minutes })}</span>
                                </span>
                            </li>
                        );
                    })}
                </ol>
            )}
            {plan.length > SHOWN_ITEMS && <p className={styles.more}>{tp('more', { count: plan.length - SHOWN_ITEMS })}</p>}
        </section>
    );
}
