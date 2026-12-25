"use client";

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { midiNoteName } from '@/lib/noteNames';
import { A4_MAX, A4_MIN, NEEDLE_RANGE_CENTS, TUNER_MODES, TUNINGS, isTunerMode, midiToHz } from '@/lib/tuner';
import { isAudioInputSupported, type LineInputState } from '@/hooks/useLineInput';
import { useSidePanel } from '@/hooks/useSidePanel';
import { useTuner } from '@/hooks/useTuner';
import { useAudioSynth } from '@/hooks/useAudioSynth';
import styles from './TunerControls.module.css';

function ForkIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 3v7a3 3 0 0 0 6 0V3" /><path d="M12 13v8" /><path d="M10 21h4" />
        </svg>
    );
}

/** Note name without its octave ("Mi2" → "Mi"). */
const pitchClass = (midi: number, names: string[]) => names[((Math.round(midi) % 12) + 12) % 12] ?? '?';

/** The open panel: listens only while mounted, so a closed tuner costs nothing. */
function TunerPanel({ input, alignEnd = false, style }: { input: LineInputState; alignEnd?: boolean; style?: CSSProperties }) {
    const t = useTranslations('Tuner');
    const tl = useTranslations('LineInput');
    const names = t('noteNames').split(',');
    const tuner = useTuner(input, true);
    const { playFrequency } = useAudioSynth();
    const { reading, released, mode, a4, lockedString } = tuner;
    const on = input.status === 'on';
    const strings = mode === 'chromatic' ? null : TUNINGS[mode];

    const cents = reading ? Math.max(-NEEDLE_RANGE_CENTS, Math.min(NEEDLE_RANGE_CENTS, reading.cents)) : 0;
    const needlePct = 50 + (cents / NEEDLE_RANGE_CENTS) * 50;
    const live = !!reading && !released;
    const rounded = reading ? Math.round(reading.cents) : 0;

    const playString = (i: number) => {
        if (!strings) return;
        void playFrequency(midiToHz(strings[i], a4));
        tuner.setLockedString(lockedString === i ? null : i);
    };

    return (
        <div className={cx(styles.popover, alignEnd && styles.popoverEnd)} style={style} role="dialog" aria-label={t('title')}>
            <div className={styles.head}>
                <span className={styles.title}>{t('title')}</span>
                <div className={styles.stepper} title={t('a4Hint')}>
                    <button type="button" className={styles.step} aria-label={t('a4Less')} disabled={a4 <= A4_MIN}
                        onClick={() => tuner.setA4(a4 - 1)}>−</button>
                    <span className={styles.stepValue}>{t('a4', { hz: a4 })}</span>
                    <button type="button" className={styles.step} aria-label={t('a4More')} disabled={a4 >= A4_MAX}
                        onClick={() => tuner.setA4(a4 + 1)}>+</button>
                </div>
            </div>

            <select className={styles.select} value={mode} aria-label={t('tuning')}
                onChange={e => { if (isTunerMode(e.target.value)) tuner.setMode(e.target.value); }}>
                {TUNER_MODES.map(id => (
                    <option key={id} value={id}>
                        {t(`tunings.${id}`)}{id !== 'chromatic' ? ` · ${TUNINGS[id].map(m => pitchClass(m, names)).join(' ')}` : ''}
                    </option>
                ))}
            </select>

            {!on ? (
                <div className={styles.group}>
                    <p className={styles.intro}>{t('intro')}</p>
                    {input.error && <p className={styles.error} role="alert">{tl(`errors.${input.error}`)}</p>}
                    <button type="button" className={styles.action} disabled={input.status === 'connecting'}
                        onClick={() => void input.connect()}>
                        {input.status === 'connecting' ? tl('connecting') : t('connect')}
                    </button>
                </div>
            ) : (
                <div className={cx(styles.display, !live && styles.displayIdle)} aria-live="polite">
                    <div className={styles.readout}>
                        <span className={cx(styles.note, live && reading?.inTune && styles.noteInTune)}>
                            {reading ? midiNoteName(reading.target.midi, names) : '—'}
                        </span>
                        <span className={styles.cents}>
                            {reading ? t('cents', { cents: rounded > 0 ? `+${rounded}` : String(rounded) }) : t('playString')}
                        </span>
                    </div>
                    <div className={styles.scale} aria-hidden="true">
                        <span className={styles.zone} />
                        <span className={cx(styles.tick, styles.tickCenter)} />
                        <span className={styles.tick} style={{ left: '25%' }} />
                        <span className={styles.tick} style={{ left: '75%' }} />
                        {reading && (
                            <span className={cx(styles.needle, live && reading.inTune && styles.needleInTune)}
                                style={{ left: `${needlePct}%` }} />
                        )}
                    </div>
                    <div className={styles.scaleLabels} aria-hidden="true">
                        <span>{t('flat')}</span><span>{t('sharp')}</span>
                    </div>
                    <p className={cx(styles.hint, live && reading?.inTune && styles.hintInTune)}>
                        {!reading ? t('playStringHint')
                            : !live ? t('released')
                            : reading.inTune ? t('inTune')
                            : reading.cents < 0 ? t('tooLow') : t('tooHigh')}
                        {reading && live && <span className={styles.hz}> · {t('hz', { hz: reading.hz.toFixed(1) })}</span>}
                    </p>
                </div>
            )}

            {strings && (
                <div className={styles.group}>
                    <div className={styles.stringsHead}>
                        <span className={styles.groupLabel}>{t('strings')}</span>
                        {lockedString !== null && (
                            <button type="button" className={styles.link} onClick={() => tuner.setLockedString(null)}>{t('auto')}</button>
                        )}
                    </div>
                    <div className={styles.strings}>
                        {strings.map((m, i) => {
                            const isTarget = live && reading?.target.string === i;
                            return (
                                <button key={i} type="button" onClick={() => playString(i)} aria-pressed={lockedString === i}
                                    title={t('stringTitle', { note: midiNoteName(m, names) })}
                                    className={cx(styles.string, isTarget && styles.stringTarget,
                                        isTarget && reading?.inTune && styles.stringInTune, lockedString === i && styles.stringLocked)}>
                                    <span>{pitchClass(m, names)}</span>
                                    <span className={styles.octave}>{Math.floor(m / 12) - 1}</span>
                                </button>
                            );
                        })}
                    </div>
                    <span className={styles.hintSmall}>{lockedString !== null ? t('lockedHint') : t('stringsHint')}</span>
                </div>
            )}
        </div>
    );
}

/** "Tuner" pill for the player header; the panel uses the same input as "Evaluate my playing". */
/** `compact`: icon only. `sidebar`: the same, in the practice room's sidebar (its panel opens beside it). */
export function TunerControls({ input, compact = false, sidebar = false }: { input: LineInputState; compact?: boolean; sidebar?: boolean }) {
    const t = useTranslations('Tuner');
    const [open, setOpen] = useState(false);
    const [supported] = useState(isAudioInputSupported);
    const rootRef = useRef<HTMLDivElement>(null);
    const sidePanel = useSidePanel(open, sidebar, rootRef);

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

    if (!supported) return null;

    // Never disabled: without the input the panel still connects it and plays reference notes.
    const ready = input.status === 'on';

    return (
        <div ref={rootRef} className={cx(styles.root, sidebar && styles.rootSidebar)}>
            <button type="button" className={cx(styles.pill, ready && styles.pillReady, compact && styles.pillCompact, sidebar && styles.pillSidebar)} onClick={() => setOpen(!open)}
                aria-expanded={open} aria-haspopup="dialog" aria-label={t('button')} title={ready ? t('buttonTitle') : t('buttonTitleNoInput')}>
                <ForkIcon />
                {!compact && <span>{t('button')}</span>}
            </button>
            {/* In the header (compact) it sits at the right end: open leftwards, or the sidebar covers it. */}
            {open && <TunerPanel input={input} alignEnd={compact} style={sidePanel} />}
        </div>
    );
}
