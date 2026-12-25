// Library = the user's own exercises + every catalog score they have not hidden.
// Catalog rows are never copied: library_items only holds the user's choices on a
// catalog score (hidden, bpm_goal), and practice logs against the catalog row itself.
// See supabase/migrations/20261130_catalog_library.sql and 20261201_catalog_in_library.sql.

import { supabase } from './supabase';
import type { Exercise } from './types';
import { TOOL_HREFS, isSpecialMode, isToolPreset } from './practiceModes';

/** Exercise columns shared by the `exercises` table and the `library_exercises` view. */
export const EXERCISE_LIST_COLUMNS =
  'id, user_id, title, technique, area, techniques, format, file_url, file_type, bpm_goal, bpm_suggested, has_bpm, difficulty, notes, created_at, is_system, slug, kind, translations, cover_url';

export const isCatalog = (ex: Pick<Exercise, 'user_id'>) => ex.user_id == null;
export const isTool = (ex: Pick<Exercise, 'kind'>) => ex.kind === 'tool';

/** Where "Practise" goes: tools open their player mode, everything else the player by id. */
export function practiceHref(ex: Pick<Exercise, 'id' | 'kind' | 'slug'>): string {
    if (ex.kind === 'tool' && ex.slug) {
        // A preset opens by id: the player finds its tool and its preset from the slug.
        if (isToolPreset(ex.slug)) return `/practice?id=${ex.id}`;
        return TOOL_HREFS[ex.slug] ?? (isSpecialMode(ex.slug) ? `/practice?mode=${ex.slug}` : '/practice');
    }
    return `/practice?id=${ex.id}`;
}

async function currentUserId(): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Auth required');
    return user.id;
}

/**
 * One exercise as the current user sees it: from the library view when it is theirs or saved
 * (with their own goal), otherwise straight from the table (a catalog row not saved yet).
 */
export async function fetchExerciseForUser(id: string): Promise<Exercise | null> {
    const { data: fromLibrary } = await supabase.from('library_exercises').select('*').eq('id', id).maybeSingle();
    if (fromLibrary) return fromLibrary as Exercise;
    const { data } = await supabase.from('exercises').select('*').eq('id', id).maybeSingle();
    return (data as Exercise) ?? null;
}

/** Hides (or shows again) a catalog score in the user's library. Its practice history is kept. */
export async function setHiddenInLibrary(exerciseId: string, hidden: boolean): Promise<void> {
    const user_id = await currentUserId();
    const { error } = await supabase.from('library_items')
        .upsert({ user_id, exercise_id: exerciseId, hidden }, { onConflict: 'user_id,exercise_id' });
    if (error) throw error;
}

/** Catalog scores the user hid from their library, to offer showing them again. */
export async function fetchHiddenCatalog(): Promise<Exercise[]> {
    const { data, error } = await supabase.from('library_items')
        .select(`exercises(${EXERCISE_LIST_COLUMNS})`).eq('hidden', true);
    if (error) throw error;
    return (data ?? [])
        .map(r => (Array.isArray(r.exercises) ? r.exercises[0] : r.exercises) as unknown as Exercise | null)
        .filter((e): e is Exercise => !!e);
}

/**
 * The user's BPM goal for an exercise. Own exercises keep it on the row;
 * catalog scores on the user's library item.
 */
export async function setBpmGoal(exerciseId: string, bpmGoal: number | null): Promise<void> {
    const user_id = await currentUserId();
    const { data: own, error } = await supabase.from('exercises')
        .update({ bpm_goal: bpmGoal }).eq('id', exerciseId).eq('user_id', user_id).select('id');
    if (error) throw error;
    if (own && own.length > 0) return;

    const { error: liError } = await supabase.from('library_items')
        .upsert({ user_id, exercise_id: exerciseId, bpm_goal: bpmGoal }, { onConflict: 'user_id,exercise_id' });
    if (liError) throw liError;
}

/** The user's goal BPM of each exercise (catalog scores: theirs, else the catalog's). Not in their library: missing. No ids: all of it. */
export async function fetchBpmGoals(exerciseIds?: string[]): Promise<Map<string, number | null>> {
    if (exerciseIds && !exerciseIds.length) return new Map();
    const query = supabase.from('library_exercises').select('id, bpm_goal');
    const { data, error } = await (exerciseIds ? query.in('id', exerciseIds) : query);
    if (error) console.error('fetchBpmGoals', error);
    return new Map((data ?? []).map(r => [r.id as string, r.bpm_goal as number | null]));
}

/** Storage path of a file in the `guitar_tabs` bucket, or null for files elsewhere. */
export function storagePathOf(fileUrl: string | null | undefined): string | null {
    if (!fileUrl?.startsWith('http')) return null;
    try {
        const parts = new URL(fileUrl).pathname.split('/');
        const i = parts.indexOf('guitar_tabs');
        return i === -1 ? null : parts.slice(i + 1).join('/');
    } catch {
        return null;
    }
}

/** True when the file was uploaded by this user (uploads live under `<user id>/`), so deleting it is safe. */
export const ownsStorageFile = (path: string | null, userId: string) => !!path && path.startsWith(`${userId}/`);
