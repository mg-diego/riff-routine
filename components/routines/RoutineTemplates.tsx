"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { localized } from '@/lib/collections';
import { EXERCISE_LIST_COLUMNS } from '@/lib/library';
import { ROUTINE_TEMPLATES, createRoutineFromItems, savedTemplate, templateName, type RoutineTemplate } from '@/lib/routineTemplates';
import type { RoutineSummary } from '@/lib/routineList';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { ExerciseArt } from '@/components/library/ExerciseArt';
import { PlayIcon } from '@/components/ui/PlayIcon';
import type { Exercise } from '@/lib/types';
import ui from '@/components/ui/ui.module.css';
import styles from './RoutineTemplates.module.css';

const SHOWN_TITLES = 3;

interface Props {
    routines: RoutineSummary[];
    /** Over the free plan's limit: saved, but it can't be played nor edited. */
    isLocked: (routine: RoutineSummary) => boolean;
    /** The user can add another routine (free limit). */
    canCreate: boolean;
    /** Called instead of creating when the free limit is reached. */
    onLimit: () => void;
}

/** Routines page: ready-made sessions, to play as they are or to save as a routine of the user's own. */
export function RoutineTemplates({ routines, isLocked, canCreate, onLimit }: Props) {
    const t = useTranslations('RoutineTemplates');
    const locale = useLocale();
    const router = useRouter();
    const { formatExercise } = useTranslatedExercise();
    // What each template plays (its row shows without it until it loads).
    const [exercises, setExercises] = useState<Map<string, Exercise>>(new Map());
    const [saving, setSaving] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const slugs = [...new Set(ROUTINE_TEMPLATES.flatMap(tpl => tpl.items.map(i => i.exercise)))];
        let alive = true;
        supabase.from('exercises').select(EXERCISE_LIST_COLUMNS).is('user_id', null).in('slug', slugs)
            .then(({ data }) => {
                if (!alive || !data) return;
                setExercises(new Map((data as unknown as Exercise[]).map(ex => [ex.slug as string, formatExercise(ex)])));
            });
        return () => { alive = false; };
        // formatExercise only depends on the locale, read once on mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const save = async (tpl: RoutineTemplate) => {
        if (!canCreate) { onLimit(); return; }
        setSaving(tpl.slug); setError(null);
        try {
            const id = await createRoutineFromItems(localized(tpl.title, locale), localized(tpl.description, locale), tpl.items);
            router.push(`/routines/${id}`);
        } catch (e) {
            console.error(e);
            setError(t('error'));
            setSaving(null);
        }
    };

    return (
        <section className={styles.section} aria-labelledby="routine-templates-title">
            <h2 id="routine-templates-title" className={styles.heading}>{t('title')}</h2>
            <p className={styles.intro}>{t('intro')}</p>
            {error && <div className="alert-error" role="alert">{error}</div>}
            <ul className={styles.list}>
                {ROUTINE_TEMPLATES.map(tpl => {
                    const plays = tpl.items.flatMap(i => exercises.get(i.exercise) ?? []);
                    const saved = savedTemplate(tpl, routines);
                    const own = saved && !isLocked(saved) ? saved : null;
                    const name = templateName(tpl, locale);
                    return (
                        <li key={tpl.slug} className={styles.row}>
                            {plays[0] ? <ExerciseArt exercise={plays[0]} className={styles.art} /> : <span className={styles.art} />}
                            <div className={styles.text}>
                                <h3 className={styles.name}>{name}</h3>
                                {plays.length > 0 && (
                                    <p className={styles.plays}>
                                        {plays.slice(0, SHOWN_TITLES).map(ex => ex.title).join(', ')}
                                        {plays.length > SHOWN_TITLES && ` ${t('more', { count: plays.length - SHOWN_TITLES })}`}
                                    </p>
                                )}
                            </div>
                            <span className={styles.minutes}>{t('minutes', { count: tpl.minutes })}</span>
                            <div className={styles.actions}>
                                {own ? (
                                    <Link href={`/routines/${own.id}`} className={ui.pillQuiet}>
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                                        {t('saved')}
                                    </Link>
                                ) : saved ? null : (
                                    <button type="button" className={ui.pillQuiet} onClick={() => save(tpl)} disabled={saving !== null}
                                        aria-label={t('saveNamed', { name })}>
                                        {saving === tpl.slug ? t('saving') : t('save')}
                                    </button>
                                )}
                                {/* Already theirs: their own version, with their changes */}
                                <Link href={own ? `/practice?routine=${own.id}` : `/practice?template=${tpl.slug}`} className={ui.pillSecondary}
                                    onClick={() => emitAppEvent(APP_EVENTS.PLAY_ROUTINE)} aria-label={t('startNamed', { name })}>
                                    <PlayIcon />{t('start')}
                                </Link>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
