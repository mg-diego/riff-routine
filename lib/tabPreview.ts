// A few bars of an exercise's tab, to recognise it at a glance (home, exercise page). Catalog
// scores come ready from the build (lib/catalog/previews.json); the user's own Guitar Pro files
// are read once in the browser and kept in localStorage. The text format is in tabNotes.mjs.

import { ALPHATAB_SCRIPT_URL } from '@/lib/constants';
import { isCoverUrl } from '@/lib/covers';
import { isCatalog } from '@/lib/library';
import { getScoreTrack } from '@/lib/scoreTrack';
import type { Exercise } from '@/lib/types';
import { previewOfStaff } from './tabNotes.mjs';

export interface TabPreview {
    /** Strings of the instrument (6 unless the file says otherwise). */
    strings: number;
    /** Open strings as MIDI notes, highest first; missing = standard guitar tuning. */
    tuning?: number[];
    bars: string[];
    /** Bars of the whole score. */
    total: number;
}

export interface TabBeat {
    /** Empty for a rest. */
    notes: { string: number; fret: string }[];
    /** Length in quarter notes. */
    quarters: number;
}

export type PreviewSource = Pick<Exercise, 'id' | 'user_id' | 'kind' | 'slug' | 'file_url' | 'file_type'>;

export function parseBar(bar: string): TabBeat[] {
    let units = 48;
    return bar.split(' ').filter(Boolean).map(token => {
        const [body, length] = token.split('*');
        if (length) units = Number(length);
        const notes = body === 'r' ? [] : body.split('+').map(n => {
            const dot = n.lastIndexOf('.');
            return { fret: n.slice(0, dot), string: Number(n.slice(dot + 1)) };
        });
        return { notes, quarters: units / 48 };
    });
}

/** Bars grouped in rows of at most `maxBeats` beats (a longer bar has a row of its own). */
export function sheetRows(bars: TabBeat[][], maxBeats: number, maxRows: number): TabBeat[][][] {
    const rows: TabBeat[][][] = [];
    let count = Infinity;
    for (const bar of bars) {
        if (count + bar.length > maxBeats) {
            if (rows.length === maxRows) break;
            rows.push([]);
            count = 0;
        }
        rows[rows.length - 1].push(bar);
        count += bar.length;
    }
    return rows;
}

/** What identifies an exercise in a picture: the album cover first, then its tab, then its area's glyph. */
export function exerciseArt(coverUrl: string | null | undefined, hasTab: boolean): 'cover' | 'tab' | 'glyph' {
    return isCoverUrl(coverUrl) ? 'cover' : hasTab ? 'tab' : 'glyph';
}

const OPEN_STRINGS = [64, 59, 55, 50, 45, 40];

/** The notes as MIDI numbers with their start and length in seconds, to hear the preview. */
export function previewNotes(preview: Pick<TabPreview, 'tuning'>, bars: TabBeat[][], bpm: number): { midi: number; at: number; length: number }[] {
    const open = preview.tuning ?? OPEN_STRINGS;
    const spq = 60 / bpm;
    let at = 0;
    return bars.flat().flatMap(beat => {
        const start = at;
        at += beat.quarters * spq;
        return beat.notes.filter(n => n.fret !== 'x' && open[n.string - 1] !== undefined)
            .map(n => ({ midi: open[n.string - 1] + Number(n.fret), at: start, length: beat.quarters * spq }));
    });
}

// ── Loading ──────────────────────────────────────────────────────────────────

const KEY = 'rr_tab_previews';
/** Files kept: the oldest go first past this. */
const MAX_ENTRIES = 60;
/** null = read, but nothing to show (drums only, empty). */
type Store = Record<string, TabPreview | null>;

function readStore(): Store {
    try {
        const raw = JSON.parse(localStorage.getItem(KEY) || 'null') as Store | null;
        return raw && typeof raw === 'object' ? raw : {};
    } catch { return {}; }
}

function store(url: string, preview: TabPreview | null) {
    try {
        const entries = Object.entries(readStore()).filter(([u]) => u !== url);
        localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...entries, [url, preview]].slice(-MAX_ENTRIES))));
    } catch { /* storage blocked: read again next time */ }
}

type AlphaTab = typeof import('@coderline/alphatab');
type Score = import('@coderline/alphatab').model.Score;
const alphaTabGlobal = () => (window as unknown as { alphaTab?: AlphaTab }).alphaTab;
let script: Promise<AlphaTab> | null = null;

/** alphaTab from the CDN, as in the player (the npm package only provides types). */
function loadAlphaTab(): Promise<AlphaTab> {
    const ready = alphaTabGlobal();
    if (ready) return Promise.resolve(ready);
    script ??= new Promise<AlphaTab>((resolve, reject) => {
        const el = document.createElement('script');
        el.src = ALPHATAB_SCRIPT_URL;
        el.onload = () => { const at = alphaTabGlobal(); if (at) resolve(at); else reject(new Error('alphaTab')); };
        el.onerror = () => { script = null; reject(new Error('alphaTab')); };
        document.head.appendChild(el);
    });
    return script;
}

/** Files are read one at a time: a library full of own scores must not freeze the page. */
let queue: Promise<unknown> = Promise.resolve();

async function readFile(ex: PreviewSource, url: string): Promise<TabPreview | null> {
    const [at, res] = await Promise.all([loadAlphaTab(), fetch(url)]);
    if (!res.ok) throw new Error(`score ${res.status}`);
    const score = at.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(await res.arrayBuffer()), new at.Settings());
    return previewOfScore(score, getScoreTrack(ex.id, score.tracks));
}

/** The part they chose in the player, else the first one with a tab. */
function previewOfScore(score: Score, chosen: number | null): TabPreview | null {
    const tracks = chosen === null ? score.tracks : [score.tracks[chosen], ...score.tracks];
    for (const track of tracks) {
        const preview = previewOfStaff(track.staves[0]);
        if (preview) return preview;
    }
    return null;
}

export interface ScoreFileInfo {
    title: string;
    artist: string;
    tempo: number | null;
    preview: TabPreview | null;
}

/** What a Guitar Pro file on this computer says about itself, before uploading it. Throws if it can't be read. */
export async function readScoreFile(file: Blob): Promise<ScoreFileInfo> {
    const [at, bytes] = await Promise.all([loadAlphaTab(), file.arrayBuffer()]);
    const score = at.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes), new at.Settings());
    return {
        title: score.title.trim(), artist: score.artist.trim(),
        tempo: score.tempo > 0 ? Math.round(score.tempo) : null,
        preview: previewOfScore(score, null),
    };
}

const pending = new Map<string, Promise<TabPreview | null>>();

/** The preview of an exercise's score, or null when it has none (tools, PDFs, unreadable files). */
export async function loadTabPreview(ex: PreviewSource): Promise<TabPreview | null> {
    if (ex.kind === 'tool') return null;
    if (isCatalog(ex) && ex.slug) {
        const previews = (await import('@/lib/catalog/previews.json')).default as Record<string, TabPreview>;
        if (previews[ex.slug]) return previews[ex.slug];
    }
    const url = ex.file_url;
    if (!url || ex.file_type === 'pdf') return null;
    const kept = readStore()[url];
    if (kept !== undefined) return kept;
    let job = pending.get(url);
    if (!job) {
        job = queue.then(() => readFile(ex, url))
            .then(p => { store(url, p); return p; })
            .catch(() => null) // network or a file alphaTab can't read: tried again on the next visit
            .finally(() => pending.delete(url));
        pending.set(url, job);
        queue = job;
    }
    return job;
}
