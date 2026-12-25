// Routine templates (content/catalog/routines.json, indexed into lib/catalog/routines.json by
// scripts/build-catalog.mjs): ready-made sessions of catalog scores and tools. One can be played as
// it is (/practice?template=<slug>: nothing is saved but the practice), or copied into a routine of
// the user's own (it then counts towards the free limit and can be edited); a collection can be
// turned into a routine the same way.

import templates from './catalog/routines.json';
import { supabase } from './supabase';
import { EXERCISE_LIST_COLUMNS } from './library';
import type { Exercise, Routine } from './types';
import { FREE_TIER_LIMITS, fetchSubscriptionTier, isFreeTier } from './subscription';

type Localized = { es: string; en: string };

export interface TemplateItem {
    /** Catalog exercise slug: a score, or a tool's player mode. */
    exercise: string;
    minutes: number;
}

export interface RoutineTemplate {
    slug: string;
    minutes: number;
    title: Localized;
    description: Localized;
    items: TemplateItem[];
}

export const ROUTINE_TEMPLATES = templates as RoutineTemplate[];

export const findTemplate = (slug: string | null) => ROUTINE_TEMPLATES.find(tpl => tpl.slug === slug) ?? null;

/** Its name without the length, which the lists show apart ("Blues, 30 minutos" → "Blues"). */
export function templateName(tpl: Pick<RoutineTemplate, 'title'>, locale: string): string {
    const name = (locale === 'en' ? tpl.title.en : tpl.title.es)
        .replace(/(,| de)? \d+ (minutos|minutes)$/, '').replace(/^\d+-minute /, '');
    return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * The user's routine made from a template, or null. Recognised by its name in either language (a
 * renamed one is a routine of its own, so the template can be saved again).
 */
export function savedTemplate<R extends Pick<Routine, 'title' | 'kind'>>(tpl: Pick<RoutineTemplate, 'title'>, routines: R[]): R | null {
    const names = [tpl.title.es, tpl.title.en].map(n => n.toLowerCase());
    return routines.find(r => r.kind !== 'plan' && names.includes(r.title.trim().toLowerCase())) ?? null;
}

/** Minutes per exercise when a collection becomes a routine (enough for a few passes and a tempo step). */
export const COLLECTION_ITEM_MINUTES = 5;

type CatalogRow = { id: string; slug: string; kind: string | null; bpm_goal: number | null };

/** Pure: the routine rows for the items found in the catalog, in order; missing slugs are skipped. */
export function templateRows(routineId: string, items: TemplateItem[], catalog: CatalogRow[]) {
    const bySlug = new Map(catalog.map(r => [r.slug, r]));
    return items
        .map(item => ({ item, row: bySlug.get(item.exercise) }))
        .filter((x): x is { item: TemplateItem; row: CatalogRow } => !!x.row)
        .map(({ item, row }, i) => ({
            routine_id: routineId,
            exercise_id: row.id,
            order_index: i,
            target_duration_seconds: item.minutes * 60,
            // Scores aim at the catalog's goal tempo; tools keep their own.
            target_bpm: row.kind === 'tool' ? null : row.bpm_goal,
        }));
}

/** The template as the practice room takes a routine, without one in the account: no ids of its own. */
export async function templateSession(tpl: RoutineTemplate) {
    const { data, error } = await supabase.from('exercises').select(EXERCISE_LIST_COLUMNS)
        .is('user_id', null).in('slug', tpl.items.map(i => i.exercise));
    if (error) throw error;
    const catalog = (data ?? []) as unknown as Exercise[];
    const byId = new Map(catalog.map(ex => [ex.id, ex]));
    return templateRows('', tpl.items, catalog as unknown as CatalogRow[])
        .map(row => ({ ...row, id: '', exercises: byId.get(row.exercise_id)! }));
}

/** Copies the items into a new routine of the user's own and returns its id. */
export async function createRoutineFromItems(title: string, description: string | null, items: TemplateItem[]): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Auth required');

    const { data: catalog, error: catalogError } = await supabase
        .from('exercises').select('id, slug, kind, bpm_goal')
        .is('user_id', null).in('slug', items.map(i => i.exercise));
    if (catalogError) throw catalogError;
    if (!catalog?.length) throw new Error('No catalog exercises found');

    const { data: routine, error } = await supabase.from('routines')
        .insert({ user_id: user.id, title, description }).select('id').single();
    if (error) throw error;

    const rows = templateRows(routine.id as string, items, catalog as CatalogRow[]);
    const { error: rowsError } = await supabase.from('routine_exercises').insert(rows);
    if (rowsError) {
        // Don't leave an empty routine behind.
        await supabase.from('routines').delete().eq('id', routine.id);
        throw rowsError;
    }
    return routine.id as string;
}

/** Whether the user can add another routine of their own (the automatic plan's doesn't count). */
export async function canCreateOwnRoutine(): Promise<boolean> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    if (!isFreeTier(await fetchSubscriptionTier(user.id))) return true;
    const { count } = await supabase.from('routines')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).or('kind.is.null,kind.neq.plan');
    return (count ?? 0) < FREE_TIER_LIMITS.routines;
}
