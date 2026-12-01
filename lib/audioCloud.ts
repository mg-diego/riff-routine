// Pro: recordings saved in the user's account (supabase/migrations/20261206_audio_cloud.sql).
// The file goes to the private `audio_tracks` bucket under <user id>/, the practice state
// (markers, loop, speed, pitch, channel, position) to the audio_tracks table and is synced
// as you practise. Opening a saved track reuses the copy cached in this browser
// (lib/audioLibrary.ts) when there is one; otherwise it downloads it and caches it.

import { supabase } from '@/lib/supabase';
import { isMissingTableError } from '@/lib/dbErrors';
import { audioFileId, openRecentAudio, rememberAudio, type AudioPracticeState } from '@/lib/audioLibrary';

const BUCKET = 'audio_tracks';
/** Same limits as the migration (bucket file size, rows per user). */
export const CLOUD_MAX_BYTES = 50 * 1024 * 1024;
export const CLOUD_MAX_TRACKS = 100;

export interface CloudTrack {
    id: string;
    name: string;
    storage_path: string;
    file_key: string | null;
    mime: string | null;
    size_bytes: number;
    duration_s: number | null;
    state: Partial<AudioPracticeState> | null;
    last_opened_at: string;
}

export type CloudError = 'migration' | 'tooBig' | 'limit' | 'notPro' | 'failed';

export class CloudSaveError extends Error {
    constructor(public reason: CloudError) { super(reason); }
}

const COLUMNS = 'id, name, storage_path, file_key, mime, size_bytes, duration_s, state, last_opened_at';

const MIME_BY_EXT: Record<string, string> = {
    mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg',
    opus: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm', mp4: 'video/mp4',
};

const extOf = (name: string) => {
    const m = /\.([a-z0-9]{1,5})$/i.exec(name);
    return m ? m[1].toLowerCase() : 'bin';
};

/** Missing table, or the bucket isn't there yet. */
const isMissing = (err: unknown) =>
    isMissingTableError(err) || /bucket not found/i.test((err as { message?: string })?.message ?? '');

/** The user's saved recordings, most recently opened first. `null` = migration not applied. */
export async function listCloudTracks(): Promise<CloudTrack[] | null> {
    const { data, error } = await supabase.from('audio_tracks').select(COLUMNS).order('last_opened_at', { ascending: false });
    if (error) {
        if (isMissing(error)) return null;
        throw error;
    }
    return (data ?? []) as CloudTrack[];
}

/**
 * Uploads a recording with its state. The same file saved again (same name, size and date)
 * isn't uploaded twice: its row gets the new state.
 */
export async function saveCloudTrack(file: File, duration: number, state: AudioPracticeState, existing: CloudTrack[]): Promise<CloudTrack> {
    const fileKey = audioFileId(file);
    const same = existing.find(t => t.file_key === fileKey);
    if (same) {
        await updateCloudState(same.id, state);
        return { ...same, state };
    }
    if (file.size > CLOUD_MAX_BYTES) throw new CloudSaveError('tooBig');
    if (existing.length >= CLOUD_MAX_TRACKS) throw new CloudSaveError('limit');

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new CloudSaveError('failed');
    const ext = extOf(file.name);
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const mime = file.type || MIME_BY_EXT[ext] || 'application/octet-stream';

    const { error: upError } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: mime, upsert: false });
    if (upError) {
        if (isMissing(upError)) throw new CloudSaveError('migration');
        if (/row-level security|unauthorized|403/i.test(upError.message)) throw new CloudSaveError('notPro');
        if (/size|too large|413/i.test(upError.message)) throw new CloudSaveError('tooBig');
        throw new CloudSaveError('failed');
    }

    const { data, error } = await supabase.from('audio_tracks').insert({
        name: file.name.slice(0, 300), storage_path: path, file_key: fileKey, mime,
        size_bytes: file.size, duration_s: duration, state,
    }).select(COLUMNS).single();
    if (error) {
        // Don't leave an orphan file behind.
        await supabase.storage.from(BUCKET).remove([path]);
        if (isMissing(error)) throw new CloudSaveError('migration');
        if (error.code === '42501') throw new CloudSaveError('notPro');
        throw new CloudSaveError('failed');
    }
    return data as CloudTrack;
}

export async function updateCloudState(id: string, state: AudioPracticeState): Promise<void> {
    const { error } = await supabase.from('audio_tracks')
        .update({ state, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw error;
}

/** The saved file, from the browser cache when it's there, else downloaded (and cached). */
export async function openCloudTrack(track: CloudTrack): Promise<File> {
    void supabase.from('audio_tracks').update({ last_opened_at: new Date().toISOString() }).eq('id', track.id).then(() => undefined);
    if (track.file_key) {
        const cached = await openRecentAudio(track.file_key);
        if (cached) return cached.file;
    }
    const { data, error } = await supabase.storage.from(BUCKET).download(track.storage_path);
    if (error || !data) throw error ?? new Error('download failed');
    // Rebuild the original file identity (its key ends with the modification date).
    const modified = track.file_key ? Number(track.file_key.slice(track.file_key.lastIndexOf(':') + 1)) || 0 : 0;
    const file = new File([data], track.name, { type: track.mime ?? data.type, lastModified: modified });
    if (track.duration_s) await rememberAudio(file, track.duration_s);
    return file;
}

export async function deleteCloudTrack(track: CloudTrack): Promise<void> {
    const { error } = await supabase.from('audio_tracks').delete().eq('id', track.id);
    if (error) throw error;
    await supabase.storage.from(BUCKET).remove([track.storage_path]);
}
