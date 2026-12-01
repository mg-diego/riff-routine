"use client";

import { useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import { useWrittenTempo } from '@/hooks/useWrittenTempo';
import {
    LICK_KINDS, SPEED_SUBDIVISIONS, buildLickTex, findSubdivision, newLickSeed,
    type LickKind,
} from '@/lib/speedLicks';
import { cx } from '@/lib/cx';
import { ToolInfoButton, ToolInfoPanel, useToolInfo } from './ToolHeader';
import { ControlBar, ControlFoot, ControlGroup, ControlHint, FocusLine, ReferencePanel, ReferenceToggle, Segmented, useFocusMode, useReference } from './PanelControls';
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
    /** The exercise's tempo: the header metronome plays it and the lick playback follows it. */
    metronomeBpm?: number | null;
    /** What the player plays per beat; with the line input on, metronome runs are evaluated against it. */
    perBeat: number;
    onPerBeatChange: (perBeat: number) => void;
    /** The lick is playing: its written tempo waits until it stops (rewriting reloads the score). */
    isScorePlaying?: boolean;
    /** The lick or the metronome is playing: the controls fold to one line (focus mode). */
    focus?: boolean;
}

export function SpeedPanel({ apiRef, isApiReady, metronomeBpm = null, perBeat, onPerBeatChange, isScorePlaying = false, focus = false }: SpeedPanelProps) {
    const t = useTranslations('SpeedPanel');
    const format = useFormatter();
    const [kind, setKind] = useState<LickKind>('chromatic');
    const [seed, setSeed] = useState(newLickSeed);

    const bpm = metronomeBpm && metronomeBpm > 0 ? metronomeBpm : FALLBACK_BPM;
    const current = findSubdivision(perBeat);
    const notesPerSecond = (bpm * current.value) / 60;

    // The tab shows the metronome's tempo: rewritten once it settles, never mid-playback.
    const writtenTempo = useWrittenTempo(bpm, isScorePlaying);

    // Render the lick into the score whenever its shape, subdivision or written tempo changes
    // (same seed, so a new tempo keeps the same lick).
    useEffect(() => {
        const api = apiRef.current;
        if (!isApiReady || !api) return;
        try { api.stop(); } catch { /* player not ready yet */ }
        api.tex(buildLickTex({ kind, perBeat: current.value, seed, tempo: writtenTempo }));
    }, [kind, current.value, seed, writtenTempo, isApiReady, apiRef]);

    const chooseKind = (next: LickKind) => {
        setKind(next);
        setSeed(newLickSeed());
    };

    const equivalences = useReference('speed-equivalences');
    const focusMode = useFocusMode(focus);
    const info = useToolInfo('speed');
    const speedText = `${format.number(notesPerSecond, { maximumFractionDigits: 1 })} ${t('notesPerSecond')}`;

    if (focusMode.collapsed) {
        return (
            <section className={styles.panel}>
                <FocusLine onExpand={focusMode.expand}
                    summary={`${t(`sub.${current.key}`)} · ${t(`kinds.${kind}`)} · ${speedText}`} />
            </section>
        );
    }

    return (
        <section className={styles.panel}>
            {/* The player header names the tool */}
            <h3 className={styles.srOnly}>{t('title')}</h3>

            <ControlBar>
                <ControlGroup label={t('perBeat')} labelId="speed-per-beat">
                    <Segmented labelledBy="speed-per-beat" value={current.value} onChange={onPerBeatChange}
                        options={SPEED_SUBDIVISIONS.map(sub => ({ value: sub.value, short: String(sub.value), label: t(`sub.${sub.key}`) }))} />
                </ControlGroup>
                <ControlGroup label={t('lick')} labelId="speed-lick">
                    <Segmented labelledBy="speed-lick" value={kind} onChange={chooseKind}
                        options={LICK_KINDS.map(k => ({ value: k, label: t(`kinds.${k}`) }))} />
                </ControlGroup>
                {/* How fast that is: the figure this tool is about */}
                <div className={styles.stat} title={t('speedLabel')}>
                    <span className={styles.statNumber}>{format.number(notesPerSecond, { maximumFractionDigits: 1 })}</span>
                    <span className={styles.statText}>
                        <span className={styles.statUnit}>{t('notesPerSecond')}</span>
                        <span className={styles.statDetail}>{t('speedDetail', { bpm, sub: t(`sub.${current.key}`).toLowerCase() })}</span>
                    </span>
                </div>
                {/* Playback is the sidebar's (one Play for every score) */}
                <button onClick={() => setSeed(newLickSeed())} className={styles.secondaryButton}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                        <polyline points="21 3 21 9 15 9" />
                    </svg>
                    {t('newLick')}
                </button>
            </ControlBar>

            <ControlFoot>
                <ControlHint>{t(`kindHints.${kind}`)}</ControlHint>
                <ReferenceToggle state={equivalences}>{t('equivalences')}</ReferenceToggle>
                <ToolInfoButton state={info} withLabel />
            </ControlFoot>

            {/* What opens from that row opens under it: the explanations (first visit, then from "How it works"), the equivalences */}
            <ToolInfoPanel state={info}>
                <p>{t('description')}</p>
                <p>{t('evalHint', { count: current.value })}</p>
            </ToolInfoPanel>

            {/* The same speed in other figures: reference, folded */}
            <ReferencePanel state={equivalences}>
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
            </ReferencePanel>
        </section>
    );
}
