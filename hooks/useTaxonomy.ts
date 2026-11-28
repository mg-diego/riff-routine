import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { getClassification, type Area, type Format, type Technique, type TaxonomySource } from '@/lib/taxonomy';

/** Translated labels for the exercise taxonomy (ids live in the DB, text only in the UI). */
export function useTaxonomy() {
    const t = useTranslations('Taxonomy');

    const areaLabel = useCallback((a: Area) => t(`areas.${a}`), [t]);
    const techniqueLabel = useCallback((x: Technique) => t(`techniques.${x}`), [t]);
    const formatLabel = useCallback((f: Format) => t(`formats.${f}`), [t]);

    /** Everything a row or card needs to show an exercise's classification. */
    const describe = useCallback((ex: TaxonomySource) => {
        const c = getClassification(ex);
        return {
            ...c,
            areaLabel: t(`areas.${c.area}`),
            formatLabel: t(`formats.${c.format}`),
            techniqueLabels: c.techniques.map(x => t(`techniques.${x}`)),
        };
    }, [t]);

    /** One-line summary for compact lists: "Technique · Alternate picking, Legato". */
    const summary = useCallback((ex: TaxonomySource) => {
        const d = describe(ex);
        const rest = [...(d.format !== 'exercise' ? [d.formatLabel] : []), ...d.techniqueLabels];
        return rest.length ? `${d.areaLabel} · ${rest.join(', ')}` : d.areaLabel;
    }, [describe]);

    /** Lowercase text of all labels, for search boxes. */
    const searchText = useCallback((ex: TaxonomySource) => {
        const d = describe(ex);
        return [d.areaLabel, d.formatLabel, ...d.techniqueLabels].join(' ').toLowerCase();
    }, [describe]);

    return { t, areaLabel, techniqueLabel, formatLabel, describe, summary, searchText };
}
