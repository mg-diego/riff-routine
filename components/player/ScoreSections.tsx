"use client";

import { useEffect, useState, type RefObject } from 'react';
import type { AlphaTabApi, synth } from '@coderline/alphatab';
import { useTranslations } from 'next-intl';
import { barAtTick, scoreSections, sectionForRange, sectionIndexAt, sectionLabel, type ScoreSection } from '@/lib/scoreSections';
import { pickTrack, scrollToBar, selectBars } from '@/lib/scoreRhythm';
import { cx } from '@/lib/cx';
import { emitScoreJump } from '@/lib/scoreFollow';
import styles from './ScoreSections.module.css';

interface Props {
    apiRef: RefObject<AlphaTabApi | null>;
    isLoaded: boolean;
}

/**
 * The score's sections (its file's markers) as a row of chips above it, to move around long tabs.
 * A click on a chip moves the cursor to its section's start; a double click selects the section as
 * the playback range (as Shift+click would), so Play plays it and Loop repeats it. With the song's
 * recording, its sync takes the recording there too (hooks/useSongSync.ts listens to both). The
 * chip under the cursor is marked as it plays.
 * Nothing shows when the file has no markers.
 */
export function ScoreSections({ apiRef, isLoaded }: Props) {
    const t = useTranslations('ScoreSections');
    const [sections, setSections] = useState<ScoreSection[]>([]);
    /** Section under the cursor (-1: none). */
    const [current, setCurrent] = useState(-1);
    /** Section that is the playback range now (-1: none, or a range of other bars). */
    const [selected, setSelected] = useState(-1);

    useEffect(() => {
        const api = apiRef.current;
        if (!api || !isLoaded) return;
        let list: ScoreSection[] = [];
        const read = () => {
            list = scoreSections(api.score);
            setSections(list);
            setCurrent(list.length ? 0 : -1);
            setSelected(-1);
        };
        // The cursor's bar, while playing or after a seek (also when the recording drives it).
        const onPosition = (e: synth.PositionChangedEventArgs) => {
            if (!list.length) return;
            const bar = barAtTick(api, e.currentTick);
            if (bar >= 0) setCurrent(sectionIndexAt(list, bar));
        };
        const onRange = (e: { playbackRange: { startTick: number; endTick: number } | null }) => {
            setSelected(sectionForRange(api, list, e.playbackRange));
        };
        read();
        // A score generated in place (alphaTex) loads without isLoaded going false.
        api.scoreLoaded.on(read);
        api.playerPositionChanged.on(onPosition);
        api.playbackRangeChanged.on(onRange);
        return () => {
            try {
                api.scoreLoaded.off(read);
                api.playerPositionChanged.off(onPosition);
                api.playbackRangeChanged.off(onRange);
            } catch { /* api destroyed */ }
            setSections([]);
        };
    }, [apiRef, isLoaded]);

    if (!sections.length) return null;

    /** Moves the cursor to the section's first bar, without selecting it. */
    const jump = (i: number) => {
        const api = apiRef.current;
        const section = sections[i];
        const first = api?.score?.masterBars[section?.from ?? -1];
        const cache = api?.tickCache;
        if (!api || !first || !cache) return;
        try {
            const tick = cache.getMasterBarStart(first);
            // A selection elsewhere would pull playback back to it: it goes (it stays if the section is inside it).
            const range = api.playbackRange;
            if (range && (tick < range.startTick || tick >= range.endTick)) {
                api.clearPlaybackRangeHighlight();
                api.playbackRange = null;
            }
            api.tickPosition = tick;
            scrollToBar(api, first.index);
            emitScoreJump(tick);
        } catch { /* MIDI not built yet */ }
    };

    /** Selects the section as the playback range; the selected one again, back to the whole score. */
    const select = (i: number) => {
        const api = apiRef.current;
        const section = sections[i];
        if (!api || !section) return;
        try {
            // The chosen section again: back to the whole score.
            if (i === selected) {
                api.clearPlaybackRangeHighlight();
                api.playbackRange = null;
                setSelected(-1);
                return;
            }
            const track = pickTrack(api.tracks) ?? api.tracks[0];
            if (track) selectBars(api, track, section.from, section.to);
        } catch { /* MIDI not built yet */ }
    };

    const unnamed = (bar: number) => t('unnamed', { bar });
    const bars = (s: ScoreSection) => (s.from === s.to ? t('bar', { bar: s.from + 1 }) : t('bars', { from: s.from + 1, to: s.to + 1 }));

    return (
        <nav className={styles.row} aria-label={t('label')}>
            <div className={styles.chips}>
                {sections.map((s, i) => (
                    <button
                        key={s.from}
                        type="button"
                        className={cx(styles.chip, i === selected && styles.selected, i === current && styles.current)}
                        // As wide as its bars, roughly: a 16-bar solo reads longer than a 2-bar break.
                        style={{ flexGrow: s.to - s.from + 1 }}
                        aria-pressed={i === selected}
                        aria-current={i === current ? 'location' : undefined}
                        title={i === selected ? t('clearHint', { bars: bars(s) }) : t('selectHint', { bars: bars(s) })}
                        // One click goes there, a double click selects it (its first click has already
                        // gone there). From the keyboard: Enter goes, Shift+Enter selects.
                        onClick={e => {
                            if (e.detail === 2 || (e.detail === 0 && e.shiftKey)) select(i);
                            else if (e.detail <= 1) jump(i);
                        }}
                    >
                        <span className={styles.dot} aria-hidden="true" />
                        {sectionLabel(s, unnamed)}
                    </button>
                ))}
            </div>
        </nav>
    );
}
