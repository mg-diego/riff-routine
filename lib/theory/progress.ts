import { useSyncExternalStore } from 'react';

/**
 * Lesson progress, kept in this browser for now (moving it to Supabase is a
 * later step). useSyncExternalStore keeps SSR and the first client render in
 * sync (empty on the server) and updates every subscribed component.
 */
const KEY = 'riff-routine:theory-progress';

export type Progress = Record<string, { completedAt: string }>;

const EMPTY: Progress = {};
let cache: Progress | null = null;
const listeners = new Set<() => void>();

function read(): Progress {
    if (cache) return cache;
    try {
        cache = JSON.parse(window.localStorage.getItem(KEY) || '{}') as Progress;
    } catch {
        cache = {};
    }
    return cache;
}

export function markLessonComplete(lessonId: string) {
    const next = { ...read(), [lessonId]: { completedAt: new Date().toISOString() } };
    cache = next;
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: in-memory only */ }
    listeners.forEach(l => l());
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
};

export const useTheoryProgress = () => useSyncExternalStore(subscribe, read, () => EMPTY);
