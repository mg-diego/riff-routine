"use client";

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import styles from './RhythmPanel.module.css';
import { cx } from '@/lib/cx';

interface RhythmPanelProps {
    apiRef: AlphaTabApiRef;
    /** The alphaTab instance exists, so a pattern can be loaded into it. */
    isApiReady: boolean;
    /** A pattern is rendered and ready to play. */
    isLoaded: boolean;
    isPlaying: boolean;
}

type Mode = 'random' | 'manual';
type Level = 1 | 2 | 3 | 4 | 5;

/** A bar of the sequence: either a fixed subdivision (`kind`) or a generated mixed bar (`customTex`). */
interface SequenceMeasure {
    uid: string;
    kind: number;
    level?: Level;
    customTex?: string;
}

const LEVELS: Level[] = [1, 2, 3, 4, 5];
const BARS_PER_PATTERN = 4;
const SCORE_TEMPO = 80;

const SUBDIVISIONS: { id: number; key: string; note: string; tuplet?: number }[] = [
    { id: 4, key: 'negras', note: '♩' },
    { id: 8, key: 'corcheas', note: '♫' },
    { id: 12, key: 'tresillos', note: '♫', tuplet: 3 },
    { id: 16, key: 'semicorcheas', note: '♬' },
    { id: 20, key: 'quincillo', note: '♬', tuplet: 5 },
    { id: 24, key: 'seisillo', note: '♬', tuplet: 6 },
    { id: 28, key: 'septillo', note: '♬', tuplet: 7 },
    { id: 36, key: 'nonillo', note: '♬', tuplet: 9 },
];

/** alphaTex for one bar of each fixed subdivision (4 beats of 0.6 hits). */
const SUBDIVISION_TEX: Record<number, string> = {
    4: ':4 0.6 0.6 0.6 0.6',
    8: ':8 0.6 0.6 0.6 0.6 0.6 0.6 0.6 0.6',
    12: Array(4).fill(':8 {tu 3} 0.6 0.6 0.6').join(' '),
    16: ':16 ' + Array(16).fill('0.6').join(' '),
    20: Array(4).fill(':16 {tu 5} 0.6 0.6 0.6 0.6 0.6').join(' '),
    24: Array(4).fill(':16 {tu 6} 0.6 0.6 0.6 0.6 0.6 0.6').join(' '),
    28: Array(4).fill(':16 {tu 7} 0.6 0.6 0.6 0.6 0.6 0.6 0.6').join(' '),
    36: Array(4).fill(':32 {tu 9} 0.6 0.6 0.6 0.6 0.6 0.6 0.6 0.6 0.6').join(' '),
};

/** One-beat cells the random generator draws from, per level (level 1 uses whole subdivisions). */
const BEAT_POOLS: Record<Exclude<Level, 1>, string[]> = {
    2: [':4 0.6', ':8 0.6 0.6', ':16 0.6 0.6 0.6 0.6'],
    3: [':4 0.6', ':4 r', ':8 0.6 0.6', ':8 0.6 r', ':8 {tu 3} 0.6 0.6 0.6'],
    4: [
        '0.6.8 0.6.16 0.6.16',
        '0.6.16 0.6.16 0.6.8',
        '0.6.16 0.6.8 0.6.16',
        '0.6.8 r.8',
        'r.8 0.6.8',
        '0.6.16 0.6.16 r.8',
        'r.8 0.6.16 0.6.16',
        ':16 0.6 0.6 0.6 0.6',
    ],
    5: [
        ':16 {tu 5} 0.6 0.6 0.6 0.6 0.6',
        ':16 {tu 7} 0.6 0.6 0.6 0.6 0.6 0.6 0.6',
        ':32 {tu 9} 0.6 0.6 0.6 0.6 0.6 0.6 0.6 0.6 0.6',
        ':16 r 0.6 0.6 r',
    ],
};

const pick = <T,>(pool: T[]): T => pool[Math.floor(Math.random() * pool.length)];
const newUid = () => `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function generatePattern(level: Level): SequenceMeasure[] {
    return Array.from({ length: BARS_PER_PATTERN }, () => {
        if (level === 1) return { uid: newUid(), kind: pick([4, 8, 16]) };
        const pool = BEAT_POOLS[level];
        const customTex = Array.from({ length: 4 }, () => pick(pool)).join(' ');
        return { uid: newUid(), kind: 0, level, customTex };
    });
}

const TupletIcon = ({ note, num }: { note: string; num?: number }) => (
    <span className={styles.tuplet} aria-hidden="true">
        {num && (
            <span className={styles.tupletBracket}>
                <span className={styles.bracketLeft} />
                <span className={styles.bracketNum}>{num}</span>
                <span className={styles.bracketRight} />
            </span>
        )}
        <span className={styles.tupletNote}>{note}</span>
    </span>
);

export function RhythmPanel({ apiRef, isApiReady, isLoaded, isPlaying }: RhythmPanelProps) {
    const t = useTranslations('RhythmPanel');
    const [mode, setMode] = useState<Mode>('random');
    const [level, setLevel] = useState<Level>(1);
    // Start with a ready-to-play pattern so the score is never blank on arrival
    // (the panel only mounts client-side, after the player context is ready).
    const [sequence, setSequence] = useState<SequenceMeasure[]>(() => generatePattern(1));
    const scoreTitle = t('title').replace(/"/g, "'");

    // Render the sequence into the score whenever it changes.
    useEffect(() => {
        const api = apiRef.current;
        if (!isApiReady || !api) return;

        const bars = sequence.length > 0
            ? sequence.map(m => m.customTex ?? SUBDIVISION_TEX[m.kind] ?? '')
            : [':1 r'];
        try { api.stop(); } catch { /* player not ready yet */ }
        api.tex(`\\title "${scoreTitle}"\n\\tempo ${SCORE_TEMPO}\n.\n${bars.join(' | ')}`);
    }, [sequence, isApiReady, apiRef, scoreTitle]);

    const chooseLevel = (lvl: Level) => {
        setLevel(lvl);
        setSequence(generatePattern(lvl));
    };

    const addMeasure = (kind: number) => {
        setSequence(prev => [...prev, { uid: newUid(), kind }]);
    };

    const removeMeasure = (uid: string) => {
        setSequence(prev => prev.filter(m => m.uid !== uid));
    };

    const togglePlay = () => {
        try { apiRef.current?.playPause(); } catch { /* player not ready yet */ }
    };

    const canPlay = isLoaded && sequence.length > 0;

    return (
        <section className={styles.panel}>
            {/* Left: choose the pattern */}
            <div className={styles.choose}>
                <header className={styles.header}>
                    <div>
                        <h3 className={styles.title}>{t('title')}</h3>
                        <p className={styles.description}>{t('description')}</p>
                    </div>

                    <div className={styles.segmented} role="tablist" aria-label={t('modeLabel')}>
                        {(['random', 'manual'] as Mode[]).map(m => (
                            <button
                                key={m}
                                role="tab"
                                aria-selected={mode === m}
                                onClick={() => setMode(m)}
                                className={cx(styles.segment, mode === m && styles.segmentActive)}
                            >
                                {m === 'random' ? t('modeRandom') : t('modeManual')}
                            </button>
                        ))}
                    </div>
                </header>

                {mode === 'random' ? (
                    <div className={styles.controls}>
                        <div className={styles.chips} role="radiogroup" aria-label={t('difficulty')}>
                            {LEVELS.map(lvl => (
                                <button
                                    key={lvl}
                                    role="radio"
                                    aria-checked={lvl === level}
                                    onClick={() => chooseLevel(lvl)}
                                    className={cx(styles.levelChip, lvl === level && styles.levelChipActive)}
                                >
                                    <span className={styles.levelNum}>{lvl}</span>
                                    {t(`levels.${lvl}`)}
                                </button>
                            ))}
                        </div>
                        <p className={styles.hint}>{t(`levelHints.${level}`)}</p>
                    </div>
                ) : (
                    <div className={styles.controls}>
                        <div className={styles.chips}>
                            {SUBDIVISIONS.map(sub => (
                                <button key={sub.id} onClick={() => addMeasure(sub.id)} className={styles.figureButton}>
                                    <TupletIcon note={sub.note} num={sub.tuplet} />
                                    {t(`labels.${sub.key}`)}
                                </button>
                            ))}
                        </div>
                        <p className={styles.hint}>{t('manualHint')}</p>
                    </div>
                )}
            </div>

            {/* Right: the resulting pattern and how to play it */}
            <div className={styles.play}>
                <div className={styles.timelineHead}>
                    <span className={styles.timelineLabel}>{t('measureCount', { count: sequence.length })}</span>
                    {mode === 'manual' && sequence.length > 0 && (
                        <button onClick={() => setSequence([])} className={styles.textButton}>{t('clear')}</button>
                    )}
                </div>

                {sequence.length === 0 ? (
                    <p className={styles.empty}>{t('emptySequence')}</p>
                ) : (
                    <ol className={styles.bars}>
                        {sequence.map((m, i) => {
                            const sub = SUBDIVISIONS.find(s => s.id === m.kind);
                            return (
                                <li key={m.uid} className={styles.bar}>
                                    <span className={styles.barNum}>{i + 1}</span>
                                    {sub && <TupletIcon note={sub.note} num={sub.tuplet} />}
                                    <span className={styles.barLabel}>
                                        {sub ? t(`labels.${sub.key}`) : t('labels.mixed')}
                                    </span>
                                    <button
                                        onClick={() => removeMeasure(m.uid)}
                                        className={styles.removeButton}
                                        aria-label={t('remove', { n: i + 1 })}
                                    >
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                                            <line x1="6" y1="6" x2="18" y2="18" />
                                            <line x1="18" y1="6" x2="6" y2="18" />
                                        </svg>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                )}

                <div className={styles.actions}>
                    <button onClick={togglePlay} disabled={!canPlay} className={styles.playButton}>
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
                        {isPlaying ? t('pause') : !isLoaded && sequence.length > 0 ? t('loading') : t('play')}
                    </button>
                    {mode === 'random' && (
                        <button onClick={() => setSequence(generatePattern(level))} className={styles.secondaryButton}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                                <polyline points="21 3 21 9 15 9" />
                            </svg>
                            {t('newPattern')}
                        </button>
                    )}
                </div>
                <p className={styles.hint}>{t('playHint')}</p>
            </div>
        </section>
    );
}
