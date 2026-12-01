import { supabase } from '@/lib/supabase';
import type { BackingTrack } from '@/lib/types';

/**
 * The backing-track list, kept for the page's lifetime: going back from a track shows the
 * library at once (then refreshes), and opening a track from the list needs no request.
 */
let cache: { userId: string; tracks: BackingTrack[] } | null = null;

export const cachedBackingTracks = (): BackingTrack[] | null => cache?.tracks ?? null;

export const cachedBackingTrack = (id: string | null | undefined): BackingTrack | null =>
    (id && cache?.tracks.find(t => t.id === id)) || null;

/** The user's tracks and the official ones (user_id null), newest first. */
export async function fetchBackingTracks(): Promise<BackingTrack[]> {
    // The session is read locally (no round trip); RLS still checks the token on the query.
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user.id;
    if (!userId) return [];
    const { data, error } = await supabase.from('backing_tracks')
        .select('*')
        .or(`user_id.eq.${userId},user_id.is.null`)
        .order('created_at', { ascending: false });
    if (error || !data) return cache?.userId === userId ? cache.tracks : [];
    cache = { userId, tracks: data as BackingTrack[] };
    return cache.tracks;
}

export async function fetchBackingTrack(id: string): Promise<BackingTrack | null> {
    const { data } = await supabase.from('backing_tracks').select('*').eq('id', id).maybeSingle();
    return (data as BackingTrack | null) ?? null;
}

export async function deleteBackingTrack(id: string): Promise<boolean> {
    const { error } = await supabase.from('backing_tracks').delete().eq('id', id);
    if (error) return false;
    if (cache) cache = { ...cache, tracks: cache.tracks.filter(t => t.id !== id) };
    return true;
}

/** A save in the editor: the list shows it on the way back without waiting for the refetch. */
export function rememberBackingTrack(track: BackingTrack) {
    if (!cache) return;
    const known = cache.tracks.some(t => t.id === track.id);
    cache = {
        ...cache,
        tracks: known ? cache.tracks.map(t => (t.id === track.id ? track : t)) : [track, ...cache.tracks],
    };
}
