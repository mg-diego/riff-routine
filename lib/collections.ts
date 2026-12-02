// Catalog collections: ordered sets of base exercises (content/catalog/<collection>/collection.json).
// The index (lib/catalog/collections.json) is written by scripts/build-catalog.mjs and only holds
// the texts and the exercise slugs in order; the exercises themselves are catalog rows, matched
// by slug. An exercise not uploaded yet simply doesn't show, and a collection with none is hidden.

import index from './catalog/collections.json';
import { supabase } from './supabase';
import { EXERCISE_LIST_COLUMNS } from './library';
import type { Exercise } from './types';
import type { Area } from './taxonomy';

type Localized = { es: string; en: string };

export interface CatalogCollection {
    slug: string;
    area: Area;
    title: Localized;
    description: Localized;
    /** Exercise slugs, in the order they are meant to be played. */
    exercises: string[];
}

export const COLLECTIONS = index as CatalogCollection[];

export const findCollection = (slug: string) => COLLECTIONS.find(c => c.slug === slug) ?? null;

export const localized = (text: Localized, locale: string) => (locale === 'en' ? text.en : text.es);

/** A catalog exercise with what the user has done on it. */
export interface CollectionItem {
    exercise: Exercise;
    /** Practice logs on it (any length). */
    sessions: number;
    /** Highest logged BPM, if any. */
    bestBpm: number | null;
    lastPracticedAt: string | null;
}

export interface CollectionView {
    collection: CatalogCollection;
    /** Uploaded exercises, in the collection's order. */
    items: CollectionItem[];
    practiced: number;
    /** Where to carry on: the first never practised, else the first below its goal tempo; null = all there. */
    next: CollectionItem | null;
    levels: { min: number; max: number } | null;
}

/** The best BPM reached the goal (exercises without a goal count as done once practised). */
export const reachedGoal = (item: CollectionItem) =>
    item.sessions > 0 && (!item.exercise.bpm_goal || (item.bestBpm ?? 0) >= item.exercise.bpm_goal);

/** Pure: a collection as the user sees it, from the catalog rows and their logs keyed by slug. */
export function buildCollectionView(collection: CatalogCollection, bySlug: Map<string, CollectionItem>): CollectionView {
    const items = collection.exercises.map(slug => bySlug.get(slug)).filter((x): x is CollectionItem => !!x);
    const levels = items.map(i => i.exercise.difficulty).filter(d => d > 0);
    return {
        collection,
        items,
        practiced: items.filter(i => i.sessions > 0).length,
        next: items.find(i => i.sessions === 0) ?? items.find(i => !reachedGoal(i)) ?? null,
        levels: levels.length ? { min: Math.min(...levels), max: Math.max(...levels) } : null,
    };
}

/** Pure: one CollectionItem per catalog exercise, from the user's practice logs. */
export function itemsFromLogs(
    exercises: Exercise[],
    logs: { exercise_id: string; bpm_used: number | null; created_at: string }[],
): Map<string, CollectionItem> {
    const byId = new Map<string, CollectionItem>();
    for (const exercise of exercises) byId.set(exercise.id, { exercise, sessions: 0, bestBpm: null, lastPracticedAt: null });
    for (const log of logs) {
        const item = byId.get(log.exercise_id);
        if (!item) continue;
        item.sessions++;
        if (log.bpm_used && (item.bestBpm === null || log.bpm_used > item.bestBpm)) item.bestBpm = log.bpm_used;
        if (!item.lastPracticedAt || log.created_at > item.lastPracticedAt) item.lastPracticedAt = log.created_at;
    }
    const bySlug = new Map<string, CollectionItem>();
    for (const item of byId.values()) if (item.exercise.slug) bySlug.set(item.exercise.slug, item);
    return bySlug;
}

/**
 * Every collection's catalog exercises with the current user's practice on them, keyed by slug.
 * Two queries for all collections at once (the index is small): the rows by slug, then the logs.
 */
export async function fetchCollectionItems(): Promise<Map<string, CollectionItem>> {
    const slugs = COLLECTIONS.flatMap(c => c.exercises);
    const { data: exercises, error } = await supabase
        .from('exercises').select(EXERCISE_LIST_COLUMNS)
        .is('user_id', null).in('slug', slugs);
    if (error) throw error;
    const rows = (exercises ?? []) as unknown as Exercise[];

    const { data: { user } } = await supabase.auth.getUser();
    let logs: { exercise_id: string; bpm_used: number | null; created_at: string }[] = [];
    if (user && rows.length) {
        const { data, error: logsError } = await supabase
            .from('practice_logs').select('exercise_id, bpm_used, created_at')
            .eq('user_id', user.id).in('exercise_id', rows.map(r => r.id));
        if (logsError) throw logsError;
        logs = data ?? [];
    }
    return itemsFromLogs(rows, logs);
}
