// The recording linked to a song (exercise) with tab: supabase/migrations/20261216_exercise_audio.sql.
// Only the link lives here (which file, its name, the bar ↔ second sync points); the audio itself
// is in the browser (lib/audioLibrary.ts) or, for Pro, in the account (lib/audioCloud.ts).

import { supabase } from '@/lib/supabase';
import { isMissingTableError } from '@/lib/dbErrors';
import { audioFileId, rememberAudio } from '@/lib/audioLibrary';

/** Bar (1-based) of the tab that starts at `time` seconds of the recording. */
export interface SyncPoint {
    bar: number;
    time: number;
}

export interface ExerciseAudio {
    id: string;
    exercise_id: string;
    source: 'file' | 'youtube';
    /** name:size:lastModified of the file (lib/audioLibrary.ts audioFileId). */
    file_key: string | null;
    name: string | null;
    duration_s: number | null;
    video_id: string | null;
    sync_points: SyncPoint[];
}

export class ExerciseAudioError extends Error {
    constructor(public reason: 'migration' | 'failed') { super(reason); }
}

const COLUMNS = 'id, exercise_id, source, file_key, name, duration_s, video_id, sync_points';

/** The recording linked to an exercise, or null (none, or the migration isn't applied yet). */
export async function getExerciseAudio(exerciseId: string): Promise<ExerciseAudio | null> {
    const { data, error } = await supabase.from('exercise_audio').select(COLUMNS).eq('exercise_id', exerciseId).maybeSingle();
    if (error) {
        if (isMissingTableError(error)) return null;
        throw error;
    }
    return data ? { ...(data as ExerciseAudio), sync_points: Array.isArray(data.sync_points) ? data.sync_points : [] } : null;
}

export type ExerciseAudioInput = Pick<ExerciseAudio, 'source' | 'file_key' | 'name' | 'duration_s' | 'video_id'>
    & { sync_points?: SyncPoint[] };

/** Links (or relinks) a recording to an exercise. Relinking keeps the sync points unless new ones come. */
export async function saveExerciseAudio(exerciseId: string, input: ExerciseAudioInput): Promise<ExerciseAudio> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new ExerciseAudioError('failed');
    const row: Record<string, unknown> = {
        user_id: user.id, exercise_id: exerciseId, source: input.source, file_key: input.file_key,
        name: input.name?.slice(0, 300) ?? null, duration_s: input.duration_s, video_id: input.video_id,
        updated_at: new Date().toISOString(),
    };
    if (input.sync_points) row.sync_points = input.sync_points;
    const { data, error } = await supabase.from('exercise_audio')
        .upsert(row, { onConflict: 'user_id,exercise_id' }).select(COLUMNS).single();
    if (error) {
        if (isMissingTableError(error)) throw new ExerciseAudioError('migration');
        throw new ExerciseAudioError('failed');
    }
    return { ...(data as ExerciseAudio), sync_points: Array.isArray(data.sync_points) ? data.sync_points : [] };
}

export async function updateSyncPoints(id: string, points: SyncPoint[]): Promise<void> {
    const { error } = await supabase.from('exercise_audio')
        .update({ sync_points: points, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw error;
}

/** Unlinks the recording (the file itself, local or in the account, is not touched). */
export async function removeExerciseAudio(id: string): Promise<void> {
    const { error } = await supabase.from('exercise_audio').delete().eq('id', id);
    if (error) throw error;
}

/** Length of an audio file in seconds, from its metadata (no decoding). */
export function readAudioDuration(file: Blob): Promise<number | null> {
    return new Promise(resolve => {
        const url = URL.createObjectURL(file);
        const el = new Audio();
        const done = (value: number | null) => { URL.revokeObjectURL(url); resolve(value); };
        el.preload = 'metadata';
        el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : null);
        el.onerror = () => done(null);
        el.src = url;
    });
}

/**
 * Links a recording picked in the exercise editor: it is kept in this browser (like any recording)
 * and linked to the exercise. `startS` is where bar 1 starts in the recording (silence or count-in
 * before the song): with it the tab already follows the audio the first time the song opens.
 * Relinking a file keeps the sync points already set, unless a start is given.
 */
export async function attachExerciseAudio(
    exerciseId: string, file: File, startS: number | null, previous?: ExerciseAudio | null,
): Promise<ExerciseAudio> {
    const duration = await readAudioDuration(file);
    if (duration === null) throw new ExerciseAudioError('failed');
    await rememberAudio(file, duration);
    const sync = startS !== null && startS >= 0
        ? [{ bar: 1, time: startS }, ...(previous?.sync_points ?? []).filter(p => p.bar > 1)]
        : undefined;
    return saveExerciseAudio(exerciseId, {
        source: 'file', file_key: audioFileId(file), name: file.name, duration_s: duration, video_id: null,
        ...(sync ? { sync_points: sync } : {}),
    });
}

/**
 * Links a YouTube video to an exercise (exercise editor). Same `startS` as for a file; the
 * title and length are saved by the player once the video loads.
 */
export async function attachExerciseYouTube(
    exerciseId: string, videoId: string, startS: number | null, previous?: ExerciseAudio | null,
): Promise<ExerciseAudio> {
    const sync = startS !== null && startS >= 0
        ? [{ bar: 1, time: startS }, ...(previous?.sync_points ?? []).filter(p => p.bar > 1)]
        : undefined;
    const sameVideo = previous?.source === 'youtube' && previous.video_id === videoId;
    return saveExerciseAudio(exerciseId, {
        source: 'youtube', file_key: null, video_id: videoId,
        name: sameVideo ? previous.name : null, duration_s: sameVideo ? previous.duration_s : null,
        ...(sync ? { sync_points: sync } : {}),
    });
}

/** The song (exercise) a recording is linked to, if any: the same file opened in Training > Repertoire. */
export async function findSongForFile(fileKey: string): Promise<{ exerciseId: string; title: string; hasTab: boolean } | null> {
    const { data, error } = await supabase.from('exercise_audio')
        .select('exercise_id, exercises(title, file_url)').eq('file_key', fileKey).limit(1).maybeSingle();
    if (error || !data) return null;
    type Row = { title?: string; file_url?: string | null };
    const raw = (data as { exercises?: Row | Row[] | null }).exercises;
    const ex = Array.isArray(raw) ? raw[0] : raw;
    return { exerciseId: data.exercise_id as string, title: ex?.title ?? '', hasTab: !!ex?.file_url };
}
