/**
 * Links between the practice-room tools, so chords → harmonization → composition read as one
 * path instead of three separate panels:
 *
 *   chords         ?root=C%23&type=m7                       look a chord up
 *   harmonization  ?key=G&scale=aeolian&size=tetrads         open a key
 *   composition    ?key=G&tonality=minor&prog=0:m:4,…&sevenths=1   write in a key (prog: lib/composition)
 *
 * The player reads its mode once on mount, so switching tool is a full navigation (a client
 * push to the same route would keep showing the old panel). Inside a routine the panels hide
 * these links: leaving would abandon the session.
 */
import type { SpecialMode } from './practiceModes';

export function openTool(mode: SpecialMode, params: Record<string, string | number | undefined>) {
    const query = new URLSearchParams({ mode });
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== '') query.set(k, String(v));
    }
    window.location.assign(`${window.location.pathname}?${query.toString()}`);
}

/**
 * The params a tool was opened with. They are removed from the address bar once read, so a
 * reload shows the panel as the user left it instead of applying the link again.
 */
export function takeToolParams(keys: string[]): Record<string, string> {
    const url = new URL(window.location.href);
    const out: Record<string, string> = {};
    for (const k of keys) {
        const v = url.searchParams.get(k);
        if (v === null) continue;
        out[k] = v;
        url.searchParams.delete(k);
    }
    if (Object.keys(out).length) window.history.replaceState(window.history.state, '', url);
    return out;
}

/**
 * For panels that take their initial state from `useSearchParams()` (no flash of the default
 * state): drops the params once mounted, for the same reason as takeToolParams.
 */
export const clearToolParams = (keys: string[]) => { takeToolParams(keys); };
