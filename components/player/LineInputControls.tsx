"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { inputHearsSpeakers } from '@/lib/inputKind';
import { readAnswers } from '@/lib/firstSession';
import { cx } from '@/lib/cx';
import { useSidePanel } from '@/hooks/useSidePanel';
import { HelpLink } from '@/components/ui/HelpLink';
import { SENSITIVITY_LEVELS } from '@/lib/onsetWorklet';
import { CALIBRATION } from '@/lib/rhythm';
import { isAudioInputSupported, SCORE_OFFSET_MAX_MS, SCORE_OFFSET_STEP, type LineInputState } from '@/hooks/useLineInput';
import type { MetronomeState } from '@/hooks/useMetronome';
import styles from './LineInputControls.module.css';

/** Peak (0–1) → meter width; -60 dBFS is empty. */
const meterPct = (peak: number) => {
    if (peak <= 0) return 0;
    const db = 20 * Math.log10(peak);
    return Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
};

/** Level bar + a dot that flashes on every detected note. Updates the DOM directly (~20 fps). */
function InputMeter({ input, compact = false }: { input: LineInputState; compact?: boolean }) {
    const fillRef = useRef<HTMLSpanElement>(null);
    const dotRef = useRef<HTMLSpanElement>(null);
    const { subscribe, status } = input;

    useEffect(() => {
        if (status !== 'on') return;
        let flashTimer = 0;
        const unsubscribe = subscribe(m => {
            if (m.type === 'level' && fillRef.current) {
                fillRef.current.style.width = `${meterPct(m.peak)}%`;
                fillRef.current.classList.toggle(styles.clip, m.peak >= 0.98);
            } else if (m.type === 'onset' && dotRef.current) {
                const dot = dotRef.current;
                dot.classList.add(styles.flash);
                window.clearTimeout(flashTimer);
                flashTimer = window.setTimeout(() => dot.classList.remove(styles.flash), 90);
            }
        });
        const fill = fillRef.current;
        return () => {
            unsubscribe();
            window.clearTimeout(flashTimer);
            if (fill) fill.style.width = '0%';
        };
    }, [subscribe, status]);

    return (
        <span className={cx(styles.meter, compact && styles.meterCompact)} aria-hidden="true">
            <span className={styles.meterTrack}><span ref={fillRef} className={styles.meterFill} /></span>
            <span ref={dotRef} className={styles.onsetDot} />
        </span>
    );
}

/** Auto + one button per input, each with its own level bar, so the clean send is easy to spot. */
function ChannelPicker({ input, autoLabel, channelLabel }: { input: LineInputState; autoLabel: string; channelLabel: (n: number) => string }) {
    const barsRef = useRef<(HTMLSpanElement | null)[]>([]);
    const { subscribe, status, channelCount, channel, setChannel } = input;

    useEffect(() => {
        if (status !== 'on') return;
        return subscribe(m => {
            if (m.type !== 'level') return;
            m.peaks.forEach((pk, i) => {
                const bar = barsRef.current[i];
                if (bar) bar.style.width = `${meterPct(pk)}%`;
            });
        });
    }, [subscribe, status]);

    return (
        <div className={styles.channels}>
            <button type="button" className={cx(styles.chan, channel === -1 && styles.segOn)} onClick={() => setChannel(-1)}>
                <span>{autoLabel}</span>
            </button>
            {Array.from({ length: channelCount }).map((_, i) => (
                <button key={i} type="button" className={cx(styles.chan, channel === i && styles.segOn)} onClick={() => setChannel(i)}
                    aria-label={channelLabel(i + 1)} title={channelLabel(i + 1)}>
                    <span>{i + 1}</span>
                    <span className={styles.chanMeter} aria-hidden="true">
                        <span ref={el => { barsRef.current[i] = el; }} className={styles.meterFill} />
                    </span>
                </button>
            ))}
        </div>
    );
}

/** Step number, or a check once done. */
function TaskMark({ n, done = false }: { n: number; done?: boolean }) {
    return (
        <span className={cx(styles.taskMark, done && styles.taskMarkDone)} aria-hidden="true">
            {done ? (
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="5 12.5 10 17 19 7" /></svg>
            ) : n}
        </span>
    );
}

/** "Rate my playing": a sound wave and a check (it listens to you and grades it), not the cable. */
function ListenCheckIcon() {
    return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="2.5" y1="10" x2="2.5" y2="14" />
            <line x1="6.5" y1="5.5" x2="6.5" y2="18.5" />
            <line x1="10.5" y1="8.5" x2="10.5" y2="15.5" />
            <polyline points="14 12.5 17.25 15.75 22 9" />
        </svg>
    );
}

interface LineInputControlsProps {
    input: LineInputState;
    metronome: MetronomeState;
    /** What runs are scored against here: the metronome grid, a known pattern (speed tab) or a Guitar Pro score. */
    context?: 'grid' | 'pattern' | 'score';
    /** Called before calibrating, to silence other playback (the score). */
    onBeforeCalibrate?: () => void;
    /** Full-size button (header's right side) instead of a small pill. */
    prominent?: boolean;
    /** Which edge the panel lines up with (end = it opens leftwards, for a button on the right). */
    align?: 'start' | 'end';
    /** In the practice room's sidebar: a wide button until it is connected, then a round one next to Evaluate. */
    sidebar?: boolean;
}

const SEEN_KEY = 'riff-routine:line-input-seen';
const readSeen = () => {
    try { return window.localStorage.getItem(SEEN_KEY) === '1'; } catch { return true; }
};

export function LineInputControls({ input, metronome, context = 'grid', onBeforeCalibrate, prominent = false, align = 'start', sidebar = false }: LineInputControlsProps) {
    const t = useTranslations('LineInput');
    const tHelp = useTranslations('Help.links');
    const [supported] = useState(isAudioInputSupported);
    // "New" until the panel is opened once. Read at first render like `supported` above (on the
    // server there is no window: readSeen says seen, and nothing renders there anyway).
    const [seen, setSeen] = useState(readSeen);
    const rootRef = useRef<HTMLDivElement>(null);
    const {
        status, error, devices, activeDeviceId, activeLabel, channelCount, channel, sensitivity,
        calibration, calibrationState, panelOpen: open, setPanelOpen: setOpen,
    } = input;
    const { isMetronomePlaying, setIsMetronomePlaying } = metronome;
    const sidePanel = useSidePanel(open, sidebar, rootRef);
    const calibrating = calibrationState.phase === 'running' || calibrationState.phase === 'analysing';

    // Step 2 is done once a note was heard on the device in use.
    const [heardOn, setHeardOn] = useState<string | null>(null);
    const { subscribe } = input;
    useEffect(() => {
        if (status !== 'on') return;
        return subscribe(m => { if (m.type === 'onset') setHeardOn(activeDeviceId); });
    }, [status, subscribe, activeDeviceId]);

    // Starting the metronome mid-calibration would mix two click tracks.
    const cancelCalibration = input.cancelCalibration;
    useEffect(() => {
        if (isMetronomePlaying && calibrating) cancelCalibration();
    }, [isMetronomePlaying, calibrating, cancelCalibration]);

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
    }, [open, setOpen]);

    if (!supported) return null;

    const on = status === 'on';
    const calibrate = () => {
        setIsMetronomePlaying(false);
        onBeforeCalibrate?.();
        input.startCalibration();
    };
    const totalSteps = CALIBRATION.countIn + CALIBRATION.clicks;
    const calibrationSecs = Math.round((totalSteps * 60) / CALIBRATION.bpm);
    const heard = on && heardOn === activeDeviceId;
    const ready = heard && !!calibration && !calibrating;
    const outcome = calibrationState.phase === 'done' ? calibrationState.outcome : null;

    return (
        <div ref={rootRef} className={cx(styles.root, prominent && styles.rootProminent, sidebar && (on ? styles.rootSidebarOn : styles.rootSidebar))}>
            <button type="button"
                className={cx(styles.pill, prominent && styles.pillProminent, !on && status !== 'error' && styles.pillIdle,
                    on && styles.pillOn, status === 'error' && styles.pillError, sidebar && (on ? styles.pillSidebarOn : styles.pillSidebar))}
                onClick={() => {
                    if (!seen) {
                        setSeen(true);
                        try { window.localStorage.setItem(SEEN_KEY, '1'); } catch { /* storage blocked */ }
                    }
                    setOpen(!open);
                }}
                aria-expanded={open} aria-haspopup="dialog" aria-label={sidebar && on ? t('settings') : undefined}
                title={sidebar && on ? t(calibration ? 'settings' : 'settingsCalibrate') : t('buttonTitle')}>
                <ListenCheckIcon />
                {/* Off: what it does for you (with a score it only connects: the sidebar's Evaluate rates); on: that it's listening. */}
                {sidebar && on ? (
                    !calibration && <span className={styles.pillDot} aria-hidden="true" />
                ) : (<>
                    <span>{on ? t('buttonOn') : t(context === 'score' || sidebar ? 'buttonScore' : 'button')}</span>
                    {on && <InputMeter input={input} compact />}
                    {on && !calibration && <span className={styles.badge}>{t('needsCalibration')}</span>}
                </>)}
                {!on && !seen && <span className={cx(styles.badge, styles.badgeNew)}>{t('new')}</span>}
            </button>

            {open && (
                <div className={cx(styles.popover, align === 'end' && styles.popoverEnd)} style={sidePanel} role="dialog" aria-label={t('title')}>
                    <div className={styles.head}>
                        <span className={styles.title}>{t('title')}</span>
                        {on && <button type="button" className={styles.link} onClick={input.disconnect}>{t('disconnect')}</button>}
                    </div>

                    {!on && (
                        <div className={styles.group}>
                            <p className={styles.introTitle}>{t('introTitle')}</p>
                            <ul className={styles.benefits}>
                                <li>{t('introWrong')}</li>
                                <li>{t('introWhere')}</li>
                                <li>{t('introCoach')}</li>
                            </ul>
                            <p className={styles.intro}>
                                {t('introNeed')}{' '}
                                <HelpLink article="connect" className={styles.helpLink}>{tHelp('howToConnect')}</HelpLink>
                            </p>
                            {error && (
                                <p className={styles.error} role="alert">
                                    {t(`errors.${error}`)}{' '}
                                    <HelpLink article="connect" section="problems" className={styles.helpLink}>{tHelp('troubleshoot')}</HelpLink>
                                </p>
                            )}
                            <button type="button" className={styles.action} disabled={status === 'connecting'}
                                onClick={() => void input.connect()}>
                                {status === 'connecting' ? t('connecting') : t('connect')}
                            </button>
                        </div>
                    )}

                    {on && (<>
                        <p className={cx(styles.status, ready && styles.statusReady)} aria-live="polite">
                            {ready ? t(context === 'score' ? 'statusReadyScore' : 'statusReadyGrid')
                                : !heard ? t('statusLevel') : t('statusCalibrate')}
                        </p>

                        <ol className={styles.tasks}>
                            <li className={cx(styles.task, styles.taskDone)}>
                                <TaskMark n={1} done />
                                <div className={styles.taskBody}>
                                    <span className={styles.taskTitle}>{t('stepInput')}</span>
                                    {devices.length > 0 ? (
                                        <select className={styles.select} value={activeDeviceId ?? ''} onChange={e => input.selectDevice(e.target.value)}
                                            aria-label={t('device')}>
                                            {devices.map(d => (
                                                <option key={d.deviceId} value={d.deviceId}>{d.label || t('unnamedDevice')}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <span className={styles.deviceName}>{activeLabel || t('unnamedDevice')}</span>
                                    )}
                                    {channelCount > 1 && input.channelsIdentical && (
                                        // A mono device the browser duplicates: nothing to choose, say so (a DI elsewhere won't show up here).
                                        <span className={styles.hint}>{t('channelsSame', { count: channelCount })}</span>
                                    )}
                                    {channelCount > 1 && !input.channelsIdentical && (<>
                                        <ChannelPicker input={input} autoLabel={t('channelAuto')} channelLabel={n => t('channelN', { n })} />
                                        <span className={styles.hint}>{channel === -1 ? t('channelAutoHint') : t('channelHint')}</span>
                                    </>)}
                                </div>
                            </li>

                            <li className={cx(styles.task, heard && styles.taskDone)}>
                                <TaskMark n={2} done={heard} />
                                <div className={styles.taskBody}>
                                    <span className={styles.taskTitle}>{t('stepLevel')}</span>
                                    <InputMeter input={input} />
                                    <div className={styles.row}>
                                        <span className={styles.rowLabel}>{t('sensitivity')}</span>
                                        <div className={cx(styles.segmented, styles.segmentedSm)}>
                                            {SENSITIVITY_LEVELS.map(s => (
                                                <button key={s} type="button" className={cx(styles.seg, sensitivity === s && styles.segOn)}
                                                    onClick={() => input.setSensitivity(s)}>{t(`sens.${s}`)}</button>
                                            ))}
                                        </div>
                                    </div>
                                    <span className={styles.hint}>{t('levelHint')}</span>
                                </div>
                            </li>

                            <li className={cx(styles.task, !!calibration && !calibrating && styles.taskDone)}>
                                <TaskMark n={3} done={!!calibration && !calibrating} />
                                <div className={styles.taskBody}>
                                    <span className={styles.taskTitle}>{t('stepCalibrate')}</span>
                                    {calibrating ? (<>
                                        <div className={styles.calDots} aria-hidden="true">
                                            {Array.from({ length: totalSteps }).map((_, i) => (
                                                <span key={i} className={cx(styles.calDot, i < CALIBRATION.countIn && styles.calDotCount,
                                                    (calibrationState.phase === 'analysing' || (calibrationState.phase === 'running' && i < calibrationState.step)) && styles.calDotOn)} />
                                            ))}
                                        </div>
                                        <span className={styles.calPrompt} aria-live="polite">
                                            {calibrationState.phase === 'analysing' ? t('calibrationAnalysing')
                                                : calibrationState.phase === 'running' && calibrationState.step <= CALIBRATION.countIn ? t('calibrationCountIn') : t('calibrating')}
                                        </span>
                                        <button type="button" className={styles.secondary} onClick={input.cancelCalibration}>{t('cancel')}</button>
                                    </>) : (<>
                                        {calibration && (
                                            <span className={cx(styles.calStatus, styles.calStatusOk)}>{t('calibrated', { ms: calibration.latencyMs })}</span>
                                        )}
                                        {outcome && !outcome.ok && (
                                            <p className={styles.error} role="alert">
                                                {outcome.reason === 'tooFew' ? t('calFailedFew', { hits: outcome.hits, total: CALIBRATION.clicks })
                                                    : outcome.reason === 'hearsClick' ? t('calFailedHearsClick')
                                                    : t('calFailedIrregular', { hits: outcome.hits, total: CALIBRATION.clicks })}
                                                {outcome.reason !== 'hearsClick' && outcome.extra >= CALIBRATION.clicks / 3 && (<> {t('calExtraHint')}</>)}
                                                {' '}<HelpLink article="connect" section="problems" className={styles.helpLink}>{tHelp('troubleshoot')}</HelpLink>
                                            </p>
                                        )}
                                        {!calibration && <span className={styles.hint}>{t('calibrationHint', { secs: calibrationSecs })}</span>}
                                        <button type="button" className={calibration ? styles.secondary : styles.action} onClick={calibrate}>
                                            {calibration ? t('recalibrate') : t('calibrate')}
                                        </button>
                                    </>)}
                                </div>
                            </li>
                        </ol>

                        {/* Strictness lives on the result bar: changing it re-scores the pass in front of you. */}
                        <details className={styles.more}>
                            <summary>{t('moreOptions')}</summary>
                            {context === 'score' && (
                                <div className={styles.group}>
                                    <span className={styles.groupLabel}>{t('scoreOffset')}</span>
                                    <div className={styles.segmented} role="radiogroup" aria-label={t('scoreOffset')}>
                                        <button type="button" role="radio" aria-checked={input.scoreSyncAuto}
                                            className={cx(styles.seg, input.scoreSyncAuto && styles.segOn)}
                                            onClick={() => input.setScoreSyncAuto(true)}>{t('scoreOffsetAuto')}</button>
                                        <button type="button" role="radio" aria-checked={!input.scoreSyncAuto}
                                            className={cx(styles.seg, !input.scoreSyncAuto && styles.segOn)}
                                            onClick={() => input.setScoreSyncAuto(false)}>{t('scoreOffsetManual')}</button>
                                    </div>
                                    {/* On auto each pass gets its own best value (shown and adjustable in the result bar). */}
                                    {!input.scoreSyncAuto && (
                                    <div className={styles.row}>
                                            <div className={styles.stepper}>
                                                <button type="button" className={styles.step} aria-label={t('scoreOffsetLess')}
                                                    disabled={input.scoreOffsetMs <= -SCORE_OFFSET_MAX_MS}
                                                    onClick={() => input.setScoreOffset(input.scoreOffsetMs - SCORE_OFFSET_STEP)}>−</button>
                                                <span className={styles.stepValue} aria-live="polite">
                                                    {t('scoreOffsetValue', { ms: input.scoreOffsetMs > 0 ? `+${input.scoreOffsetMs}` : String(input.scoreOffsetMs) })}
                                                </span>
                                                <button type="button" className={styles.step} aria-label={t('scoreOffsetMore')}
                                                    disabled={input.scoreOffsetMs >= SCORE_OFFSET_MAX_MS}
                                                    onClick={() => input.setScoreOffset(input.scoreOffsetMs + SCORE_OFFSET_STEP)}>+</button>
                                            </div>
                                            {input.scoreOffsetMs !== 0 && (
                                                <button type="button" className={styles.link} onClick={() => input.setScoreOffset(0)}>{t('scoreOffsetReset')}</button>
                                            )}
                                    </div>
                                    )}
                                    <span className={styles.hint}>{input.scoreSyncAuto ? t('scoreOffsetAutoBest') : t('scoreOffsetHint')}</span>
                                </div>
                            )}
                            <div className={styles.group}>
                                <span className={styles.groupLabel}>{t('howItWorks')}</span>
                                <span className={styles.hint}>{t(context === 'score' ? 'scoreHint' : context === 'pattern' ? 'patternHint' : 'gridHint')}</span>
                                <span className={styles.hint}>{context === 'score' && inputHearsSpeakers(input.activeLabel, readAnswers()?.audio) ? t('micScoreMuted') : t('micHint')}</span>
                                <HelpLink article="evaluation" className={cx(styles.hint, styles.helpLink)}>{tHelp('howEvaluated')}</HelpLink>
                            </div>
                        </details>
                    </>)}
                </div>
            )}
        </div>
    );
}
