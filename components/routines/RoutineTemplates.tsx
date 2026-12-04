"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { localized } from '@/lib/collections';
import { ROUTINE_TEMPLATES, createRoutineFromItems, type RoutineTemplate } from '@/lib/routineTemplates';
import type { Exercise } from '@/lib/types';
import styles from './RoutineTemplates.module.css';

interface Props {
    /** The user can add another routine (free limit). */
    canCreate: boolean;
    /** Called instead of creating when the free limit is reached. */
    onLimit: () => void;
}

/** Routines page: ready-made sessions; using one copies it into a routine of the user's own. */
export function RoutineTemplates({ canCreate, onLimit }: Props) {
    const t = useTranslations('RoutineTemplates');
    const locale = useLocale();
    const router = useRouter();
    const { formatExercise } = useTranslatedExercise();
    // Exercise titles by slug, to show what each template plays (shown without them until they load).
    const [titles, setTitles] = useState<Map<string, string>>(new Map());
    const [creating, setCreating] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const slugs = [...new Set(ROUTINE_TEMPLATES.flatMap(tpl => tpl.items.map(i => i.exercise)))];
        let alive = true;
        supabase.from('exercises').select('id, slug, title, translations').is('user_id', null).in('slug', slugs)
            .then(({ data }) => {
                if (!alive || !data) return;
                setTitles(new Map((data as Exercise[]).map(ex => [ex.slug as string, formatExercise(ex).title])));
            });
        return () => { alive = false; };
        // formatExercise only depends on the locale, read once on mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const use = async (tpl: RoutineTemplate) => {
        if (!canCreate) { onLimit(); return; }
        setCreating(tpl.slug); setError(null);
        try {
            const id = await createRoutineFromItems(localized(tpl.title, locale), localized(tpl.description, locale), tpl.items);
            router.push(`/routines/${id}`);
        } catch (e) {
            console.error(e);
            setError(t('error'));
            setCreating(null);
        }
    };

    return (
        <section className={styles.section} aria-labelledby="routine-templates-title">
            <div className={styles.head}>
                <h2 id="routine-templates-title" className={styles.heading}>{t('title')}</h2>
                <p className={styles.intro}>{t('intro')}</p>
            </div>
            {error && <div className="alert-error">{error}</div>}
            <div className={styles.grid}>
                {ROUTINE_TEMPLATES.map(tpl => (
                    <article key={tpl.slug} className={styles.card}>
                        <span className={styles.kicker}>
                            {t('minutes', { count: tpl.minutes })} · {t('exercises', { count: tpl.items.length })}
                        </span>
                        <h3 className={styles.cardTitle}>{localized(tpl.title, locale)}</h3>
                        <p className={styles.cardText}>{localized(tpl.description, locale)}</p>
                        {titles.size > 0 && (
                            <ol className={styles.items}>
                                {tpl.items.filter(i => titles.has(i.exercise)).map(i => (
                                    <li key={i.exercise} className={styles.itemRow}>
                                        <span className={styles.itemMinutes}>{t('minutesShort', { count: i.minutes })}</span>
                                        <span className={styles.itemTitle}>{titles.get(i.exercise)}</span>
                                    </li>
                                ))}
                            </ol>
                        )}
                        <button type="button" className={styles.useBtn} onClick={() => use(tpl)} disabled={creating !== null}>
                            {creating === tpl.slug ? t('creating') : t('use')}
                        </button>
                    </article>
                ))}
            </div>
        </section>
    );
}
