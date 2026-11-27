"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    BEATS_OPTIONS, SPEED_STEPS, SUBDIVISIONS,
    type MetronomeState, type Subdivision,
} from '@/hooks/useMetronome';
import styles from './MetronomeControls.module.css';

import { cx } from '@/lib/cx';

const SUB_GLYPH: Record<Subdivision, string> = { 1: '♩', 2: '♫', 3: '♪³', 4: '♬' };
const SUB_KEY: Record<Subdivision, 'quarter' | 'eighth' | 'triplet' | 'sixteenth'> = {
    1: 'quarter', 2: 'eighth', 3: 'triplet', 4: 'sixteenth',
};

interface MetronomeControlsProps {
    metronome: MetronomeState;
    /** Returns false when the tempo is not editable here, so the key falls through. */
    onNudgeBpm: (delta: number) => boolean;
    onResetTempo: () => void;
    /** Space/Enter belong to the Guitar Pro player while a score is loaded. */
    playbackKeysEnabled: boolean;
    /** Off while a modal is open. */
    shortcutsEnabled: boolean;
}

export function MetronomeControls({ metronome, onNudgeBpm, onResetTempo, playbackKeysEnabled, shortcutsEnabled }: MetronomeControlsProps) {
    const t = useTranslations('PlayerHeader.metronome');
    const { settings, updateSettings, currentBeat, isCountingIn, isMetronomePlaying, effectiveBpm } = metronome;
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    // Latest handlers for the window listener without re-binding it every render.
    const handlersRef = useRef({ onNudgeBpm, onResetTempo, toggle: metronome.handleToggleMetronome });
    useEffect(() => {
        handlersRef.current = { onNudgeBpm, onResetTempo, toggle: metronome.handleToggleMetronome };
    });

    useEffect(() => {
        if (!shortcutsEnabled) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const el = e.target as HTMLElement;
            const tag = el.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return;
            // A focused button/link already reacts to Space/Enter natively.
            const onControl = tag === 'BUTTON' || tag === 'A' || el.getAttribute('role') === 'button';
            const h = handlersRef.current;

            switch (e.code) {
                case 'ArrowUp':
                case 'ArrowDown': {
                    const step = (e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1);
                    if (h.onNudgeBpm(step)) e.preventDefault();
                    break;
                }
                case 'Space':
                    if (!playbackKeysEnabled || onControl) return;
                    e.preventDefault();
                    h.toggle();
                    break;
                case 'Enter':
                case 'NumpadEnter':
                    if (!playbackKeysEnabled || onControl) return;
                    e.preventDefault();
                    h.onResetTempo();
                    break;
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [shortcutsEnabled, playbackKeysEnabled]);

    useEffect(() => {
        if (!open) return;
        const onPointer = (e: PointerEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const slowed = settings.speedPct < 100;

    return (
        <div ref={rootRef} className={styles.root}>
            <div className={cx(styles.beatDots, isMetronomePlaying && styles.beatDotsActive, isCountingIn && styles.countingIn)}
                aria-hidden="true">
                {Array.from({ length: settings.beatsPerMeasure }).map((_, i) => (
                    <span key={i} className={cx(styles.beatDot, i === 0 && styles.downbeat, i === currentBeat && styles.on)} />
                ))}
                {isCountingIn && <span className={styles.countLabel}>{t('countInActive')}</span>}
            </div>

            <button type="button" className={styles.summary} onClick={() => setOpen(o => !o)}
                aria-expanded={open} aria-haspopup="dialog" title={t('settings')}>
                <span>{settings.beatsPerMeasure}/4</span>
                <span className={styles.sep}>·</span>
                <span className={styles.glyph}>{SUB_GLYPH[settings.subdivision]}</span>
                {slowed && (<>
                    <span className={styles.sep}>·</span>
                    <span className={styles.slowed}>{settings.speedPct}% <small>{effectiveBpm}</small></span>
                </>)}
            </button>

            {open && (
                <div className={styles.popover} role="dialog" aria-label={t('settings')}>
                    <div className={styles.group}>
                        <span className={styles.groupLabel}>{t('timeSignature')}</span>
                        <div className={styles.segmented}>
                            {BEATS_OPTIONS.map(n => (
                                <button key={n} type="button" className={cx(styles.seg, settings.beatsPerMeasure === n && styles.segOn)}
                                    onClick={() => updateSettings({ beatsPerMeasure: n })}>{n}/4</button>
                            ))}
                        </div>
                    </div>

                    <div className={styles.group}>
                        <span className={styles.groupLabel}>{t('subdivision')}</span>
                        <div className={styles.segmented}>
                            {SUBDIVISIONS.map(s => (
                                <button key={s} type="button" title={t(`sub.${SUB_KEY[s]}`)}
                                    className={cx(styles.seg, styles.segWide, settings.subdivision === s && styles.segOn)}
                                    onClick={() => updateSettings({ subdivision: s })}>
                                    <span className={styles.glyph}>{SUB_GLYPH[s]}</span>
                                    <span className={styles.segText}>{t(`sub.${SUB_KEY[s]}`)}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className={styles.group}>
                        <span className={styles.groupLabel}>{t('speed')}</span>
                        <div className={styles.segmented}>
                            {SPEED_STEPS.map(p => (
                                <button key={p} type="button" className={cx(styles.seg, settings.speedPct === p && styles.segOn)}
                                    onClick={() => updateSettings({ speedPct: p })}>{p}%</button>
                            ))}
                        </div>
                        <span className={styles.hint}>{t('speedHint')}</span>
                    </div>

                    <label className={styles.toggleRow}>
                        <span>
                            <span className={styles.toggleTitle}>{t('countIn')}</span>
                            <span className={styles.hint}>{t('countInHint')}</span>
                        </span>
                        <input type="checkbox" className={styles.switch} checked={settings.countIn}
                            onChange={e => updateSettings({ countIn: e.target.checked })} />
                    </label>

                    <div className={styles.shortcuts}>
                        <span className={styles.groupLabel}>{t('shortcuts')}</span>
                        <dl>
                            {playbackKeysEnabled && (<>
                                <dt><kbd>Space</kbd></dt><dd>{t('keyToggle')}</dd>
                            </>)}
                            <dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>{t('keyBpm1')}</dd>
                            <dt><kbd>Shift</kbd> + <kbd>↑</kbd> <kbd>↓</kbd></dt><dd>{t('keyBpm5')}</dd>
                            {playbackKeysEnabled && (<>
                                <dt><kbd>Enter</kbd></dt><dd>{t('keyReset')}</dd>
                            </>)}
                        </dl>
                    </div>
                </div>
            )}
        </div>
    );
}
