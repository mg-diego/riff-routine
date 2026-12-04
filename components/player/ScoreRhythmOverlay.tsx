"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { beatsById, pickTrack, selectBars, type BarLevel, type BarStat, type ScoreRhythmView } from '@/lib/scoreRhythm';
import { BAR_LABEL_PX, layoutScoreMarks, marksReserve, type ScoreMark } from '@/lib/scoreRhythmLayout';
import { noteTip } from './rhythmTips';
import { beatProfile, slotOf } from '@/lib/rhythmInsights';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import styles from './ScoreRhythmOverlay.module.css';

const WASH: Record<BarLevel, string> = { good: styles.washGood, fair: styles.washFair, weak: styles.washWeak };

interface ScoreRhythmOverlayProps {
    apiRef: AlphaTabApiRef;
    /** Last scored playback, null to show nothing. */
    view: ScoreRhythmView | null;
}

/**
 * Under each evaluated note of the tab, its tolerance window and a dot where
 * the attack actually landed (inside = on time); missed notes are rings and
 * extra attacks crosses where they fell. Bars played more than once (repeats,
 * loops) stack one row per pass. Every bar is tinted by how it went (green,
 * orange, red) with its score underneath; clicking the score selects the bar
 * to play it again or loop it.
 * Positions come from alphaTab's bounds lookup and are recomputed after every
 * render (resize, zoom). While marks are shown the systems are spaced apart
 * just enough to fit them (alphaTab's system padding), and put back after.
 */
export function ScoreRhythmOverlay({ apiRef, view }: ScoreRhythmOverlayProps) {
    const t = useTranslations('LineInput.result');
    const [layout, setLayout] = useState<{ view: ScoreRhythmView; marks: ScoreMark[] } | null>(null);
    const basePadding = useRef<{ mid: number; last: number } | null>(null);

    // Room under every system for the rows of marks and the bar summaries (stable while a pass is re-scored).
    const reserve = view ? marksReserve(Math.max(1, ...view.bars.map(b => b.plays))) : 0;
    useEffect(() => {
        const api = apiRef.current;
        if (!api) return;
        const display = api.settings.display;
        const base = (basePadding.current ??= { mid: display.systemPaddingBottom, last: display.lastSystemPaddingBottom });
        if (display.systemPaddingBottom === base.mid + reserve && display.lastSystemPaddingBottom === base.last + reserve) return;
        display.systemPaddingBottom = base.mid + reserve;
        display.lastSystemPaddingBottom = base.last + reserve;
        try {
            api.updateSettings();
            api.render();
        } catch { /* api destroyed */ }
    }, [apiRef, reserve]);

    useEffect(() => {
        const api = apiRef.current;
        if (!api || !view) return;
        const track = pickTrack(api.tracks);
        if (!track) return;
        const beats = beatsById(track);

        const place = () => {
            const lookup = api.boundsLookup;
            if (!lookup) return;
            setLayout({ view, marks: layoutScoreMarks(view, beats, lookup) });
        };

        const raf = requestAnimationFrame(place);
        api.postRenderFinished.on(place);
        return () => {
            cancelAnimationFrame(raf);
            try { api.postRenderFinished.off(place); } catch { /* api destroyed */ }
        };
    }, [apiRef, view]);

    // A re-scored pass (sync, strictness) keeps the previous marks until the new ones are placed, a frame later.
    if (!view || !layout) return null;

    const names = t('noteNames').split(',');
    // Positions in the beat that slip every time: their notes are marked on the tab.
    const profile = beatProfile(view.notes);
    const hot = new Map((profile?.slots ?? []).filter(s => s.pattern).map(s => [s.position, s.meanMs]));
    const slotOfMark = (m: Extract<ScoreMark, { kind: 'note' }>) => (profile ? slotOf(profile, m.place) : null);
    const hotOf = (m: Extract<ScoreMark, { kind: 'note' }>) => {
        const slot = hot.size ? slotOfMark(m) : null;
        return slot === null ? undefined : hot.get(slot);
    };
    const tip = (m: Extract<ScoreMark, { kind: 'note' }>) => {
        const what = m.offsetMs === null ? t('tipMissed')
            : noteTip(t, { status: m.status, offsetMs: m.offsetMs, toleranceMs: m.toleranceMs, pitch: m.pitch }, names);
        const lean = hotOf(m);
        const extra = [
            lean !== undefined && t('tipSlot', { n: slotOfMark(m)!, dir: t(lean > 0 ? 'patternLate' : 'patternEarly') }),
            m.pass > 0 && t('tipPass', { n: m.pass + 1 }), !m.required && t('tipOptional'),
        ].filter(Boolean);
        return [what, ...extra].join(' · ');
    };
    const barTip = (b: BarStat) => [
        t('barTip', { bar: b.bar + 1, pct: b.pct, hit: b.hit, notes: b.notes }),
        b.wrong > 0 && t('barTipWrong', { count: b.wrong }),
        b.extra > 0 && t('barTipExtra', { count: b.extra }),
        b.plays > 1 && t('barTipPlays', { count: b.plays }),
        t('barTipSelect'),
    ].filter(Boolean).join(' · ');
    const select = (b: BarStat) => {
        const api = apiRef.current;
        const track = api && pickTrack(api.tracks);
        if (api && track) selectBars(api, track, b.bar, b.bar);
    };

    return (
        <div className={styles.layer}>
            {layout.marks.map((m, i) => {
                switch (m.kind) {
                    case 'note': return (
                        <span key={i} className={cx(styles.note, styles[m.status], hotOf(m) !== undefined && styles.hot)} title={tip(m)} aria-hidden="true"
                            style={{ left: m.x, top: m.y, '--w': `${m.w}px` } as CSSProperties}>
                            <span className={styles.dot} style={{ transform: `translateX(${m.dx}px)` }} />
                        </span>
                    );
                    case 'extra': return (
                        <span key={i} className={styles.extra} title={t('tipExtra')} aria-hidden="true" style={{ left: m.x, top: m.y }} />
                    );
                    default: return (
                        <Fragment key={i}>
                            <span className={cx(styles.wash, WASH[m.stat.level])} aria-hidden="true"
                                style={{ left: m.x, top: m.top, width: m.w, height: m.y - m.top + BAR_LABEL_PX }} />
                            <button type="button" className={cx(styles.bar, styles[m.stat.level])}
                                style={{ left: m.x, top: m.y, width: m.w }} title={barTip(m.stat)} aria-label={barTip(m.stat)}
                                onClick={() => select(m.stat)}>
                                {m.stat.pct} %
                            </button>
                        </Fragment>
                    );
                }
            })}
        </div>
    );
}
