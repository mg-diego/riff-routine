"use client";

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { CHANNEL_MODES } from '@/lib/stretchWorklet';
import type { AudioPlayerState } from '@/hooks/useAudioPlayer';
import {
    CENTS, GAPS, NUDGE_S, SEMITONES, SPEED_MAX, SPEED_MIN, SPEED_PRESETS, TRAINER_EVERY, TRAINER_STEPS,
    clamp, clock, type AudioPractice,
} from '@/hooks/useAudioPractice';
import { Waveform } from './Waveform';
import styles from '../AudioPlayerPanel.module.css';

interface Props {
    player: AudioPlayerState;
    practice: AudioPractice;
    /** Extra cards after the markers (e.g. the recent and saved lists). */
    bottomExtra?: ReactNode;
}

/**
 * Waveform, transport, loop, speed / pitch / repeat / mix cards and markers over a loaded
 * recording. Pure view: the state lives in `useAudioPractice`, the file in `useAudioPlayer`.
 */
export function PracticeControls({ player, practice: p, bottomExtra }: Props) {
    const t = useTranslations('AudioPractice');
    const { track, playing, seek, livePosition } = player;
    if (!track) return null;
    const { duration, loop, markers, trainer: tr, speedPct, semitones, cents, gap, channelMode, zoom } = p;

    const pitchLabel = semitones === 0 ? t('pitchOriginal') : t('semitones', { n: semitones > 0 ? `+${semitones}` : String(semitones) });
    const nextStepIn = tr.every - (p.loopsDone % tr.every);

    return (<>
        <Waveform peaks={track.peaks} duration={duration} view={p.view} loop={loop} markers={markers}
            livePosition={livePosition} onSeek={seek} onLoopChange={p.onLoopDrawn} ariaLabel={t('waveform')} />

        <div className={styles.transport}>
            <div className={styles.group}>
                <button type="button" className={styles.iconBtn} onClick={() => seek(loop?.on ? loop.a : 0)} aria-label={t('toStart')} title={t('toStart')}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z" /></svg>
                </button>
                <button type="button" className={styles.iconBtn} onClick={() => seek(livePosition() - 5)} aria-label={t('back5')} title={t('back5')}>−5s</button>
                <button type="button" className={styles.play} onClick={p.togglePlay} aria-label={playing ? t('pause') : t('play')}>
                    {playing ? (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
                    ) : (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4" /></svg>
                    )}
                </button>
                <button type="button" className={styles.iconBtn} onClick={() => seek(livePosition() + 5)} aria-label={t('fwd5')} title={t('fwd5')}>+5s</button>
            </div>

            <div className={styles.group}>
                <button type="button" className={cx(styles.toggle, loop?.on && styles.toggleOn)} aria-pressed={!!loop?.on}
                    onClick={p.toggleLoop} disabled={!loop} title={t('loopTitle')}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
                    {t('loop')}
                </button>
                <button type="button" className={styles.secondarySm} onClick={() => p.setLoopEdge('a', livePosition())} title={t('setATitle')}>{t('setA')}</button>
                <button type="button" className={styles.secondarySm} onClick={() => p.setLoopEdge('b', livePosition())} title={t('setBTitle')}>{t('setB')}</button>
                <button type="button" className={cx(styles.toggle, zoom && styles.toggleOn)} aria-pressed={zoom} disabled={!loop}
                    onClick={() => p.setZoom(z => !z)}>{zoom ? t('zoomAll') : t('zoomLoop')}</button>
            </div>
        </div>

        {loop && (
            <div className={styles.loopEdges}>
                {(['a', 'b'] as const).map(edge => (
                    <span key={edge} className={styles.edge}>
                        <span className={styles.edgeLabel}>{edge.toUpperCase()}</span>
                        <button type="button" className={styles.step} aria-label={t('nudgeLess')} onClick={() => p.setLoopEdge(edge, loop[edge] - NUDGE_S)}>−</button>
                        <span className={styles.edgeValue}>{clock(loop[edge])}</span>
                        <button type="button" className={styles.step} aria-label={t('nudgeMore')} onClick={() => p.setLoopEdge(edge, loop[edge] + NUDGE_S)}>+</button>
                    </span>
                ))}
                <span className={styles.dim}>{t('loopLength', { s: (loop.b - loop.a).toFixed(1) })}</span>
                <button type="button" className={styles.link} onClick={p.clearLoop}>{t('clearLoop')}</button>
            </div>
        )}

        <div className={styles.grid}>
            <section className={styles.card}>
                <div className={styles.cardHead}>
                    <h3 className={styles.cardTitle}>{t('speed')}</h3>
                    <span className={styles.value}>{speedPct} %</span>
                </div>
                <input type="range" className={styles.range} min={SPEED_MIN} max={SPEED_MAX} step={1} value={speedPct}
                    onChange={e => p.setSpeedPct(Number(e.target.value))} aria-label={t('speed')} />
                <div className={styles.chips}>
                    {SPEED_PRESETS.map(v => (
                        <button key={v} type="button" className={cx(styles.chip, speedPct === v && styles.chipOn)} onClick={() => p.setSpeedPct(v)}>{v}</button>
                    ))}
                </div>
                <span className={styles.hint}>{t('speedHint')}</span>
            </section>

            <section className={styles.card}>
                <div className={styles.cardHead}>
                    <h3 className={styles.cardTitle}>{t('pitch')}</h3>
                    <span className={styles.value}>{pitchLabel}</span>
                </div>
                <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('semitonesLabel')}</span>
                    <div className={styles.stepper}>
                        <button type="button" className={styles.step} aria-label={t('semitoneDown')} disabled={semitones <= -SEMITONES} onClick={() => p.setSemitones(s => s - 1)}>−</button>
                        <span className={styles.stepValue}>{semitones > 0 ? `+${semitones}` : semitones}</span>
                        <button type="button" className={styles.step} aria-label={t('semitoneUp')} disabled={semitones >= SEMITONES} onClick={() => p.setSemitones(s => s + 1)}>+</button>
                    </div>
                </div>
                <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('centsLabel')}</span>
                    <div className={styles.stepper}>
                        <button type="button" className={styles.step} aria-label={t('centsDown')} disabled={cents <= -CENTS} onClick={() => p.setCents(c => clamp(c - 5, -CENTS, CENTS))}>−</button>
                        <span className={styles.stepValue}>{cents > 0 ? `+${cents}` : cents}</span>
                        <button type="button" className={styles.step} aria-label={t('centsUp')} disabled={cents >= CENTS} onClick={() => p.setCents(c => clamp(c + 5, -CENTS, CENTS))}>+</button>
                    </div>
                </div>
                {(semitones !== 0 || cents !== 0) && (
                    <button type="button" className={styles.link} onClick={() => { p.setSemitones(0); p.setCents(0); }}>{t('pitchReset')}</button>
                )}
            </section>

            <section className={styles.card}>
                <h3 className={styles.cardTitle}>{t('repeat')}</h3>
                <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('gap')}</span>
                    <div className={styles.segmented}>
                        {GAPS.map(g => (
                            <button key={g} type="button" className={cx(styles.seg, gap === g && styles.segOn)} onClick={() => p.setGap(g)}>
                                {g === 0 ? t('gapNone') : t('gapSeconds', { s: g })}
                            </button>
                        ))}
                    </div>
                </div>
                <label className={styles.check}>
                    <input type="checkbox" checked={tr.on} onChange={e => { p.setTrainer(v => ({ ...v, on: e.target.checked })); p.resetLoops(); }} />
                    {t('trainer')}
                </label>
                {tr.on && (<>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>{t('trainerStep')}</span>
                        <div className={styles.segmented}>
                            {TRAINER_STEPS.map(s => (
                                <button key={s} type="button" className={cx(styles.seg, tr.step === s && styles.segOn)} onClick={() => p.setTrainer(v => ({ ...v, step: s }))}>+{s} %</button>
                            ))}
                        </div>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>{t('trainerEvery')}</span>
                        <div className={styles.segmented}>
                            {TRAINER_EVERY.map(n => (
                                <button key={n} type="button" className={cx(styles.seg, tr.every === n && styles.segOn)} onClick={() => p.setTrainer(v => ({ ...v, every: n }))}>{n}</button>
                            ))}
                        </div>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>{t('trainerTarget')}</span>
                        <div className={styles.stepper}>
                            <button type="button" className={styles.step} aria-label={t('trainerTargetLess')} onClick={() => p.setTrainer(v => ({ ...v, target: clamp(v.target - 5, SPEED_MIN, SPEED_MAX) }))}>−</button>
                            <span className={styles.stepValue}>{tr.target} %</span>
                            <button type="button" className={styles.step} aria-label={t('trainerTargetMore')} onClick={() => p.setTrainer(v => ({ ...v, target: clamp(v.target + 5, SPEED_MIN, SPEED_MAX) }))}>+</button>
                        </div>
                    </div>
                    <span className={styles.status} aria-live="polite">
                        {!loop?.on ? t('trainerNeedsLoop')
                            : speedPct >= tr.target ? t('trainerDone', { pct: tr.target })
                            : t('trainerStatus', { loops: p.loopsDone, next: nextStepIn })}
                    </span>
                </>)}
            </section>

            <section className={styles.card}>
                <h3 className={styles.cardTitle}>{t('mix')}</h3>
                <div className={styles.segmentedWrap} role="radiogroup" aria-label={t('channels')}>
                    {CHANNEL_MODES.map(m => (
                        <button key={m} type="button" role="radio" aria-checked={channelMode === m}
                            className={cx(styles.seg, channelMode === m && styles.segOn)} onClick={() => p.setChannelMode(m)}>
                            {t(`channel.${m}`)}
                        </button>
                    ))}
                </div>
                <span className={styles.hint}>{t(`channelHint.${channelMode}`)}</span>
                <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('volume')}</span>
                    <input type="range" className={styles.range} min={0} max={1} step={0.01} value={player.volume}
                        onChange={e => player.setVolume(Number(e.target.value))} aria-label={t('volume')} />
                </div>
            </section>
        </div>

        <div className={styles.bottom}>
            <section className={styles.card}>
                <div className={styles.cardHead}>
                    <h3 className={styles.cardTitle}>{t('markers')}</h3>
                    <button type="button" className={styles.secondarySm} onClick={p.addMarker}>{t('addMarker')}</button>
                </div>
                {markers.length === 0 ? (
                    <span className={styles.hint}>{t('markersEmpty')}</span>
                ) : (
                    <ul className={styles.markers}>
                        {markers.map((m, i) => (
                            <li key={`${m.t}-${i}`} className={styles.marker}>
                                <button type="button" className={styles.markerTime} onClick={() => seek(m.t)} title={t('goTo')}>{clock(m.t)}</button>
                                <input className={styles.markerName} value={m.name} maxLength={40} aria-label={t('markerName')}
                                    onChange={e => p.setMarkers(prev => prev.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                                <button type="button" className={styles.link} onClick={() => p.loopToNext(i)}>{t('loopToNext')}</button>
                                <button type="button" className={styles.iconBtn} aria-label={t('removeMarker')} title={t('removeMarker')}
                                    onClick={() => p.setMarkers(prev => prev.filter((_, j) => j !== i))}>
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
            {bottomExtra}
        </div>
    </>);
}
