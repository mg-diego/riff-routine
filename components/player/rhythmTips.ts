// Plain-language timing for tooltips and details (tab marks and the result bar):
// a word for how far off a note was, judged against its own margin, with the
// milliseconds as the detail.

type Translate = (key: string, values?: Record<string, string | number>) => string;

/** Up to this much past the margin (share of the margin) a note is only "a little" early/late. */
const SLIGHT_SHARE = 0.5;
/** From this many margins away it's "very" early/late. */
const FAR_MARGINS = 3;

export const signedMs = (ms: number) => `${ms > 0 ? '+' : ms < 0 ? '−' : '±'}${Math.abs(Math.round(ms))} ms`;

/** "On time · +12 ms", "A little late · +43 ms (6 ms past the margin)", "Very late · +130 ms". */
export function timingTip(t: Translate, offsetMs: number, toleranceMs: number): string {
    const ms = signedMs(offsetMs);
    const off = Math.abs(offsetMs);
    if (off <= toleranceMs) return t('tipHit', { ms });
    const side = offsetMs < 0 ? 'Early' : 'Late';
    const out = Math.max(1, Math.round(off - toleranceMs));
    if (off >= toleranceMs * FAR_MARGINS) return t(`tip${side}Far`, { ms });
    if (off - toleranceMs <= toleranceMs * SLIGHT_SHARE) return t(`tip${side}Slight`, { ms, out });
    return t(`tip${side}`, { ms, out });
}

/** Spread (ms) against the typical margin: very steady, fairly steady or uneven. */
export function spreadText(t: Translate, spreadMs: number, toleranceMs: number): string {
    const ratio = spreadMs / Math.max(1, toleranceMs);
    const key = ratio <= 0.4 ? 'spreadSteady' : ratio <= 0.8 ? 'spreadFair' : 'spreadUneven';
    return t(key, { ms: spreadMs });
}
