"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { AREAS, getClassification, type Area } from '@/lib/taxonomy';
import { EXERCISE_LIST_COLUMNS, fetchSavedIds, isTool, practiceHref } from '@/lib/library';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { useExerciseActions } from '@/hooks/useExerciseActions';
import { HistoryButton } from '@/components/ui/HistoryButton';
import { ExerciseThumb } from '@/components/library/ExerciseThumb';
import { AreaGlyph } from '@/components/library/AreaGlyph';
import ui from '@/components/ui/ui.module.css';
import { cx } from '@/lib/cx';
import styles from './page.module.css';

interface Progress { sessions: number; bestBpm: number | null }

export default function ExplorePage() {
    const router = useRouter();
    const t = useTranslations('ExplorePage');
    const tr = useTranslations('ExerciseRow');
    const { areaLabel, describe, searchText } = useTaxonomy();
    const { formatExerciseList } = useTranslatedExercise();
    const { saveCatalogExercise, unsaveCatalogExercise, error: actionError, setError: setActionError } = useExerciseActions();

    const [catalog, setCatalog] = useState<Exercise[]>([]);
    const [saved, setSaved] = useState<Set<string>>(new Set());
    const [progress, setProgress] = useState<Record<string, Progress>>({});
    const [pending, setPending] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [search, setSearch] = useState('');
    const [area, setArea] = useState<Area | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            const { data, error: dbError } = await supabase
                .from('exercises').select(EXERCISE_LIST_COLUMNS).is('user_id', null);
            if (!alive) return;
            if (dbError) { setError(dbError.message); setLoading(false); return; }

            const rows = formatExerciseList((data ?? []) as unknown as Exercise[]);
            setCatalog(rows);

            const { data: { user } } = await supabase.auth.getUser();
            if (user && rows.length) {
                const [savedIds, { data: logs }] = await Promise.all([
                    fetchSavedIds(),
                    supabase.from('practice_logs').select('exercise_id, bpm_used')
                        .eq('user_id', user.id).in('exercise_id', rows.map(r => r.id)),
                ]);
                const byId: Record<string, Progress> = {};
                logs?.forEach(l => {
                    const p = byId[l.exercise_id] ??= { sessions: 0, bestBpm: null };
                    p.sessions += 1;
                    if (l.bpm_used && (!p.bestBpm || l.bpm_used > p.bestBpm)) p.bestBpm = l.bpm_used;
                });
                if (!alive) return;
                setSaved(savedIds);
                setProgress(byId);
            }
            setLoading(false);
        })();
        return () => { alive = false; };
        // formatExerciseList is recreated every render; the catalog only needs loading once.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const byTitle = (a: Exercise, b: Exercise) => a.title.localeCompare(b.title);
    const tools = useMemo(() => catalog.filter(isTool).sort(byTitle), [catalog]);
    const scores = useMemo(() => catalog.filter(ex => !isTool(ex)).sort(byTitle), [catalog]);

    const q = search.trim().toLowerCase();
    const matching = scores.filter(ex => !q || ex.title.toLowerCase().includes(q) || searchText(ex).includes(q));
    const areaCounts = AREAS
        .map(a => [a, matching.filter(ex => getClassification(ex).area === a).length] as const)
        .filter(([, n]) => n > 0);
    const visible = area ? matching.filter(ex => getClassification(ex).area === area) : matching;
    // Grouped by area unless one is picked (then the heading would repeat the filter).
    const groups = area
        ? [[area, visible] as const]
        : AREAS.map(a => [a, visible.filter(ex => getClassification(ex).area === a)] as const).filter(([, list]) => list.length > 0);

    const toggleSaved = async (ex: Exercise) => {
        const isSaved = saved.has(ex.id);
        setPending(ex.id);
        const ok = isSaved ? await unsaveCatalogExercise(ex.id) : await saveCatalogExercise(ex.id);
        if (ok) setSaved(prev => {
            const next = new Set(prev);
            if (isSaved) next.delete(ex.id); else next.add(ex.id);
            return next;
        });
        setPending(null);
    };

    const goHistory = (ex: Exercise) => router.push(`/library/${ex.id}/history`);

    const renderProgress = (ex: Exercise) => {
        const p = progress[ex.id];
        if (!p) return null;
        return (
            <span className={styles.progress}>
                {p.bestBpm != null && <strong className="num">{t('stats.best', { bpm: p.bestBpm })}</strong>}
                <span>{t('stats.sessions', { count: p.sessions })}</span>
            </span>
        );
    };

    const renderTool = (ex: Exercise) => {
        const d = describe(ex);
        return (
            <article key={ex.id} className={styles.tool}>
                <div className={styles.toolHead}>
                    <AreaGlyph area={d.area} label={d.areaLabel} />
                    <div className={styles.toolIdentity}>
                        <h3 className={styles.cardTitle}>{ex.title}</h3>
                        <span className={styles.meta}>{d.areaLabel}</span>
                    </div>
                </div>
                {ex.notes && <p className={styles.notes}>{ex.notes}</p>}
                <div className={styles.footer}>
                    {renderProgress(ex) ?? <span />}
                    <div className={styles.actions}>
                        {progress[ex.id] && <HistoryButton onClick={() => goHistory(ex)} />}
                        <a href={practiceHref(ex)} className={styles.practice}>{t('actions.practice')}</a>
                    </div>
                </div>
            </article>
        );
    };

    const renderScore = (ex: Exercise) => {
        const d = describe(ex);
        const tags = [...(d.format !== 'exercise' ? [d.formatLabel] : []), ...d.techniqueLabels];
        const diff = ex.difficulty || 1;
        const isSaved = saved.has(ex.id);
        return (
            <article key={ex.id} className={styles.card}>
                <div className={styles.cardHead}>
                    <ExerciseThumb area={d.area} coverUrl={ex.cover_url} label={d.areaLabel} size="lg" />
                    <div className={styles.cardIdentity}>
                        <h3 className={styles.cardTitle}>{ex.title}</h3>
                        <div className={styles.meta}>
                            <span style={{ color: DIFFICULTY_COLORS[diff] }}>{tr('level', { level: diff })}</span>
                            {tags.slice(0, 3).map(tag => <span key={tag}>{tag}</span>)}
                            {ex.bpm_suggested && <span className="num">{t('stats.suggested', { bpm: ex.bpm_suggested })}</span>}
                        </div>
                    </div>
                </div>
                {ex.notes && <p className={styles.notes}>{ex.notes}</p>}
                <div className={styles.footer}>
                    {renderProgress(ex) ?? <span />}
                    <div className={styles.actions}>
                        {progress[ex.id] && <HistoryButton onClick={() => goHistory(ex)} />}
                        <button
                            onClick={() => toggleSaved(ex)} disabled={pending === ex.id}
                            aria-pressed={isSaved}
                            title={isSaved ? t('actions.unsaveHint') : t('actions.saveHint')}
                            className={cx(styles.save, isSaved && styles.saved)}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                            </svg>
                            {isSaved ? t('actions.saved') : t('actions.save')}
                        </button>
                        <a href={practiceHref(ex)} className={styles.practice}>{t('actions.practice')}</a>
                    </div>
                </div>
            </article>
        );
    };

    const displayError = error || actionError;

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <h1 className="page-title">{t('title')}</h1>
                <p className="page-subtitle">{t('subtitle')}</p>
            </header>

            {displayError && (
                <div className={cx('alert-error', styles.error)}>
                    <span>⚠ {displayError}</span>
                    <button onClick={() => { setError(null); setActionError(null); }} className={ui.dangerTextButton}>✕</button>
                </div>
            )}

            {loading ? (
                <div className="loader-container"><span className="loader" /></div>
            ) : catalog.length === 0 ? (
                <div className="empty-state"><p className={styles.emptyText}>{t('emptyState')}</p></div>
            ) : (
                <div data-onboarding="explore-01" className={styles.sections}>
                    {tools.length > 0 && (
                        <section>
                            <div className={styles.sectionHead}>
                                <h2 className={styles.sectionTitle}>{t('tools.heading')}</h2>
                                <p className={styles.sectionHint}>{t('tools.hint')}</p>
                            </div>
                            <div className={styles.grid}>{tools.map(renderTool)}</div>
                        </section>
                    )}

                    {scores.length > 0 && (
                        <section>
                            <div className={styles.sectionHead}>
                                <h2 className={styles.sectionTitle}>{t('catalog.heading')}</h2>
                                <p className={styles.sectionHint}>{t('catalog.hint')}</p>
                            </div>

                            <div className={styles.filters}>
                                <input
                                    type="search" value={search} onChange={e => setSearch(e.target.value)}
                                    placeholder={t('catalog.searchPlaceholder')} className={styles.search}
                                />
                                <div className={styles.chips} role="group" aria-label={t('catalog.areaFilter')}>
                                    <button aria-pressed={area === null} onClick={() => setArea(null)}
                                        className={cx(styles.chip, area === null && styles.chipActive)}>
                                        {t('catalog.all')} <span className="num">{matching.length}</span>
                                    </button>
                                    {areaCounts.map(([a, n]) => (
                                        <button key={a} aria-pressed={area === a} onClick={() => setArea(area === a ? null : a)}
                                            className={cx(styles.chip, area === a && styles.chipActive)}>
                                            {areaLabel(a)} <span className="num">{n}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {visible.length === 0 ? (
                                <div className="empty-state"><p className={styles.emptyText}>{t('catalog.noResults')}</p></div>
                            ) : (
                                <div className={styles.groups}>
                                    {groups.map(([a, list]) => (
                                        <div key={a}>
                                            {!area && <h3 className={styles.groupTitle}>{areaLabel(a)}</h3>}
                                            <div className={styles.grid}>{list.map(renderScore)}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            )}
        </div>
    );
}
