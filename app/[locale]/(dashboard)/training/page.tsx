"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';
import { AREAS, getClassification } from '@/lib/taxonomy';
import { EXERCISE_LIST_COLUMNS, practiceHref } from '@/lib/library';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { HistoryButton } from '@/components/ui/HistoryButton';
import { AreaGlyph } from '@/components/library/AreaGlyph';
import styles from './page.module.css';

interface Progress { sessions: number; minutes: number }

/**
 * Training: the interactive activities (tools) — scales, chords, ear training, rhythm…
 * Each one is a catalog exercise of kind 'tool' that opens its own player mode.
 * Catalog scores live in every user's library instead.
 */
export default function TrainingPage() {
    const router = useRouter();
    const t = useTranslations('TrainingPage');
    const { areaLabel, describe } = useTaxonomy();
    const { formatExerciseList } = useTranslatedExercise();

    const [tools, setTools] = useState<Exercise[]>([]);
    const [progress, setProgress] = useState<Record<string, Progress>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            const { data, error: dbError } = await supabase.from('exercises')
                .select(EXERCISE_LIST_COLUMNS).is('user_id', null).eq('kind', 'tool');
            if (!alive) return;
            if (dbError) { setError(dbError.message); setLoading(false); return; }

            const rows = formatExerciseList((data ?? []) as unknown as Exercise[])
                .sort((a, b) => a.title.localeCompare(b.title));
            setTools(rows);

            const { data: { user } } = await supabase.auth.getUser();
            if (user && rows.length) {
                const { data: logs } = await supabase.from('practice_logs')
                    .select('exercise_id, duration_seconds')
                    .eq('user_id', user.id).in('exercise_id', rows.map(r => r.id));
                const byId: Record<string, Progress> = {};
                (logs ?? []).forEach((l: { exercise_id: string; duration_seconds: number | null }) => {
                    const p = byId[l.exercise_id] ??= { sessions: 0, minutes: 0 };
                    p.sessions += 1;
                    p.minutes += Math.round((l.duration_seconds ?? 0) / 60);
                });
                if (alive) setProgress(byId);
            }
            if (alive) setLoading(false);
        })();
        return () => { alive = false; };
        // formatExerciseList is recreated every render; the list only needs loading once.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const groups = AREAS
        .map(a => [a, tools.filter(ex => getClassification(ex).area === a)] as const)
        .filter(([, list]) => list.length > 0);

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <h1 className="page-title">{t('title')}</h1>
                <p className="page-subtitle">{t('subtitle')}</p>
            </header>

            {error && <div className="alert-error">⚠ {error}</div>}

            {loading ? (
                <div className="loader-container"><span className="loader" /></div>
            ) : tools.length === 0 ? (
                <div className="empty-state"><p className={styles.emptyText}>{t('emptyState')}</p></div>
            ) : (
                <div data-onboarding="explore-01" className={styles.groups}>
                    {groups.map(([area, list]) => (
                        <section key={area}>
                            <h2 className={styles.groupTitle}>{areaLabel(area)}</h2>
                            <div className={styles.grid}>
                                {list.map(ex => {
                                    const d = describe(ex);
                                    const p = progress[ex.id];
                                    return (
                                        <article key={ex.id} className={styles.card}>
                                            <div className={styles.cardHead}>
                                                <AreaGlyph area={d.area} label={d.areaLabel} size="lg" />
                                                <h3 className={styles.cardTitle}>{ex.title}</h3>
                                            </div>
                                            {ex.notes && <p className={styles.notes}>{ex.notes}</p>}
                                            <div className={styles.footer}>
                                                {p ? (
                                                    <span className={styles.progress}>
                                                        <strong className="num">{t('stats.minutes', { count: p.minutes })}</strong>
                                                        <span>{t('stats.sessions', { count: p.sessions })}</span>
                                                    </span>
                                                ) : (
                                                    <span className={styles.fresh}>{t('stats.notYet')}</span>
                                                )}
                                                <div className={styles.actions}>
                                                    {p && <HistoryButton onClick={() => router.push(`/library/${ex.id}/history`)} />}
                                                    <a href={practiceHref(ex)} className={styles.start}>{t('start')}</a>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}
