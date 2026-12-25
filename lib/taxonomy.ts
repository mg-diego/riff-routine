/**
 * Exercise taxonomy: three independent axes instead of the old free-form
 * `technique` string (which mixed hand techniques, piece types and study areas).
 *
 * - area:       what skill it trains (one, required) → stats and auto-plan balance
 * - techniques: which mechanics it drills (0..n, closed list, grouped by hand)
 * - format:     what kind of piece it is (one)
 *
 * The lists are managed by the system: ids are stored in the database and
 * translated in the UI (`Taxonomy.*` in messages). Keep supabase/migrations
 * check constraints in sync when adding values.
 */

export const AREAS = ['technique', 'rhythm', 'theory', 'ear', 'creativity', 'repertoire'] as const;
export type Area = typeof AREAS[number];

export const TECHNIQUE_GROUPS = {
    rightHand: [
        'alternate_picking', 'downpicking', 'economy_picking', 'sweep_picking',
        'hybrid_picking', 'tremolo_picking', 'string_skipping', 'palm_muting',
    ],
    leftHand: ['legato', 'tapping', 'bending', 'vibrato', 'slides', 'stretches'],
    coordination: ['synchronization', 'position_shifts'],
} as const;
export type TechniqueGroup = keyof typeof TECHNIQUE_GROUPS;
export type Technique = typeof TECHNIQUE_GROUPS[TechniqueGroup][number];
export const TECHNIQUES_LIST: Technique[] = Object.values(TECHNIQUE_GROUPS).flat();

export const FORMATS = ['exercise', 'study', 'warmup', 'lick', 'riff', 'solo', 'song'] as const;
export type Format = typeof FORMATS[number];

export const DEFAULT_AREA: Area = 'technique';
export const DEFAULT_FORMAT: Format = 'exercise';

export const isArea = (v: unknown): v is Area => (AREAS as readonly unknown[]).includes(v);
export const isTechnique = (v: unknown): v is Technique => (TECHNIQUES_LIST as unknown[]).includes(v);
export const isFormat = (v: unknown): v is Format => (FORMATS as readonly unknown[]).includes(v);

// ── Legacy `technique` string → new axes ─────────────────────────────────────
// Mirrors the backfill in supabase/migrations/20261128_exercise_taxonomy.sql.

const LEGACY_TECHNIQUES: Record<string, Technique> = {
    'Alternate Picking': 'alternate_picking',
    'Down Picking': 'downpicking',
    'Sweep Picking': 'sweep_picking',
    'Hybrid Picking': 'hybrid_picking',
    'String Skipping': 'string_skipping',
    'Legato': 'legato',
    'Tapping': 'tapping',
    'Bending': 'bending',
    'Vibrato': 'vibrato',
};

/** First match wins: a "Song, Solo" exercise is a song. */
const LEGACY_FORMATS: [string, Format][] = [['Song', 'song'], ['Solo', 'solo'], ['Lick', 'lick'], ['Warm-up', 'warmup']];

/** System exercises behind the player's special modes (titles are i18n keys). */
export const SYSTEM_TITLE_AREAS: Record<string, Area> = {
    sys_scales_title: 'theory',
    sys_chords_title: 'theory',
    sys_harmonization_title: 'theory',
    sys_ear_training_title: 'ear',
    sys_improvisation_title: 'creativity',
    sys_composition_title: 'creativity',
    sys_rhythm_title: 'rhythm',
    sys_speed_title: 'technique',
};

export interface Classification {
    area: Area;
    techniques: Technique[];
    format: Format;
}

/** The area a format belongs to unless the user says otherwise: a whole piece is repertoire. */
export const areaOfFormat = (format: Format): Area => (format === 'song' || format === 'solo' ? 'repertoire' : DEFAULT_AREA);

export function classifyLegacy(technique: string | null | undefined, title?: string | null): Classification {
    const tags = (technique ?? '').split(',').map(s => s.trim()).filter(Boolean);
    const techniques = [...new Set(tags.map(t => LEGACY_TECHNIQUES[t]).filter(Boolean))];
    const format = LEGACY_FORMATS.find(([tag]) => tags.includes(tag))?.[1] ?? DEFAULT_FORMAT;

    let area: Area = areaOfFormat(format);
    if (title && SYSTEM_TITLE_AREAS[title]) area = SYSTEM_TITLE_AREAS[title];
    else if (area === DEFAULT_AREA && tags.includes('Rhythm')) area = 'rhythm';

    return { area, techniques, format };
}

/** Exercise shape as read from the DB, before or after the taxonomy migration. */
export interface TaxonomySource {
    title?: string | null;
    technique?: string | null;
    area?: string | null;
    techniques?: string[] | null;
    format?: string | null;
}

/**
 * Legacy `technique` string derived from the new axes, written alongside them
 * so readers not migrated yet (stats charts) keep working until phase 3.
 */
export function toLegacyTechnique(c: Classification): string | null {
    const byTechnique = Object.fromEntries(Object.entries(LEGACY_TECHNIQUES).map(([tag, id]) => [id, tag]));
    const byFormat: Partial<Record<Format, string>> = { song: 'Song', solo: 'Solo', lick: 'Lick', warmup: 'Warm-up' };
    const tags = [
        byFormat[c.format],
        c.area === 'rhythm' ? 'Rhythm' : undefined,
        ...c.techniques.map(t => byTechnique[t]),
    ].filter((t): t is string => !!t);
    return tags.length ? tags.join(', ') : null;
}

/** Columns to write for a classification (new axes + legacy mirror). */
export const classificationColumns = (c: Classification) => ({
    area: c.area,
    techniques: c.techniques,
    format: c.format,
    technique: toLegacyTechnique(c),
});

/** Reads the new columns when present and falls back to the legacy string otherwise. */
export function getClassification(ex: TaxonomySource): Classification {
    if (isArea(ex.area)) {
        return {
            area: ex.area,
            techniques: (ex.techniques ?? []).filter(isTechnique),
            format: isFormat(ex.format) ? ex.format : DEFAULT_FORMAT,
        };
    }
    return classifyLegacy(ex.technique, ex.title);
}

// ── Typed classification ("Legato, Tapping, Song") ───────────────────────────

/** A value of one axis with the name it has in the UI. */
export type TaxonomyOption =
    | { kind: 'area'; value: Area; label: string }
    | { kind: 'technique'; value: Technique; label: string }
    | { kind: 'format'; value: Format; label: string };

/** Case, accents and separators don't matter: "Pua Alterna", "warm-up", "alternate_picking". */
const tagKey = (text: string) =>
    text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * Reads a comma-separated classification written by hand with the names the library shows
 * (`options`), their ids or the old technique names. What it can't read comes back in `unknown`.
 */
export function parseClassification(text: string, options: TaxonomyOption[]): { classification: Classification; classified: boolean; unknown: string[] } {
    const byKey = new Map<string, Omit<TaxonomyOption, 'label'>>();
    Object.entries(LEGACY_TECHNIQUES).forEach(([tag, value]) => byKey.set(tagKey(tag), { kind: 'technique', value }));
    LEGACY_FORMATS.forEach(([tag, value]) => byKey.set(tagKey(tag), { kind: 'format', value }));
    options.forEach(({ kind, value }) => byKey.set(tagKey(value), { kind, value } as TaxonomyOption));
    options.forEach(({ kind, value, label }) => byKey.set(tagKey(label), { kind, value } as TaxonomyOption));

    let area: Area | null = null;
    let format: Format | null = null;
    const techniques = new Set<Technique>();
    const unknown: string[] = [];
    const tags = text.split(',').map(s => s.trim()).filter(Boolean);
    for (const tag of tags) {
        const found = byKey.get(tagKey(tag));
        if (!found) unknown.push(tag);
        else if (found.kind === 'area') area ??= found.value as Area;
        else if (found.kind === 'format') format ??= found.value as Format;
        else techniques.add(found.value as Technique);
    }
    return {
        classification: {
            area: area ?? (format === 'song' || format === 'solo' ? 'repertoire' : DEFAULT_AREA),
            techniques: [...techniques],
            format: format ?? DEFAULT_FORMAT,
        },
        classified: tags.length > unknown.length,
        unknown,
    };
}
