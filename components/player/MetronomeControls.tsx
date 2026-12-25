"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    BEATS_OPTIONS, MAX_BPM, SPEED_STEPS, SUBDIVISIONS,
    type MetronomeState, type Subdivision,
} from '@/hooks/useMetronome';
import {
    INTERVAL_BARS_OPTIONS, RAMP_EVERY_OPTIONS, RAMP_STEP_OPTIONS, SLOW_PCT_OPTIONS, rampBarsToTarget,
    type TrainerMode,
} from '@/lib/tempoTrainer';
import { cx } from '@/lib/cx';
import styles from './MetronomeControls.module.css';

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
    /** Where a new ramp aims by default (the exercise's goal BPM, if any). */
    rampTargetDefault?: number | null;
    /**
     * In the practice room's sidebar, next to its own click and count-in toggles: only a gear button,
     * without the settings that have a control there (speed, count-in). Its beats go in MetronomeBeats.
     */
    sidebar?: boolean;
    /** Under the large metronome (MetronomeStage), which has the beats: only the settings, opening upwards. */
    stage?: boolean;
}

const TRAINER_MODES: TrainerMode[] = ['off', 'ramp', 'interval'];

/** One dot per beat, lit as it sounds. */
function MetronomeBeats({ metronome }: { metronome: MetronomeState }) {
    const t = useTranslations('PlayerHeader.metronome');
    const { settings, currentBeat, isCountingIn, isMetronomePlaying } = metronome;
    return (
        <div className={cx(styles.beatDots, isMetronomePlaying && styles.beatDotsActive, isCountingIn && styles.countingIn)}
            aria-hidden="true">
            {Array.from({ length: settings.beatsPerMeasure }).map((_, i) => (
                <span key={i} className={cx(styles.beatDot, i === 0 && styles.downbeat, i === currentBeat && styles.on)} />
            ))}
            {isCountingIn && <span className={styles.countLabel}>{t('countInActive')}</span>}
        </div>
    );
}

/** What "Click only" plays: the beats and the tempo being heard (it moves with the trainer). */
export function ClickOnlyStatus({ metronome }: { metronome: MetronomeState }) {
    const t = useTranslations('PlayerHeader.metronome');
    const { trainerOn, effectiveBpm, upcomingBpm, settings } = metronome;
    return (
        <div className={styles.clickOnly}>
            <p className={styles.clickOnlyText}>
                {t('clickOnly', { bpm: effectiveBpm })}
                {trainerOn && <> {t(`trainer.${settings.trainer.mode}`)}{upcomingBpm != null && ` ▸ ${upcomingBpm}`}.</>}
            </p>
            <MetronomeBeats metronome={metronome} />
        </div>
    );
}

export function MetronomeControls({ metronome, onNudgeBpm, onResetTempo, playbackKeysEnabled, shortcutsEnabled, rampTargetDefault, sidebar = false, stage = false }: MetronomeControlsProps) {
    const t = useTranslations('PlayerHeader.metronome');
    const {
        settings, updateSettings, updateTrainer, effectiveBpm, baseBpm, trainerOn, upcomingBpm,
    } = metronome;
    const trainer = settings.trainer;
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

    const slowed = !trainerOn && settings.speedPct < 100;

    const pickTrainerMode = (mode: TrainerMode) => {
        if (mode === 'ramp' && trainer.rampTarget <= baseBpm) {
            const target = rampTargetDefault && rampTargetDefault > baseBpm ? rampTargetDefault : baseBpm + 20;
            updateTrainer({ mode, rampTarget: Math.min(MAX_BPM, target) });
        } else {
            updateTrainer({ mode });
        }
    };
    const nudgeRampTarget = (delta: number) =>
        updateTrainer({ rampTarget: Math.min(MAX_BPM, Math.max(baseBpm + 1, trainer.rampTarget + delta)) });

    const slowBpm = Math.round((baseBpm * trainer.slowPct) / 100);

    return (
        <div ref={rootRef} className={sidebar ? styles.rootSidebar : styles.root}>
            {sidebar ? (
                <button type="button" className={styles.gear} onClick={() => setOpen(o => !o)}
                    aria-expanded={open} aria-haspopup="dialog" aria-label={t('clickSettings')} title={t('clickSettings')}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" />
                    </svg>
                </button>
            ) : (<>
            {!stage && <MetronomeBeats metronome={metronome} />}
            <button type="button" className={cx(styles.summary, upcomingBpm != null && styles.summaryCue)} onClick={() => setOpen(o => !o)}
                aria-expanded={open} aria-haspopup="dialog" title={t('settings')}>
                <span>{settings.beatsPerMeasure}/4</span>
                <span className={styles.sep}>·</span>
                <span className={styles.glyph}>{SUB_GLYPH[settings.subdivision]}</span>
                {slowed && (<>
                    <span className={styles.sep}>·</span>
                    <span className={styles.slowed}>{settings.speedPct}% <small>{effectiveBpm}</small></span>
                </>)}
                {trainerOn && (<>
                    <span className={styles.sep}>·</span>
                    <span className={styles.slowed} title={t(`trainer.${trainer.mode}`)}>
                        <span aria-hidden="true">{trainer.mode === 'ramp' ? '↗' : '⇄'}</span> {effectiveBpm}
                        {upcomingBpm != null ? (
                            // Last bar before a noticeable change: show where the tempo is going next.
                            <span className={styles.cueNext}>
                                <span aria-hidden="true"> ▸ </span>{upcomingBpm}
                            </span>
                        ) : (
                            <small>{trainer.mode === 'ramp' ? ` → ${Math.max(trainer.rampTarget, baseBpm)}` : ` / ${baseBpm}`}</small>
                        )}
                    </span>
                </>)}
                <span className={styles.srOnly} aria-live="polite">
                    {upcomingBpm != null ? t('trainer.cueAnnounce', { bpm: upcomingBpm }) : ''}
                </span>
            </button>
            </>)}

            {open && (
                <div className={cx(styles.popover, sidebar && styles.popoverSidebar, stage && styles.popoverStage)} role="dialog" aria-label={t(sidebar ? 'clickSettings' : 'settings')}>
                    {sidebar && <span className={styles.hint}>{t('clickSettingsHint')}</span>}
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

                    {!sidebar && <div className={cx(styles.group, trainerOn && styles.groupDisabled)}>
                        <span className={styles.groupLabel}>{t('speed')}</span>
                        <div className={styles.segmented}>
                            {SPEED_STEPS.map(p => (
                                <button key={p} type="button" disabled={trainerOn}
                                    className={cx(styles.seg, !trainerOn && settings.speedPct === p && styles.segOn)}
                                    onClick={() => updateSettings({ speedPct: p })}>{p}%</button>
                            ))}
                        </div>
                        <span className={styles.hint}>{trainerOn ? t('speedTrainerHint') : t('speedHint')}</span>
                    </div>}

                    <div className={styles.group}>
                        <span className={styles.groupLabel}>{t('trainer.label')}</span>
                        <div className={styles.segmented}>
                            {TRAINER_MODES.map(m => (
                                <button key={m} type="button" className={cx(styles.seg, trainer.mode === m && styles.segOn)}
                                    onClick={() => pickTrainerMode(m)}>{t(`trainer.${m}`)}</button>
                            ))}
                        </div>

                        {trainer.mode === 'ramp' && (
                            <div className={styles.trainerBox}>
                                <div className={styles.trainerRow}>
                                    <span className={styles.trainerLabel}>{t('trainer.upTo')}</span>
                                    <div className={styles.miniStepper}>
                                        <button type="button" onClick={() => nudgeRampTarget(-5)} aria-label="-5">−</button>
                                        <span>{Math.max(trainer.rampTarget, baseBpm)} <small>BPM</small></span>
                                        <button type="button" onClick={() => nudgeRampTarget(5)} aria-label="+5">+</button>
                                    </div>
                                </div>
                                <div className={styles.trainerRow}>
                                    <span className={styles.trainerLabel}>{t('trainer.step')}</span>
                                    <div className={cx(styles.segmented, styles.segmentedSm)}>
                                        {RAMP_STEP_OPTIONS.map(v => (
                                            <button key={v} type="button" className={cx(styles.seg, trainer.rampStep === v && styles.segOn)}
                                                onClick={() => updateTrainer({ rampStep: v })}>+{v}</button>
                                        ))}
                                    </div>
                                </div>
                                <div className={styles.trainerRow}>
                                    <span className={styles.trainerLabel}>{t('trainer.every')}</span>
                                    <div className={cx(styles.segmented, styles.segmentedSm)}>
                                        {RAMP_EVERY_OPTIONS.map(v => (
                                            <button key={v} type="button" className={cx(styles.seg, trainer.rampEvery === v && styles.segOn)}
                                                onClick={() => updateTrainer({ rampEvery: v })}>{v}</button>
                                        ))}
                                    </div>
                                </div>
                                <span className={styles.hint}>
                                    {t('trainer.rampHint', {
                                        from: baseBpm, to: Math.max(trainer.rampTarget, baseBpm),
                                        bars: rampBarsToTarget(baseBpm, trainer),
                                    })}
                                </span>
                            </div>
                        )}

                        {trainer.mode === 'interval' && (
                            <div className={styles.trainerBox}>
                                <div className={styles.trainerRow}>
                                    <span className={styles.trainerLabel}>{t('trainer.slowAt')}</span>
                                    <div className={cx(styles.segmented, styles.segmentedSm)}>
                                        {SLOW_PCT_OPTIONS.map(v => (
                                            <button key={v} type="button" className={cx(styles.seg, trainer.slowPct === v && styles.segOn)}
                                                onClick={() => updateTrainer({ slowPct: v })}>{v}%</button>
                                        ))}
                                    </div>
                                </div>
                                <div className={styles.trainerRow}>
                                    <span className={styles.trainerLabel}>{t('trainer.barsEach')}</span>
                                    <div className={cx(styles.segmented, styles.segmentedSm)}>
                                        {INTERVAL_BARS_OPTIONS.map(v => (
                                            <button key={v} type="button" className={cx(styles.seg, trainer.intervalBars === v && styles.segOn)}
                                                onClick={() => updateTrainer({ intervalBars: v })}>{v}</button>
                                        ))}
                                    </div>
                                </div>
                                <span className={styles.hint}>
                                    {t('trainer.intervalHint', { bars: trainer.intervalBars, slow: slowBpm, fast: baseBpm })}
                                </span>
                            </div>
                        )}

                        {trainerOn && (
                            <label className={cx(styles.toggleRow, styles.trainerToggle)}>
                                <span>
                                    <span className={styles.toggleTitle}>{t('trainer.cueSound')}</span>
                                    <span className={styles.hint}>{t('trainer.cueSoundHint')}</span>
                                </span>
                                <input type="checkbox" className={styles.switch} checked={trainer.cueSound}
                                    onChange={e => updateTrainer({ cueSound: e.target.checked })} />
                            </label>
                        )}
                    </div>

                    {!sidebar && <label className={styles.toggleRow}>
                        <span>
                            <span className={styles.toggleTitle}>{t('countIn')}</span>
                            <span className={styles.hint}>{t('countInHint')}</span>
                        </span>
                        <input type="checkbox" className={styles.switch} checked={settings.countIn}
                            onChange={e => updateSettings({ countIn: e.target.checked })} />
                    </label>}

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
