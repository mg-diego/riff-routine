// Turns an alphaTab score into the short text the tab previews draw (lib/tabPreview.ts). Plain
// JavaScript because scripts/build-catalog.mjs uses it too, to write lib/catalog/previews.json.
//
// One string per bar, beats separated by spaces: "5.6" = fret 5 on string 6 (1 = the highest),
// "5.6+7.5" = a chord, "x.4" = a dead note, "r" = a rest or a tie. "*N" is the beat's length in
// 1/48 of a quarter note, written only when it changes.

const TICKS_PER_UNIT = 20; // alphaTab: 960 ticks per quarter

/** @typedef {{ strings: number, tuning?: number[], bars: string[], total: number }} TabPreview */

const STANDARD = [64, 59, 55, 50, 45, 40];

/**
 * The first `maxBars` bars from where the staff starts playing; null for a staff with no tab
 * (drums, keys) or with no notes.
 * @param {any} staff alphaTab's model.Staff
 * @param {number} [maxBars]
 * @returns {TabPreview | null}
 */
export function previewOfStaff(staff, maxBars = 8) {
    const tuning = [...(staff?.tuning ?? [])];
    if (!tuning.length || staff.isPercussion) return null;
    /** @type {string[]} */
    const bars = staff.bars.map((/** @type {any} */ bar) => {
        let last = 0;
        const beats = [];
        for (const beat of bar.voices[0]?.beats ?? []) {
            if (beat.graceType) continue;
            const notes = beat.notes.filter((/** @type {any} */ n) => !n.isTieDestination && n.string >= 1)
                .map((/** @type {any} */ n) => `${n.isDead ? 'x' : n.fret}.${tuning.length + 1 - n.string}`);
            const units = Math.round(beat.playbackDuration / TICKS_PER_UNIT);
            beats.push((notes.join('+') || 'r') + (units !== last ? `*${units}` : ''));
            last = units;
        }
        return beats.join(' ');
    });
    const first = bars.findIndex(b => b.includes('.'));
    if (first === -1) return null;
    const standard = tuning.length === 6 && tuning.every((n, i) => n === STANDARD[i]);
    return { strings: tuning.length, ...(standard ? {} : { tuning }), bars: bars.slice(first, first + maxBars), total: bars.length };
}
