"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { AreaGlyph } from '@/components/library/AreaGlyph';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { COLLECTIONS, buildCollectionView, fetchCollectionItems, localized, type CollectionItem } from '@/lib/collections';
import styles from './Collections.module.css';

/** Library tab: one card per catalog collection, with how much of it the user has played. */
export function CollectionsTab() {
    const t = useTranslations('Collections');
    const locale = useLocale();
    const { areaLabel } = useTaxonomy();
    const [items, setItems] = useState<Map<string, CollectionItem> | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        let alive = true;
        fetchCollectionItems()
            .then(map => { if (alive) setItems(map); })
            .catch(e => { console.error(e); if (alive) { setError(true); setItems(new Map()); } });
        return () => { alive = false; };
    }, []);

    if (items === null) return <div className="loader-container"><span className="loader" /></div>;

    const views = COLLECTIONS.map(c => buildCollectionView(c, items)).filter(v => v.items.length > 0);

    return (
        <div className={styles.root}>
            <p className={styles.intro}>{t('intro')}</p>
            {error && <div className="alert-error">{t('errors.load')}</div>}
            {!error && views.length === 0 && <div className="empty-state"><p className={styles.emptyText}>{t('empty')}</p></div>}

            <div className={styles.grid}>
                {views.map(v => {
                    const { collection: c, items: list, practiced, levels } = v;
                    const pct = Math.round((practiced / list.length) * 100);
                    return (
                        <Link key={c.slug} href={`/library/collections/${c.slug}`} className={styles.card}>
                            <div className={styles.cardHead}>
                                <AreaGlyph area={c.area} label={areaLabel(c.area)} />
                                <span className={styles.kicker}>{areaLabel(c.area)}</span>
                            </div>
                            <h2 className={styles.cardTitle}>{localized(c.title, locale)}</h2>
                            <p className={styles.cardText}>{localized(c.description, locale)}</p>
                            <div className={styles.cardFoot}>
                                <span className={styles.meta}>
                                    {t('count', { count: list.length })}
                                    {levels && <> · {levels.min === levels.max
                                        ? t('level', { level: levels.min })
                                        : t('levelRange', { min: levels.min, max: levels.max })}</>}
                                </span>
                                {practiced > 0 && (
                                    <span className={styles.progress}>
                                        <span className={styles.progressTrack} aria-hidden="true">
                                            <span className={styles.progressFill} style={{ width: `${pct}%` }} />
                                        </span>
                                        <span className={styles.meta}>{t('practiced', { count: practiced, total: list.length })}</span>
                                    </span>
                                )}
                            </div>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
