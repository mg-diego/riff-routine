"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';
import { AREAS, getClassification, type Area } from '@/lib/taxonomy';
import { EXERCISE_LIST_COLUMNS, practiceHref } from '@/lib/library';
import { isToolPreset } from '@/lib/practiceModes';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { usePracticeBreakdown } from '@/hooks/usePracticeBreakdown';
import { HistoryButton } from '@/components/ui/HistoryButton';
import { AreaGlyph } from '@/components/library/AreaGlyph';
import { cx } from '@/lib/cx';
import styles from './page.module.css';

interface Progress { sessions: number; minutes: number }

/** Window of the balance panel and of the suggestion, in days. */
const BALANCE_DAYS = '30';

/**
 * Training: the interactive activities (tools) — scales, chords, ear training, rhythm…
 * Each one is a catalog exercise of kind 'tool' that opens its own player mode.
 *
 * Layout: a suggestion picked from the area the user has practised least lately, next to the
 * practice balance that explains it, then every activity in rows grouped by area.
 */
export default function TrainingPage() {
    const router = useRouter();
    const t = useTranslations('TrainingPage');
    const { t: tx, areaLabel, describe } = useTaxonomy();
    const { formatExerciseList } = useTranslatedExercise();
    const { breakdown } = usePracticeBreakdown(BALANCE_DAYS);

    const [tools, setTools] = useState<Exercise[]>([]);
    const [progress, setProgress] = useState<Record<string, Progress>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [pickIndex, setPickIndex] = useState(0);

    useEffect(() => {
        let alive = true;
        (async () => {
            const { data, error: dbError } = await supabase.from('exercises')
                .select(EXERCISE_LIST_COLUMNS).is('user_id', null).eq('kind', 'tool');
            if (!alive) return;
            if (dbError) { setError(dbError.message); setLoading(false); return; }

            // The tools themselves; their presets live in the library's collections (Ear training, Improvisation).
            const rows = formatExerciseList((data ?? []) as unknown as Exercise[])
                .filter(ex => !isToolPreset(ex.slug))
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

    const areaMinutes = (a: Area) => breakdown?.byArea[a] ?? 0;
    const areaOf = (ex: Exercise) => getClassification(ex).area;

    const groups = AREAS
        .map(a => [a, tools.filter(ex => areaOf(ex) === a)] as const)
        .filter(([, list]) => list.length > 0);

    // Suggestions, best first: least practised area this month, then the activity least used (never tried first).
    const ranked = useMemo(() => [...tools].sort((x, y) =>
        areaMinutes(areaOf(x)) - areaMinutes(areaOf(y))
        || (progress[x.id]?.minutes ?? -1) - (progress[y.id]?.minutes ?? -1)
        || x.title.localeCompare(y.title)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [tools, progress, breakdown]);

    const pick = ranked.length ? ranked[pickIndex % ranked.length] : null;

    const reasonFor = (ex: Exercise) => {
        const area = areaOf(ex);
        const weakest = Math.min(...groups.map(([a]) => areaMinutes(a)));
        if ((breakdown?.totalMinutes ?? 0) > 0 && areaMinutes(area) === weakest) {
            return t('suggestion.weakArea', { area: areaLabel(area), minutes: Math.round(areaMinutes(area)) });
        }
        return progress[ex.id] ? t('suggestion.least') : t('suggestion.untried');
    };

    const stats = (ex: Exercise) => {
        const p = progress[ex.id];
        return p ? (
            <span className={styles.progress}>
                <strong className="num">{t('stats.minutes', { count: p.minutes })}</strong>
                <span>{t('stats.sessions', { count: p.sessions })}</span>
            </span>
        ) : (
            <span className={styles.fresh}>{t('stats.notYet')}</span>
        );
    };

    const maxArea = Math.max(1, ...AREAS.map(areaMinutes));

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
                <>
                    {/* Suggestion + the balance that explains it */}
                    <section className={styles.top}>
                        {pick && (() => {
                            const d = describe(pick);
                            return (
                                <article className={styles.pick} key={pick.id}>
                                    <span className={styles.kicker}>{t('suggestion.kicker')}</span>
                                    <div className={styles.pickHead}>
                                        <AreaGlyph area={d.area} label={d.areaLabel} size="xl" />
                                        <div className={styles.pickTitleBlock}>
                                            <span className={styles.pickArea}>{d.areaLabel}</span>
                                            <h2 className={styles.pickTitle}>{pick.title}</h2>
                                        </div>
                                    </div>
                                    {pick.notes && <p className={styles.pickNotes}>{pick.notes}</p>}
                                    <p className={styles.reason}>{reasonFor(pick)}</p>
                                    <div className={styles.pickFooter}>
                                        <div className={styles.pickActions}>
                                            <a href={practiceHref(pick)} className={styles.primary}>{t('start')}</a>
                                            {ranked.length > 1 && (
                                                <button type="button" className={styles.another} onClick={() => setPickIndex(i => i + 1)}>
                                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                        <path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" />
                                                    </svg>
                                                    {t('suggestion.another')}
                                                </button>
                                            )}
                                        </div>
                                        {/* Untried is already said by the reason above */}
                                        {progress[pick.id] && stats(pick)}
                                    </div>
                                </article>
                            );
                        })()}

                        <aside className={styles.balance} aria-labelledby="training-balance">
                            <div className={styles.balanceHead}>
                                <h2 id="training-balance" className={styles.balanceTitle}>{t('balance.title')}</h2>
                                <span className={styles.balancePeriod}>{t('balance.period', { days: BALANCE_DAYS })}</span>
                            </div>
                            <ul className={styles.bars}>
                                {AREAS.map(a => {
                                    const m = areaMinutes(a);
                                    const current = pick && areaOf(pick) === a;
                                    return (
                                        <li key={a} className={cx(styles.bar, current && styles.barCurrent)}>
                                            <span className={styles.barLabel}>{areaLabel(a)}</span>
                                            <span className={styles.barTrack}>
                                                <span className={styles.barFill} style={{ width: `${(m / maxArea) * 100}%` }} />
                                            </span>
                                            <span className={cx(styles.barValue, 'num')}>{t('balance.minutes', { count: Math.round(m) })}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                            {breakdown && breakdown.totalMinutes <= 0 && (
                                <p className={styles.balanceEmpty}>{t('balance.empty')}</p>
                            )}
                        </aside>
                    </section>

                    {/* Every activity, one row per area */}
                    <section className={styles.catalog}>
                        <h2 className={styles.catalogTitle}>{t('all')}</h2>
                        <div className={styles.areas}>
                            {groups.map(([area, list]) => (
                                <div key={area} className={styles.areaRow}>
                                    <div className={styles.areaInfo}>
                                        <AreaGlyph area={area} label={areaLabel(area)} size="lg" />
                                        <div className={styles.areaText}>
                                            <h3 className={styles.areaName}>{areaLabel(area)}</h3>
                                            <p className={styles.areaHint}>{tx(`areaHints.${area}`)}</p>
                                            <span className={styles.areaCount}>{t('count', { count: list.length })}</span>
                                        </div>
                                    </div>

                                    <ul className={styles.tools}>
                                        {list.map(ex => (
                                            <li key={ex.id} className={styles.tool}>
                                                <div className={styles.toolMain}>
                                                    <h4 className={styles.toolTitle}>{ex.title}</h4>
                                                    {ex.notes && <p className={styles.toolNotes}>{ex.notes}</p>}
                                                </div>
                                                <div className={styles.toolStats}>{stats(ex)}</div>
                                                <div className={styles.actions}>
                                                    {progress[ex.id] && <HistoryButton onClick={() => router.push(`/library/${ex.id}/history`)} />}
                                                    <a href={practiceHref(ex)} className={styles.start}>{t('start')}</a>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
