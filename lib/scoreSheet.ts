import { useSyncExternalStore } from 'react';

/**
 * The colour of the sheet the score is drawn on: dark (the app's surface, the default) or
 * light (black on white, for whoever reads better that way or in bright light). Only the
 * score changes, not the app. Kept in this browser, like the zoom; useSyncExternalStore
 * keeps every subscribed component (player, container, sidebar switch) in step.
 */
export type ScoreSheet = 'dark' | 'light';

const KEY = 'rr.scoreSheet';
const listeners = new Set<() => void>();
let cache: ScoreSheet | null = null;

export function getScoreSheet(): ScoreSheet {
    if (cache) return cache;
    try {
        cache = window.localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
    } catch {
        cache = 'dark';
    }
    return cache;
}

export function setScoreSheet(sheet: ScoreSheet) {
    cache = sheet;
    try { window.localStorage.setItem(KEY, sheet); } catch { /* storage blocked: this visit only */ }
    listeners.forEach(l => l());
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
};

export const useScoreSheet = () => useSyncExternalStore(subscribe, getScoreSheet, (): ScoreSheet => 'dark');

/** alphaTab's colours that change with the sheet (display.resources). */
export type SheetColors = {
    mainGlyphColor: string;
    secondaryGlyphColor: string;
    scoreInfoColor: string;
    staffLineColor: string;
    barSeparatorColor: string;
    barNumberColor: string;
};

/**
 * The ink for each sheet. alphaTab paints on a canvas and can't read CSS variables, so the
 * dark ink is resolved from the tokens in globals.css (fallbacks match them). The light ink
 * is alphaTab's own default, with neutral bar numbers instead of its red.
 */
export function sheetColors(sheet: ScoreSheet): SheetColors {
    if (sheet === 'light') {
        return {
            mainGlyphColor: '#000000',
            secondaryGlyphColor: '#00000066',
            scoreInfoColor: '#000000',
            staffLineColor: '#a5a5a5',
            barSeparatorColor: '#222211',
            barNumberColor: '#6f675e',
        };
    }
    const css = getComputedStyle(document.documentElement);
    const token = (name: string, fallback: string) => {
        const value = css.getPropertyValue(name).trim();
        return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
    };
    const text = token('--text', '#f0e8dc');
    const muted = token('--muted', '#b3aa9d');
    const faint = token('--faint', '#948b80');
    return {
        mainGlyphColor: text,
        secondaryGlyphColor: `${text}66`,
        scoreInfoColor: text,
        // Staff lines stay quiet so the notes and fret numbers carry the page
        staffLineColor: `${faint}73`,
        barSeparatorColor: muted,
        barNumberColor: faint,
    };
}
