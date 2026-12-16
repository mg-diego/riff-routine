// A score's sections, as its file marks them (Guitar Pro markers, MusicXML rehearsal marks):
// read-only, for moving around long tabs. Each one starts at its marker's bar and runs up to the
// bar before the next marker (the last one, to the end of the score). Bars before the first
// marker belong to none. Bar numbers are master bar indexes (0-based), the same as
// staff.bars[i] of any track and lib/passScope's bars.

import type { AlphaTabApi, model } from '@coderline/alphatab';

export interface ScoreSection {
    /** The file's text ("Intro", "Verse 2"), else its marker letter ("A"); null when both are empty. */
    name: string | null;
    /** First and last bar, inclusive. */
    from: number;
    to: number;
}

export function scoreSections(score: model.Score | null | undefined): ScoreSection[] {
    const bars = score?.masterBars ?? [];
    const starts = bars.filter(b => b.section);
    return starts.map((bar, i) => {
        const text = bar.section?.text?.trim() || bar.section?.marker?.trim() || null;
        const next = starts[i + 1];
        return { name: text, from: bar.index, to: next ? next.index - 1 : bars.length - 1 };
    });
}

/** Index of the section holding `bar`, or -1 (before the first marker, or no sections). */
export function sectionIndexAt(sections: ScoreSection[], bar: number): number {
    for (let i = sections.length - 1; i >= 0; i--) {
        if (sections[i].from <= bar) return bar <= sections[i].to ? i : -1;
    }
    return -1;
}

/** The bar playing at `tick` (alphaTab's played order, repeats unrolled), or -1 before the MIDI is built. */
export function barAtTick(api: AlphaTabApi, tick: number): number {
    const lookups = api.tickCache?.masterBars;
    if (!lookups?.length) return -1;
    for (const l of lookups) {
        if (tick >= l.start && tick < l.end) return l.masterBar.index;
    }
    return tick >= lookups[lookups.length - 1].end ? lookups[lookups.length - 1].masterBar.index : -1;
}

/**
 * Selecting a section (lib/scoreRhythm's selectBars) puts alphaTab's playback range from its
 * first bar's start to just before its last bar's end. This many ticks of slack at the end
 * cover that gap (alphaTab ends the range 50 ticks early).
 */
const END_SLACK_TICKS = 120;

/**
 * The section `range` is (selected from its chip, or by hand over exactly its bars), or -1.
 * Ticks of a bar inside a repeat are those of its first time through, as alphaTab selects them.
 */
export function sectionForRange(
    api: AlphaTabApi,
    sections: ScoreSection[],
    range: { startTick: number; endTick: number } | null | undefined,
): number {
    const cache = api.tickCache;
    const bars = api.score?.masterBars;
    if (!range || !cache || !bars) return -1;
    return sections.findIndex(s => {
        const first = bars[s.from];
        const last = bars[s.to];
        if (!first || !last) return false;
        const start = cache.getMasterBarStart(first);
        const end = cache.getMasterBarStart(last) + last.calculateDuration();
        return Math.abs(range.startTick - start) <= 1
            && range.endTick <= end && end - range.endTick <= END_SLACK_TICKS;
    });
}

/** The name a section shows: the file's, else its first bar ("bar 12"). */
export function sectionLabel(section: ScoreSection, unnamed: (bar: number) => string): string {
    return section.name ?? unnamed(section.from + 1);
}
