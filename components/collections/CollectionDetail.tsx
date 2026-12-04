"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BecomeProModal } from '@/components/ui/BecomeProModal';
import { COLLECTION_ITEM_MINUTES, canCreateOwnRoutine, createRoutineFromItems } from '@/lib/routineTemplates';
import { useLocale, useTranslations } from 'next-intl';
import { AreaGlyph } from '@/components/library/AreaGlyph';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { practiceHref } from '@/lib/library';
import { cx } from '@/lib/cx';
import {
    buildCollectionView, fetchCollectionItems, findCollection, localized, reachedGoal, type CollectionItem,
} from '@/lib/collections';
import styles from './Collections.module.css';

/** Where the best tempo sits between the exercise's starting tempo and its goal, 0–100. */
function tempoProgress(item: CollectionItem): number | null {
    const { bpm_suggested: start, bpm_goal: goal } = item.exercise;
    if (item.bestBpm === null || !goal) return null;
    const from = start && start < goal ? start : 0;
    return Math.max(0, Math.min(100, Math.round(((item.bestBpm - from) / (goal - from)) * 100)));
}

/** One collection: its exercises in order, the user's best tempo on each and where to carry on. */
export function CollectionDetail({ slug }: { slug: string }) {
    const t = useTranslations('Collections');
    const locale = useLocale();
    const { areaLabel } = useTaxonomy();
    const { formatExercise } = useTranslatedExercise();
    const collection = findCollection(slug);
    const p = useTranslations('BecomeProModal');
    const router = useRouter();
    const [items, setItems] = useState<Map<string, CollectionItem> | null>(null);
    const [error, setError] = useState(false);
    const [creatingRoutine, setCreatingRoutine] = useState(false);
    const [routineError, setRoutineError] = useState(false);
    const [showProModal, setShowProModal] = useState(false);

    useEffect(() => {
        if (!collection) return;
        let alive = true;
        fetchCollectionItems()
            .then(map => { if (alive) setItems(map); })
            .catch(e => { console.error(e); if (alive) { setError(true); setItems(new Map()); } });
        return () => { alive = false; };
    }, [collection]);

    const back = (
        <Link href="/library?tab=collections" className={styles.back}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
            {t('back')}
        </Link>
    );

    if (!collection) return <div className={styles.root}>{back}<div className="empty-state"><p className={styles.emptyText}>{t('notFound')}</p></div></div>;

    const view = items ? buildCollectionView(collection, items) : null;
    const titleOf = (item: CollectionItem) => formatExercise(item.exercise).title;

    // The whole collection as a routine of the user's own, a few minutes per exercise.
    const createRoutine = async () => {
        if (!view) return;
        setCreatingRoutine(true); setRoutineError(false);
        try {
            if (!(await canCreateOwnRoutine())) { setShowProModal(true); setCreatingRoutine(false); return; }
            const id = await createRoutineFromItems(
                localized(collection.title, locale), localized(collection.description, locale),
                view.items.map(i => ({ exercise: i.exercise.slug as string, minutes: COLLECTION_ITEM_MINUTES })),
            );
            router.push(`/routines/${id}`);
        } catch (e) {
            console.error(e);
            setRoutineError(true);
            setCreatingRoutine(false);
        }
    };

    return (
        <div className={styles.root}>
            {back}

            <header className={styles.header}>
                <AreaGlyph area={collection.area} label={areaLabel(collection.area)} size="lg" />
                <div className={styles.headerText}>
                    <span className={styles.kicker}>
                        {areaLabel(collection.area)}
                        {view && <> · {t('count', { count: view.items.length })}</>}
                        {view?.levels && <> · {view.levels.min === view.levels.max
                            ? t('level', { level: view.levels.min })
                            : t('levelRange', { min: view.levels.min, max: view.levels.max })}</>}
                    </span>
                    <h1 className="page-title">{localized(collection.title, locale)}</h1>
                    <p className={styles.description}>{localized(collection.description, locale)}</p>
                </div>
            </header>

            {error && <div className="alert-error">{t('errors.load')}</div>}

            {!view ? (
                <div className="loader-container"><span className="loader" /></div>
            ) : view.items.length === 0 ? (
                <div className="empty-state"><p className={styles.emptyText}>{t('empty')}</p></div>
            ) : (<>
                {/* Where to carry on: one primary action on the page. */}
                <div className={styles.next}>
                    {view.next ? (<>
                        <div className={styles.nextInfo}>
                            <span className={styles.kicker}>{t('nextUp')}</span>
                            <span className={styles.nextTitle}>{titleOf(view.next)}</span>
                            {view.next.exercise.bpm_suggested && view.next.exercise.bpm_goal && (
                                <span className={styles.meta}>{t('tempo', { start: view.next.exercise.bpm_suggested, goal: view.next.exercise.bpm_goal })}</span>
                            )}
                        </div>
                        <div className={styles.nextActions}>
                            <button type="button" className={styles.secondaryBtn} onClick={createRoutine} disabled={creatingRoutine}
                                title={t('createRoutineHint', { minutes: COLLECTION_ITEM_MINUTES })}>
                                {creatingRoutine ? t('creatingRoutine') : t('createRoutine')}
                            </button>
                            <Link href={practiceHref(view.next.exercise)} className={styles.primaryBtn}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg>
                                {view.practiced === 0 ? t('start') : t('continue')}
                            </Link>
                        </div>
                    </>) : (<>
                        <p className={styles.allDone}>{t('allDone')}</p>
                        <button type="button" className={styles.secondaryBtn} onClick={createRoutine} disabled={creatingRoutine}
                            title={t('createRoutineHint', { minutes: COLLECTION_ITEM_MINUTES })}>
                            {creatingRoutine ? t('creatingRoutine') : t('createRoutine')}
                        </button>
                    </>)}
                    {routineError && <span className={styles.inlineError}>{t('errors.createRoutine')}</span>}
                    {view.practiced > 0 && (
                        <span className={styles.progress}>
                            <span className={styles.progressTrack} aria-hidden="true">
                                <span className={styles.progressFill} style={{ width: `${Math.round((view.practiced / view.items.length) * 100)}%` }} />
                            </span>
                            <span className={styles.meta}>{t('practiced', { count: view.practiced, total: view.items.length })}</span>
                        </span>
                    )}
                </div>

                <ol className={styles.list}>
                    {view.items.map((item, i) => {
                        const ex = formatExercise(item.exercise);
                        const progress = tempoProgress(item);
                        const done = reachedGoal(item);
                        return (
                            <li key={ex.id} className={cx(styles.item, view.next?.exercise.id === ex.id && styles.itemNext)}>
                                <span className={styles.index}>{String(i + 1).padStart(2, '0')}</span>
                                <div className={styles.main}>
                                    <div className={styles.title}>{ex.title}</div>
                                    {ex.notes && <p className={styles.notes}>{ex.notes}</p>}
                                </div>
                                <div className={styles.status}>
                                    <span className={styles.meta}>
                                        {t('level', { level: ex.difficulty })}
                                        {ex.bpm_suggested && ex.bpm_goal && <> · {t('tempo', { start: ex.bpm_suggested, goal: ex.bpm_goal })}</>}
                                    </span>
                                    {item.sessions === 0 ? (
                                        <span className={styles.faint}>{t('notPracticed')}</span>
                                    ) : item.bestBpm === null ? (
                                        <span className={styles.statusText}>{t('practicedNoBpm')}</span>
                                    ) : (
                                        <span className={styles.progress}>
                                            {progress !== null && (
                                                <span className={styles.progressTrack} aria-hidden="true">
                                                    <span className={styles.progressFill} style={{ width: `${progress}%` }} />
                                                </span>
                                            )}
                                            <span className={styles.statusText} title={done ? t('goalReached') : undefined}>
                                                {t('best', { bpm: item.bestBpm })}
                                            </span>
                                        </span>
                                    )}
                                </div>
                                <div className={styles.actions}>
                                    {item.sessions > 0 && (
                                        <Link href={`/library/${ex.id}/history`} className={styles.textLink}>{t('history')}</Link>
                                    )}
                                    <Link href={practiceHref(ex)} className={styles.playBtn}>
                                        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg>
                                        {t('practice')}
                                    </Link>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            </>)}

            {showProModal && <BecomeProModal onClose={() => setShowProModal(false)} description={p('routineLimit')} />}
        </div>
    );
}
