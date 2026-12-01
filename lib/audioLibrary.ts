// Recordings for "practise over the recording", kept only in this browser (IndexedDB):
// nothing is uploaded. Each file keeps its own practice state (speed, pitch, loop,
// markers), so reopening a song puts you back where you were.
// Every call fails soft: in a private window or with storage blocked the player still
// works, it just doesn't remember.

import type { ChannelMode } from '@/lib/stretchWorklet';

const DB_NAME = 'riff-routine-audio';
const STORE = 'files';
/** Most recent files kept; older ones are dropped. */
export const MAX_RECENT = 12;

export interface AudioMarker {
    /** Seconds into the song. */
    t: number;
    name: string;
}

export interface AudioPracticeState {
    /** Percent of the original speed. */
    speedPct: number;
    semitones: number;
    cents: number;
    loop: { on: boolean; a: number; b: number } | null;
    gap: number;
    channelMode: ChannelMode;
    markers: AudioMarker[];
    /** Where playback was left (seconds). */
    position: number;
}

export interface StoredAudioMeta {
    id: string;
    name: string;
    size: number;
    duration: number | null;
    openedAt: number;
}

interface StoredAudio extends StoredAudioMeta {
    type: string;
    blob: Blob;
    state: AudioPracticeState | null;
}

/** Same file picked again = same id (name, size and modification date). */
export const audioFileId = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    const db = await openDb();
    try {
        return await new Promise<T | undefined>((resolve, reject) => {
            const tx = db.transaction(STORE, mode);
            const req = run(tx.objectStore(STORE));
            let result: T | undefined;
            if (req) req.onsuccess = () => { result = req.result; };
            tx.oncomplete = () => resolve(result);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
    } finally {
        db.close();
    }
}

const getAll = () => withStore<StoredAudio[]>('readonly', s => s.getAll() as IDBRequest<StoredAudio[]>);

/** Recent files, most recently opened first (metadata only). */
export async function listRecentAudio(): Promise<StoredAudioMeta[]> {
    try {
        const all = (await getAll()) ?? [];
        return all.sort((a, b) => b.openedAt - a.openedAt)
            .map(({ id, name, size, duration, openedAt }) => ({ id, name, size, duration, openedAt }));
    } catch {
        return [];
    }
}

/** Saves a picked file (keeping its state if it was there before) and drops the oldest beyond MAX_RECENT. */
export async function rememberAudio(file: File, duration: number): Promise<AudioPracticeState | null> {
    try {
        const id = audioFileId(file);
        const previous = await withStore<StoredAudio>('readonly', s => s.get(id) as IDBRequest<StoredAudio>);
        const row: StoredAudio = {
            id, name: file.name, size: file.size, type: file.type, duration,
            openedAt: Date.now(), blob: file, state: previous?.state ?? null,
        };
        await withStore('readwrite', s => { s.put(row); });
        const all = ((await getAll()) ?? []).sort((a, b) => b.openedAt - a.openedAt);
        const extra = all.slice(MAX_RECENT);
        if (extra.length) await withStore('readwrite', s => { extra.forEach(r => s.delete(r.id)); });
        return row.state;
    } catch {
        return null;
    }
}

/** A recent file as a File again, with its saved state; marks it as opened now. */
export async function openRecentAudio(id: string): Promise<{ file: File; state: AudioPracticeState | null } | null> {
    try {
        const row = await withStore<StoredAudio>('readonly', s => s.get(id) as IDBRequest<StoredAudio>);
        if (!row) return null;
        row.openedAt = Date.now();
        await withStore('readwrite', s => { s.put(row); });
        // The id ends with the modification date (the name itself may contain ':').
        const modified = Number(row.id.slice(row.id.lastIndexOf(':') + 1)) || 0;
        return { file: new File([row.blob], row.name, { type: row.type, lastModified: modified }), state: row.state };
    } catch {
        return null;
    }
}

export async function saveAudioState(id: string, state: AudioPracticeState): Promise<void> {
    try {
        const row = await withStore<StoredAudio>('readonly', s => s.get(id) as IDBRequest<StoredAudio>);
        if (!row) return;
        row.state = state;
        await withStore('readwrite', s => { s.put(row); });
    } catch {
        /* not remembered */
    }
}

export async function forgetAudio(id: string): Promise<void> {
    try {
        await withStore('readwrite', s => { s.delete(id); });
    } catch {
        /* nothing to do */
    }
}
