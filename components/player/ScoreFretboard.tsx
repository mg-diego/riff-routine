"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { model, synth } from '@coderline/alphatab';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import { supabase } from '@/lib/supabase';
import { cx } from '@/lib/cx';
import {
    activePositions, buildNeck, noteName, posKey, setScoreFretboardPrefs, stringedStaff,
    useScoreFretboardPrefs, type Neck, type NeckPos,
} from '@/lib/scoreFretboard';
import { isScoreFollowing, onFollowedBeats, type FollowedBeats } from '@/lib/scoreFollow';
import { Neck as NeckView, type NeckDot } from './Neck';
import styles from './ScoreFretboard.module.css';

/**
 * Notes closer together than this (ms) leave no trail: at speed a trail just makes the neck
 * flicker, and only the note sounding now can be followed (16ths from ~85 bpm).
 */
const TRAIL_MIN_GAP_MS = 180;

interface ScoreFretboardProps {
    apiRef: AlphaTabApiRef;
    isLoaded: boolean;
    onClose: () => void;
}

/** The player's lefty preference (profile), so the neck is drawn the way they hold it. */
function useLeftyMode() {
    const [lefty, setLefty] = useState(false);
    useEffect(() => {
        let alive = true;
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const { data } = await supabase.from('profiles').select('lefty_mode').eq('id', user.id).maybeSingle();
            if (alive && data?.lefty_mode) setLefty(true);
        })().catch(() => { /* right-handed neck */ });
        return () => { alive = false; };
    }, []);
    return lefty;
}

const sameSpots = (a: NeckPos[] | undefined, b: NeckPos[]) =>
    !!a && a.length === b.length && a.every((p, i) => posKey(p) === posKey(b[i]));

/**
 * The notes of the score on a guitar neck: the ones sounding now lit (and, in slow passages,
 * the previous one as a ring) while the score plays, over the spots of the current bar or of the whole track,
 * dimmed, so the shape of a lick or scale shows. Following one note at a time is hard at
 * tempo; the shape with the note moving through it is what reads. Paused, a click on a bar
 * of the score shows that bar. Uses the shown track's tuning and capo.
 */
export function ScoreFretboard({ apiRef, isLoaded, onClose }: ScoreFretboardProps) {
    const t = useTranslations('ScoreFretboard');
    const { scope } = useScoreFretboardPrefs();
    const lefty = useLeftyMode();
    const [neck, setNeck] = useState<Neck | null>(null);
    /** What sounds now first, then the beats before it (the trail). */
    const [frames, setFrames] = useState<NeckPos[][]>([]);
    /** Index of the bar the cursor is in. */
    const [bar, setBar] = useState(0);
    const staffRef = useRef<model.Staff | null>(null);
    /** The notes lit now and when they last changed (performance.now), to drop the trail at speed. */
    const liveRef = useRef<NeckPos[] | null>(null);
    const lastChangeRef = useRef(0);

    useEffect(() => {
        const api = apiRef.current;
        if (!api || !isLoaded) return;

        // The track shown in the score (the sidebar's eye changes it; generated scores re-render).
        const sync = () => {
            const staff = stringedStaff(api.tracks[0]);
            if (staff === staffRef.current) return;
            staffRef.current = staff;
            setNeck(staff ? buildNeck(staff) : null);
            setFrames([]);
            liveRef.current = null;
            setBar(0);
        };
        const showBeats = (beats: model.Beat[]) => {
            const staff = staffRef.current;
            if (!staff) return;
            const now = activePositions(staff, beats);
            if (!sameSpots(liveRef.current ?? undefined, now)) {
                const at = performance.now();
                const slow = at - lastChangeRef.current >= TRAIL_MIN_GAP_MS;
                const before = liveRef.current;
                lastChangeRef.current = at;
                liveRef.current = now;
                // Slow passages keep the previous note as a ring, to see where the hand went.
                setFrames(slow && before ? [now, before] : [now]);
            }
            const current = beats.find(b => b.voice.bar.staff === staff);
            if (current) setBar(current.voice.bar.index);
        };
        const onBeats = (e: { activeBeats: model.Beat[] }) => showBeats(e.activeBeats);
        // The song's recording drives the cursor (alphaTab's player paused): its notes come from there.
        const onFollowed = (e: FollowedBeats) => {
            if (e.playing) { showBeats(e.beats); return; }
            // Moved while paused (a click on the tab): nothing lit, the bar is where it landed.
            liveRef.current = null;
            setFrames(prev => (prev.length ? [] : prev));
            const staff = staffRef.current;
            const current = staff && e.beats.find(b => b.voice.bar.staff === staff);
            if (current) setBar(current.voice.bar.index);
        };
        // Stop, a click on the score or a loop jump: what was lit no longer leads here, and the
        // bar is the one the cursor landed in.
        const onPosition = (e: synth.PositionChangedEventArgs) => {
            // Following the recording, every cursor move comes as a seek: onFollowed handles those.
            if (!e.isSeek || isScoreFollowing()) return;
            liveRef.current = null;
            setFrames(prev => (prev.length ? [] : prev));
            const track = api.tracks[0];
            if (!track) return;
            try {
                const found = api.tickCache?.findBeat(new Set([track.index]), e.currentTick);
                if (found) setBar(found.beat.voice.bar.index);
            } catch { /* no MIDI yet */ }
        };

        sync();
        api.renderFinished.on(sync);
        api.activeBeatsChanged.on(onBeats);
        api.playerPositionChanged.on(onPosition);
        const offFollowed = onFollowedBeats(onFollowed);
        return () => {
            offFollowed();
            try {
                api.renderFinished.off(sync);
                api.activeBeatsChanged.off(onBeats);
                api.playerPositionChanged.off(onPosition);
            } catch { /* api destroyed */ }
            staffRef.current = null;
        };
    }, [apiRef, isLoaded]);

    // Lowest string first, as guitarists name a tuning ("D A D G B E").
    const tuningLabel = neck ? [...neck.tuning].reverse().map(m => noteName(m)).join(' ') : '';

    return (
        <section className={styles.panel} aria-label={t('title')}>
            <header className={styles.header}>
                <h2 className={styles.title}>{t('title')}</h2>
                {neck && (
                    <span className={styles.meta}>
                        {tuningLabel}
                        {neck.capo > 0 && <> · {t('capo', { fret: neck.capo })}</>}
                        {scope === 'bar' && <> · {t('bar', { n: bar + 1 })}</>}
                    </span>
                )}
                <div className={styles.actions}>
                    <div className={styles.segmented} role="group" aria-label={t('scopeLabel')}>
                        {(['bar', 'all'] as const).map(option => (
                            <button
                                key={option}
                                type="button"
                                className={cx(styles.segment, scope === option && styles.segmentOn)}
                                aria-pressed={scope === option}
                                onClick={() => setScoreFretboardPrefs({ scope: option })}
                                disabled={!neck}
                                title={t(option === 'bar' ? 'scopeBarHint' : 'scopeAllHint')}
                            >
                                {t(option === 'bar' ? 'scopeBar' : 'scopeAll')}
                            </button>
                        ))}
                    </div>
                    <button type="button" className={styles.close} onClick={onClose} aria-label={t('close')} title={t('close')}>
                        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" aria-hidden="true">
                            <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            </header>

            {!isLoaded ? (
                <p className={styles.empty}>{t('loading')}</p>
            ) : !neck ? (
                <p className={styles.empty}>{t('noTab')}</p>
            ) : (
                <NeckView
                    size="compact"
                    tuning={neck.tuning}
                    capo={neck.capo}
                    frets={Math.min(24, Math.max(12, neck.maxFret + 1))}
                    dots={scoreDots(scope === 'all' ? neck.all : neck.byBar.get(bar) ?? [], frames)}
                    lefty={lefty}
                />
            )}
        </section>
    );
}

/** One dot per spot: the freshest state wins (live over trail over the dimmed shape). */
function scoreDots(shape: NeckPos[], frames: NeckPos[][]): NeckDot[] {
    const dots = new Map<string, NeckDot>();
    const dot = (pos: NeckPos, variant: NeckDot['variant']): NeckDot =>
        ({ row: pos.row, fret: pos.fret, label: pos.dead ? '✕' : pos.note, variant });
    for (const pos of shape) dots.set(posKey(pos), dot(pos, 'map'));
    for (let i = frames.length - 1; i >= 0; i--) {
        const variant = i === 0 ? 'live' : 'trail';
        for (const pos of frames[i]) dots.set(posKey(pos), dot(pos, variant));
    }
    return [...dots.values()];
}
