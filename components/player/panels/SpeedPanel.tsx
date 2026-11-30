"use client";

import { useEffect, useRef, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import {
    LICK_KINDS, SPEED_SUBDIVISIONS, buildLickTex, findSubdivision, newLickSeed,
    type LickKind,
} from '@/lib/speedLicks';
import { cx } from '@/lib/cx';
import styles from './SpeedPanel.module.css';

export { DEFAULT_SPEED_PER_BEAT } from '@/lib/speedLicks';

/** Tempo range the header metronome accepts: equivalences outside it can't be set. */
const METRONOME_MIN = 30;
const METRONOME_MAX = 240;
const FALLBACK_BPM = 100;

interface SpeedPanelProps {
    apiRef: AlphaTabApiRef;
    /** The alphaTab instance exists, so a lick can be loaded into it. */
    isApiReady: boolean;
    /** A lick is rendered and ready to play. */
    isLoaded: boolean;
    isPlaying: boolean;
    /** Tempo of the player's metronome (it also drives the score playback). */
    metronomeBpm?: number | null;
    /** What the player plays per beat; with the line input on, metronome runs are evaluated against it. */
    perBeat: number;
    onPerBeatChange: (perBeat: number) => void;
}

export function SpeedPanel({ apiRef, isApiReady, isLoaded, isPlaying, metronomeBpm = null, perBeat, onPerBeatChange }: SpeedPanelProps) {
    const t = useTranslations('SpeedPanel');
    const format = useFormatter();
    const [kind, setKind] = useState<LickKind>('chromatic');
    const [seed, setSeed] = useState(newLickSeed);

    const bpm = metronomeBpm && metronomeBpm > 0 ? metronomeBpm : FALLBACK_BPM;
    const current = findSubdivision(perBeat);
    const notesPerSecond = (bpm * current.value) / 60;
    const scoreTitle = t('title');

    // The score's written tempo is the metronome's at render time; later tempo changes
    // only change the playback speed (header BPM), so they don't reload the lick.
    const bpmRef = useRef(bpm);
    useEffect(() => { bpmRef.current = bpm; }, [bpm]);

    // Render the lick into the score whenever its shape or subdivision changes.
    useEffect(() => {
        const api = apiRef.current;
        if (!isApiReady || !api) return;
        try { api.stop(); } catch { /* player not ready yet */ }
        api.tex(buildLickTex({ kind, perBeat: current.value, seed, tempo: bpmRef.current, title: scoreTitle }));
    }, [kind, current.value, seed, isApiReady, apiRef, scoreTitle]);

    const chooseKind = (next: LickKind) => {
        setKind(next);
        setSeed(newLickSeed());
    };

    const togglePlay = () => {
        try { apiRef.current?.playPause(); } catch { /* player not ready yet */ }
    };

    return (
        <section className={styles.panel}>
            {/* Left: what to play */}
            <div className={styles.choose}>
                <header>
                    <h3 className={styles.title}>{t('title')}</h3>
                    <p className={styles.description}>{t('description')}</p>
                </header>

                <div className={styles.group}>
                    <span className={styles.groupLabel} id="speed-per-beat">{t('perBeat')}</span>
                    <div className={styles.chips} role="radiogroup" aria-labelledby="speed-per-beat">
                        {SPEED_SUBDIVISIONS.map(sub => (
                            <button
                                key={sub.value}
                                role="radio"
                                aria-checked={sub.value === current.value}
                                onClick={() => onPerBeatChange(sub.value)}
                                className={cx(styles.chip, sub.value === current.value && styles.chipActive)}
                            >
                                <span className={styles.chipNum}>{sub.value}</span>
                                {t(`sub.${sub.key}`)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className={styles.group}>
                    <span className={styles.groupLabel} id="speed-lick">{t('lick')}</span>
                    <div className={styles.chips} role="radiogroup" aria-labelledby="speed-lick">
                        {LICK_KINDS.map(k => (
                            <button
                                key={k}
                                role="radio"
                                aria-checked={k === kind}
                                onClick={() => chooseKind(k)}
                                className={cx(styles.chip, styles.chipPlain, k === kind && styles.chipActive)}
                            >
                                {t(`kinds.${k}`)}
                            </button>
                        ))}
                    </div>
                    <p className={styles.hint}>{t(`kindHints.${kind}`)}</p>
                </div>
            </div>

            {/* Right: how fast that is, and the same speed in other figures */}
            <div className={styles.play}>
                <div className={styles.stat}>
                    <span className={styles.groupLabel}>{t('speedLabel')}</span>
                    <div className={styles.statValue}>
                        <span className={styles.statNumber}>
                            {format.number(notesPerSecond, { maximumFractionDigits: 1 })}
                        </span>
                        <span className={styles.statUnit}>{t('notesPerSecond')}</span>
                    </div>
                    <span className={styles.statDetail}>
                        {t('speedDetail', { bpm, sub: t(`sub.${current.key}`).toLowerCase() })}
                    </span>
                </div>

                <div className={styles.group}>
                    <span className={styles.groupLabel}>{t('equivalences')}</span>
                    <ul className={styles.equivalences}>
                        {SPEED_SUBDIVISIONS.map(sub => {
                            const eqBpm = Math.round((bpm * current.value) / sub.value);
                            const isCurrent = sub.value === current.value;
                            const inRange = eqBpm >= METRONOME_MIN && eqBpm <= METRONOME_MAX;
                            const label = t(`sub.${sub.key}`);
                            return (
                                <li
                                    key={sub.value}
                                    className={cx(styles.eq, isCurrent && styles.eqCurrent, !inRange && styles.eqOut)}
                                    title={inRange
                                        ? t('equivalenceTitle', { bpm: eqBpm, sub: label.toLowerCase() })
                                        : t('outOfRange')}
                                >
                                    <span className={styles.eqLabel}>{label}</span>
                                    <span className={styles.eqBpm}>
                                        {eqBpm}<span className={styles.eqUnit}>BPM</span>
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <div className={styles.actions}>
                    <button onClick={togglePlay} disabled={!isLoaded} className={styles.playButton}>
                        {isPlaying ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <rect x="6" y="5" width="4" height="14" rx="1" />
                                <rect x="14" y="5" width="4" height="14" rx="1" />
                            </svg>
                        ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" />
                            </svg>
                        )}
                        {isPlaying ? t('pause') : isLoaded ? t('play') : t('loading')}
                    </button>
                    <button onClick={() => setSeed(newLickSeed())} className={styles.secondaryButton}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                            <polyline points="21 3 21 9 15 9" />
                        </svg>
                        {t('newLick')}
                    </button>
                </div>
                <p className={styles.hint}>{t('evalHint', { count: current.value })}</p>
            </div>
        </section>
    );
}
