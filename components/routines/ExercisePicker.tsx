"use client";

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Exercise } from '@/lib/types';
import { AREAS, getClassification, type Area } from '@/lib/taxonomy';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { isCatalog } from '@/lib/library';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { ExerciseThumb } from '@/components/library/ExerciseThumb';
import { cx } from '@/lib/cx';
import styles from './ExercisePicker.module.css';

type Source = 'all' | 'own' | 'base';
type Sort = 'recent' | 'az' | 'level';

interface ExercisePickerProps {
    exercises: Exercise[];
    loading?: boolean;
    /** Exercises already in the routine. */
    selectedIds: ReadonlySet<string>;
    onPick: (exercise: Exercise) => void;
    /** When given, a selected row can be clicked again to take it out; otherwise it is shown as already added. */
    onUnpick?: (exercise: Exercise) => void;
    autoFocus?: boolean;
    className?: string;
}

const isTool = (ex: Exercise) => ex.kind === 'tool';
/** Activities open their own mode: they never need a score file. */
const lacksScore = (ex: Exercise) => !isTool(ex) && !ex.file_url;

/**
 * Exercise chooser for routines: search, area chips with counts, source / score / sort controls,
 * and the results grouped by area with sticky headers.
 */
export function ExercisePicker({ exercises, loading = false, selectedIds, onPick, onUnpick, autoFocus, className }: ExercisePickerProps) {
    const t = useTranslations('ExercisePicker');
    const tr = useTranslations('ExerciseRow');
    const { describe, searchText, areaLabel } = useTaxonomy();

    const [query, setQuery] = useState('');
    const [area, setArea] = useState<Area | null>(null);
    const [source, setSource] = useState<Source>('all');
    const [withScore, setWithScore] = useState(false);
    const [sort, setSort] = useState<Sort>('recent');

    const q = query.trim().toLowerCase();
    const filtersActive = q !== '' || area !== null || source !== 'all' || withScore;

    // Everything but the area filter: the area chips count over this.
    const matching = useMemo(() => exercises.filter(ex => {
        if (q && !ex.title.toLowerCase().includes(q) && !searchText(ex).includes(q)) return false;
        if (source === 'own' && isCatalog(ex)) return false;
        if (source === 'base' && !isCatalog(ex)) return false;
        if (withScore && !ex.file_url) return false;
        return true;
    }), [exercises, q, source, withScore, searchText]);

    const areaCounts = useMemo(() => {
        const counts = new Map<Area, number>();
        matching.forEach(ex => { const a = getClassification(ex).area; counts.set(a, (counts.get(a) ?? 0) + 1); });
        return counts;
    }, [matching]);

    const results = useMemo(() => {
        const list = area ? matching.filter(ex => getClassification(ex).area === area) : [...matching];
        const byTitle = (a: Exercise, b: Exercise) => a.title.localeCompare(b.title);
        if (sort === 'az') list.sort(byTitle);
        else if (sort === 'level') list.sort((a, b) => (a.difficulty || 1) - (b.difficulty || 1) || byTitle(a, b));
        else list.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
        return list;
    }, [matching, area, sort]);

    // Grouped by area when no area is picked; one flat group otherwise.
    const groups = useMemo(() => area
        ? [[area, results] as const]
        : AREAS.map(a => [a, results.filter(ex => getClassification(ex).area === a)] as const).filter(([, l]) => l.length > 0),
        [area, results]);

    const clearAll = () => { setQuery(''); setArea(null); setSource('all'); setWithScore(false); };

    const row = (ex: Exercise) => {
        const d = describe(ex);
        const selected = selectedIds.has(ex.id);
        const locked = selected && !onUnpick;
        const meta = [...(d.format !== 'exercise' ? [d.formatLabel] : []), ...d.techniqueLabels].join(', ');
        const diff = ex.difficulty || 1;
        const toggle = () => { if (!selected) onPick(ex); else if (onUnpick) onUnpick(ex); };

        return (
            <li key={ex.id}>
                <button type="button" onClick={toggle} disabled={locked} aria-pressed={selected}
                    className={cx(styles.row, selected && styles.rowSelected)}>
                    <ExerciseThumb area={d.area} coverUrl={ex.cover_url} label={d.areaLabel} />
                    <span className={styles.identity}>
                        <span className={styles.titleLine}>
                            <span className={styles.title}>{ex.title}</span>
                            {isTool(ex) ? <span className={styles.badge}>{t('tool')}</span>
                                : isCatalog(ex) && <span className={styles.badge}>{tr('systemBadge')}</span>}
                        </span>
                        <span className={styles.meta}>
                            <span style={{ color: DIFFICULTY_COLORS[diff] }}>{tr('level', { level: diff })}</span>
                            {meta && <span className={styles.metaText}>{meta}</span>}
                            {lacksScore(ex) && <span className={styles.noScore}>{t('noScore')}</span>}
                        </span>
                    </span>
                    <span className={cx(styles.action, selected && styles.actionOn)} aria-hidden="true">
                        {selected ? (
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                        ) : (
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                        )}
                    </span>
                    <span className={styles.srOnly}>{selected ? (onUnpick ? t('remove') : t('inRoutine')) : t('add')}</span>
                </button>
            </li>
        );
    };

    return (
        <div className={cx(styles.picker, className)}>
            {/* Search */}
            <div className={styles.search}>
                <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                    placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')}
                    className={styles.searchInput} autoFocus={autoFocus} />
                {query && (
                    <button type="button" className={styles.clearSearch} onClick={() => setQuery('')} aria-label={t('clearSearch')}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
                    </button>
                )}
            </div>

            {/* Area: the main facet */}
            <div className={styles.areas} role="group" aria-label={t('area')}>
                <button type="button" aria-pressed={area === null} onClick={() => setArea(null)}
                    className={cx(styles.chip, area === null && styles.chipOn)}>
                    {t('allAreas')} <span className={styles.count}>{matching.length}</span>
                </button>
                {AREAS.filter(a => areaCounts.has(a) || area === a).map(a => (
                    <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(area === a ? null : a)}
                        className={cx(styles.chip, area === a && styles.chipOn)}>
                        {areaLabel(a)} <span className={styles.count}>{areaCounts.get(a) ?? 0}</span>
                    </button>
                ))}
            </div>

            {/* Source, score and order */}
            <div className={styles.controls}>
                <div className={styles.segmented} role="group" aria-label={t('source')}>
                    {(['all', 'own', 'base'] as const).map(s => (
                        <button key={s} type="button" aria-pressed={source === s} onClick={() => setSource(s)}
                            className={cx(styles.segment, source === s && styles.segmentOn)}>
                            {t(`sources.${s}`)}
                        </button>
                    ))}
                </div>
                <button type="button" aria-pressed={withScore} onClick={() => setWithScore(v => !v)}
                    className={cx(styles.toggle, withScore && styles.toggleOn)}>
                    <span className={styles.toggleBox} aria-hidden="true">
                        {withScore && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>}
                    </span>
                    {t('withScore')}
                </button>
                <label className={styles.sort}>
                    <span className={styles.srOnly}>{t('sortLabel')}</span>
                    <select value={sort} onChange={e => setSort(e.target.value as Sort)} className={styles.sortSelect}>
                        {(['recent', 'az', 'level'] as const).map(s => <option key={s} value={s}>{t(`sort.${s}`)}</option>)}
                    </select>
                </label>
            </div>

            {/* Results */}
            <div className={styles.summary}>
                <span>{t('results', { count: results.length })}</span>
                {filtersActive && <button type="button" className={styles.clearAll} onClick={clearAll}>{t('clear')}</button>}
            </div>

            <div className={styles.list}>
                {loading ? (
                    <p className={styles.empty}>{t('loading')}</p>
                ) : results.length === 0 ? (
                    <div className={styles.empty}>
                        <p>{t('empty')}</p>
                        {filtersActive && <button type="button" className={styles.clearAll} onClick={clearAll}>{t('clear')}</button>}
                    </div>
                ) : (
                    groups.map(([a, list]) => (
                        <section key={a} className={styles.group}>
                            {!area && (
                                <h3 className={styles.groupHead}>
                                    {areaLabel(a)} <span className={styles.count}>{list.length}</span>
                                </h3>
                            )}
                            <ul className={styles.rows}>{list.map(row)}</ul>
                        </section>
                    ))
                )}
            </div>
        </div>
    );
}
