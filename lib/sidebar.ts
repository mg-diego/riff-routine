import { useSyncExternalStore } from 'react';

/**
 * Whether the desktop sidebar is folded into an icon rail, for whoever wants the width back
 * (the score in the practice room, mostly). Kept in this browser, like the score sheet.
 */
const KEY = 'rr_sidebar_collapsed';
const listeners = new Set<() => void>();
let cache: boolean | null = null;

function getCollapsed(): boolean {
    if (cache !== null) return cache;
    try {
        cache = window.localStorage.getItem(KEY) === '1';
    } catch {
        cache = false;
    }
    return cache;
}

export function setSidebarCollapsed(collapsed: boolean) {
    cache = collapsed;
    try { window.localStorage.setItem(KEY, collapsed ? '1' : '0'); } catch { /* storage blocked: this visit only */ }
    listeners.forEach(l => l());
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
};

export const useSidebarCollapsed = () => useSyncExternalStore(subscribe, getCollapsed, () => false);
