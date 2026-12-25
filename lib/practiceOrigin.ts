// Where the player was opened from, so finishing goes back there (Training, the library, home…)
// instead of always to the routines. Kept per tab; the dashboard layout records every screen.

import type { PracticeMode } from './practiceModes';

const KEY = 'rr.practiceOrigin';

/** Screens with a name of their own on the "Back to…" button (messages: SessionSummary.back). */
const NAMED = ['home', 'training', 'library', 'routines', 'backing-tracks', 'stats', 'theory'] as const;
export type OriginName = typeof NAMED[number] | 'other';
export interface PracticeOrigin { path: string; name: OriginName }

/** The path without its locale: next-intl puts the current one back. */
const withoutLocale = (pathname: string) => pathname.replace(/^\/[a-z]{2}(?=\/|$)/, '') || '/';

const nameOf = (path: string): OriginName => {
    const first = path.split(/[/?]/)[1];
    return NAMED.find(n => n === first) ?? 'other';
};

/** Records the screen on show; the player itself and the welcome screens are not places to go back to. */
export function rememberPracticeOrigin(pathname: string, search = '') {
    const path = withoutLocale(pathname);
    if (/^\/(practice|welcome)(\/|$)/.test(path)) return;
    // Forms that already did their job: back to the list, not to an empty form.
    const form = path.match(/^\/(routines|library)\/(?:plan|new)$/);
    const target = form ? `/${form[1]}` : path + search;
    try { window.sessionStorage.setItem(KEY, target); } catch { /* storage blocked: the default for the mode */ }
}

export function readPracticeOrigin(mode: PracticeMode): PracticeOrigin {
    let path: string | null = null;
    try { path = window.sessionStorage.getItem(KEY); } catch { /* the default below */ }
    // Opened from a link, nothing before it in this tab.
    if (!path) path = mode === 'routine' ? '/routines' : mode === 'library' ? '/library' : mode === 'free' ? '/home' : '/training';
    return { path, name: nameOf(path) };
}
