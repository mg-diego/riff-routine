// Plain-language timing for tooltips and details (tab marks and the result bar):
// a word for how far off a note was, judged against its own margin, with the
// milliseconds as the detail.

import { midiNoteName } from '@/lib/noteNames';
import { isSingleTone, type NoteResult } from '@/lib/rhythm';

type Translate = (key: string, values?: Record<string, string | number>) => string;
type Pitch = NonNullable<NoteResult['pitch']>;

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

/**
 * A note's tooltip: wrong pitch ("heard C#5, expected D5", "chord missing G3"),
 * else how its timing went; a chord that passed with a note missing says so.
 */
export function noteTip(
    t: Translate, n: { status: NoteResult['status']; offsetMs: number; toleranceMs: number; pitch?: Pitch }, names: string[],
): string {
    const name = (m: number) => midiNoteName(m, names);
    const ms = signedMs(n.offsetMs);
    const p = n.pitch;
    if (n.status === 'wrong' && p) {
        if (!isSingleTone(p.expected)) return t('tipChordWrong', { missing: p.missing.map(name).join(', '), ms });
        return p.heard !== null
            ? t('tipWrong', { heard: name(p.heard), expected: name(p.expected[0]), ms })
            : t('tipWrongUnknown', { expected: name(p.expected[0]), ms });
    }
    const timing = timingTip(t, n.offsetMs, n.toleranceMs);
    return p?.ok && p.missing.length ? `${timing} · ${t('tipChordPartial', { missing: p.missing.map(name).join(', ') })}` : timing;
}

/** Spread (ms) against the typical margin: very steady, fairly steady or uneven. */
export function spreadText(t: Translate, spreadMs: number, toleranceMs: number): string {
    const ratio = spreadMs / Math.max(1, toleranceMs);
    const key = ratio <= 0.4 ? 'spreadSteady' : ratio <= 0.8 ? 'spreadFair' : 'spreadUneven';
    return t(key, { ms: spreadMs });
}
