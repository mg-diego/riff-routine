// The track shown in the score, remembered per exercise in this browser (like the tone or the sheet):
// a song opens on the part last chosen, not on the file's first track (often the vocals).

const KEY = 'rr.scoreTrack';
/** Exercises kept: the oldest choices go first past this. */
const MAX_ENTRIES = 200;

interface SavedTrack { index: number; name: string }
type Store = Record<string, SavedTrack>;

function readStore(): Store {
    try {
        const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Store | null;
        return raw && typeof raw === 'object' ? raw : {};
    } catch { return {}; }
}

/**
 * The remembered track among `tracks` (by position if its name still matches, else by name), or
 * null: none remembered, or the file changed and it isn't there.
 */
export function getScoreTrack(scoreId: string | null, tracks: { name: string }[]): number | null {
    if (!scoreId) return null;
    const saved = readStore()[scoreId];
    if (!saved) return null;
    if (tracks[saved.index]?.name === saved.name) return saved.index;
    const byName = tracks.findIndex(t => t.name === saved.name);
    return byName >= 0 ? byName : null;
}

export function setScoreTrack(scoreId: string | null, index: number, name: string) {
    if (!scoreId) return;
    const store = readStore();
    delete store[scoreId];
    // Insertion order is the age: the newest choice goes last, the oldest are dropped first.
    store[scoreId] = { index, name };
    const ids = Object.keys(store);
    for (const id of ids.slice(0, Math.max(0, ids.length - MAX_ENTRIES))) delete store[id];
    try { window.localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage blocked: this visit only */ }
}
