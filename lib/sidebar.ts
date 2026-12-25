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

export function setSidebarCollapsed(collapsed: boolean, inRoom: boolean) {
    if (inRoom && isNarrow()) {
        roomChoice = collapsed;
    } else {
        cache = collapsed;
        try { window.localStorage.setItem(KEY, collapsed ? '1' : '0'); } catch { /* storage blocked: this visit only */ }
    }
    listeners.forEach(l => l());
}

/**
 * The practice room on a tablet or a small laptop: with the full menu, its header doesn't fit in one
 * row next to the controls, so the menu starts folded there. Unfolding it lasts for the visit.
 */
export const NARROW_ROOM_QUERY = '(max-width: 1365px)';
let roomChoice: boolean | null = null;

/** Folded or not: the practice room on a narrow screen has its own default, elsewhere the saved choice. */
export const resolveCollapsed = ({ saved, narrowRoom, choice }: { saved: boolean; narrowRoom: boolean; choice: boolean | null }) =>
    narrowRoom ? choice ?? true : saved;

const isNarrow = () => window.matchMedia(NARROW_ROOM_QUERY).matches;

const subscribe = (l: () => void) => {
    listeners.add(l);
    const query = window.matchMedia(NARROW_ROOM_QUERY);
    query.addEventListener('change', l);
    return () => { listeners.delete(l); query.removeEventListener('change', l); };
};

/** `inRoom`: the practice room is on screen. */
export const useSidebarCollapsed = (inRoom: boolean) => useSyncExternalStore(subscribe,
    () => resolveCollapsed({ saved: getCollapsed(), narrowRoom: inRoom && isNarrow(), choice: roomChoice }), () => false);
