import { AREAS, getClassification, type Area, type Technique, type TaxonomySource } from '@/lib/taxonomy';

export interface PracticeLogInput {
    duration_seconds: number | null;
    /** Joined exercise (null when it was deleted). */
    exercise: TaxonomySource | null;
}

export interface PracticeBreakdown {
    /** Minutes per area; every area is present, even at 0. */
    byArea: Record<Area, number>;
    /** Minutes per technique; an exercise with several techniques splits its time between them. */
    byTechnique: [Technique, number][];
    /** Minutes in exercises without any technique (songs, theory, ear training…). */
    withoutTechnique: number;
    totalMinutes: number;
}

/** Aggregates practice time by area and by technique (minutes, unrounded). */
export function aggregatePractice(logs: PracticeLogInput[]): PracticeBreakdown {
    const byArea = Object.fromEntries(AREAS.map(a => [a, 0])) as Record<Area, number>;
    const byTechnique = new Map<Technique, number>();
    let withoutTechnique = 0;
    let totalMinutes = 0;

    for (const log of logs) {
        if (!log.exercise) continue;
        const minutes = (log.duration_seconds ?? 0) / 60;
        if (minutes <= 0) continue;
        const c = getClassification(log.exercise);
        byArea[c.area] += minutes;
        totalMinutes += minutes;
        if (c.techniques.length === 0) {
            withoutTechnique += minutes;
        } else {
            const share = minutes / c.techniques.length;
            c.techniques.forEach(t => byTechnique.set(t, (byTechnique.get(t) ?? 0) + share));
        }
    }

    return {
        byArea,
        byTechnique: [...byTechnique.entries()].sort((a, b) => b[1] - a[1]),
        withoutTechnique,
        totalMinutes,
    };
}

/** Areas with no practice at all in the period, in taxonomy order. */
export const untouchedAreas = (b: PracticeBreakdown): Area[] => AREAS.filter(a => b.byArea[a] <= 0);

/** Columns the aggregation needs from the joined exercise. */
export const PRACTICE_EXERCISE_COLUMNS = 'title, technique, area, techniques, format';
