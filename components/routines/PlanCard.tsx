"use client";

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { Routine } from '@/lib/types';
import styles from './PlanCard.module.css';

/**
 * Top of the routines page: the automatic plan. With a plan saved, start it or make
 * another; without one, an invitation to generate it.
 */
export function PlanCard({ routine }: { routine: Routine | null }) {
    const t = useTranslations('PlanCard');
    const router = useRouter();

    return (
        <section className={styles.card}>
            <div className={styles.body}>
                <span className={styles.kicker}>{t('kicker')}</span>
                <h2 className={styles.title}>{routine ? t('titleSaved') : t('title')}</h2>
                <p className={styles.text}>{routine ? routine.description || t('textSaved') : t('text')}</p>
            </div>
            <div className={styles.actions}>
                {routine ? (<>
                    <button type="button" className={styles.secondary} onClick={() => router.push('/routines/plan')}>{t('another')}</button>
                    <button type="button" className={styles.primary} onClick={() => router.push(`/practice?routine=${routine.id}`)}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                        {t('start')}
                    </button>
                </>) : (
                    <button type="button" className={styles.secondary} onClick={() => router.push('/routines/plan')}>{t('generate')}</button>
                )}
            </div>
        </section>
    );
}
