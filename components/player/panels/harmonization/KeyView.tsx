"use client";

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import * as Tone from 'tone';
import { SCALES } from '@/lib/constants';
import { chordDbKey, prettyNote, scaleDegrees, strumVoicing, type ChordSize, type DiatonicChord } from '@/lib/harmony';
import { KEY_NAMES, notePc } from '@/lib/composition';
import { COMPOSABLE_SCALES } from '@/lib/progressions';
import { openTool } from '@/lib/toolLinks';
import { positionNotes } from '@/lib/chordVoicing';
import { MiniFretboard } from '@/components/player/MiniFretboard';
import type { useAudioSynth } from '@/hooks/useAudioSynth';
import type { useChordDiagrams } from '@/hooks/useChordDiagrams';
import { cx } from '@/lib/cx';
import styles from '../HarmonizationPanel.module.css';

interface KeyViewProps {
    rootPc: number;
    scaleKey: string;
    scaleName: string;
    chords: DiatonicChord[];
    size: ChordSize;
    selectedDegree: number;
    onSelectDegree: (degree: number) => void;
    audio: ReturnType<typeof useAudioSynth>;
    diagrams: ReturnType<typeof useChordDiagrams>;
    allowLeave: boolean;
    onPractice: () => void;
}

/** Roots the chord dictionary lists (sharps and flats, no double accidentals). */
const DICTIONARY_ROOTS = new Set(['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B']);

export function KeyView({ rootPc, scaleKey, scaleName, chords, size, selectedDegree, onSelectDegree, audio, diagrams, allowLeave, onPractice }: KeyViewProps) {
    const t = useTranslations('HarmonizationPanel');
    // Voicing shown, remembered per chord so picking another chord starts from its lowest one.
    const [shownPosition, setShownPosition] = useState({ chord: '', index: 0 });

    const { ensure } = diagrams;
    useEffect(() => { ensure(chords.map(chordDbKey)); }, [chords, ensure]);

    const selected = chords[selectedDegree] ?? chords[0] ?? null;
    const positions = diagrams.get(selected && chordDbKey(selected));
    const positionIndex = shownPosition.chord === selected?.name ? shownPosition.index : 0;
    const setPositionIndex = (update: (i: number) => number) =>
        setShownPosition({ chord: selected?.name ?? '', index: update(positionIndex) });
    const position = positions?.length ? positions[Math.min(positionIndex, positions.length - 1)] : null;

    const degrees = scaleDegrees(rootPc, scaleKey);
    const keyName = prettyNote(degrees[0]?.note ?? '');
    const isFunctional = chords.some(c => c.fn !== null);
    const target: string | undefined = SCALES[scaleKey]?.target;
    const composeMode = COMPOSABLE_SCALES[scaleKey];

    const hear = async (chord: DiatonicChord) => {
        await Tone.start();
        const voicing = diagrams.get(chordDbKey(chord))?.[chord === selected ? Math.min(positionIndex, (positions?.length ?? 1) - 1) : 0];
        audio.playNotesAt(voicing ? positionNotes(voicing) : strumVoicing(chord), Tone.now(), { strum: 0.035, duration: 2.2 });
    };

    const pick = (chord: DiatonicChord) => {
        onSelectDegree(chord.degree);
        hear(chord);
    };

    /** Every position and inversion of the chord, in the dictionary (keeps the key's spelling when it can). */
    const openInDictionary = (chord: DiatonicChord) => {
        const { root, suffix } = chordDbKey(chord);
        openTool('chords', { root: DICTIONARY_ROOTS.has(chord.root) ? chord.root : root, type: suffix });
    };

    const composeHere = () => {
        if (!composeMode) return;
        openTool('composition', {
            key: KEY_NAMES[composeMode].find(k => notePc(k) === rootPc),
            tonality: composeMode,
            sevenths: size === 'tetrads' ? 1 : 0,
        });
    };

    if (!selected) return null;

    return (
        <div className={styles.body}>
            {/* The scale the chords come from */}
            <div className={styles.scaleStrip}>
                <span className={styles.groupLabel}>{t('scaleNotes', { key: keyName, scale: scaleName })}</span>
                <ol className={styles.scaleNotes}>
                    {degrees.map((d, i) => (
                        <li key={i} className={cx(styles.scaleNote, i === selected.degree && styles.scaleNoteActive)}>
                            <span className={styles.scaleNoteName}>{prettyNote(d.note)}</span>
                            <span className={styles.scaleNoteDegree}>{d.interval}</span>
                        </li>
                    ))}
                </ol>
            </div>

            {/* One card per degree: tap to hear it and see it on the neck */}
            <div className={styles.chordGrid} role="listbox" aria-label={t('chordsLabel')}>
                {chords.map(chord => (
                    <button
                        key={chord.degree}
                        role="option"
                        aria-selected={chord.degree === selected.degree}
                        onClick={() => pick(chord)}
                        className={cx(styles.chordCard, chord.degree === selected.degree && styles.chordCardActive)}
                        data-fn={chord.fn ?? undefined}
                    >
                        <span className={styles.chordRoman}>{chord.roman}</span>
                        <span className={styles.chordName}>{prettyNote(chord.name)}</span>
                        {chord.fn && <span className={styles.chordFn}>{t(`functions.${chord.fn}`)}</span>}
                    </button>
                ))}
            </div>

            {isFunctional ? (
                <ul className={styles.legend}>
                    {(['tonic', 'subdominant', 'dominant'] as const).map(fn => (
                        <li key={fn} className={styles.legendItem} data-fn={fn}>
                            <span className={styles.legendDot} />
                            <strong>{t(`functions.${fn}`)}</strong> {t(`functionHints.${fn}`)}
                        </li>
                    ))}
                </ul>
            ) : (
                <p className={styles.hint}>{t('modalHint', { target: target ?? '' })}</p>
            )}

            {/* The selected chord in detail */}
            <div className={styles.detail}>
                <div className={styles.detailInfo}>
                    <div className={styles.detailHead}>
                        <span className={styles.detailName}>{prettyNote(selected.name)}</span>
                        <span className={styles.detailMeta}>
                            {selected.roman}
                            {selected.fn && <> · {t(`functions.${selected.fn}`)}</>}
                        </span>
                    </div>

                    <div className={styles.group}>
                        <span className={styles.groupLabel}>{t('chordTones')}</span>
                        <ul className={styles.tones} style={{ gridTemplateColumns: `repeat(${selected.tones.length}, minmax(0, 1fr))` }}>
                            {selected.tones.map(tone => (
                                <li key={tone.interval} className={styles.tone}>
                                    <span className={styles.toneNote}>{prettyNote(tone.note)}</span>
                                    <span className={styles.toneInterval}>{tone.interval}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className={styles.actions}>
                        <button onClick={() => hear(selected)} disabled={!audio.isLoaded} className={styles.secondaryButton}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                            </svg>
                            {audio.isLoaded ? t('hear') : t('loadingSounds')}
                        </button>
                        {allowLeave && (
                            <button onClick={() => openInDictionary(selected)} className={styles.linkButton}>
                                {t('allPositions')}
                                <span aria-hidden="true">→</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className={styles.detailDiagram}>
                    {positions === undefined ? (
                        <p className={styles.hint}>{t('loadingDiagram')}</p>
                    ) : position ? (
                        <>
                            <MiniFretboard
                                positionData={position}
                                rootNote={selected.root}
                                chordDisplayMode="fingers"
                                playRealSound={audio.playRealSound}
                            />
                            <div className={styles.positionNav}>
                                <button
                                    onClick={() => setPositionIndex(i => Math.max(0, i - 1))}
                                    disabled={positionIndex === 0}
                                    className={styles.iconButton}
                                    aria-label={t('prevPosition')}
                                >
                                    &#10094;
                                </button>
                                <span className={styles.positionLabel}>
                                    {t('position', { current: Math.min(positionIndex, positions.length - 1) + 1, total: positions.length })}
                                </span>
                                <button
                                    onClick={() => setPositionIndex(i => Math.min(positions.length - 1, i + 1))}
                                    disabled={positionIndex >= positions.length - 1}
                                    className={styles.iconButton}
                                    aria-label={t('nextPosition')}
                                >
                                    &#10095;
                                </button>
                            </div>
                        </>
                    ) : (
                        <p className={styles.hint}>{t('noDiagram')}</p>
                    )}
                </div>
            </div>

            {/* Understanding the key is the first step: drill it, then write with it */}
            <div className={styles.nextSteps}>
                <span className={styles.groupLabel}>{t('nextSteps.label')}</span>
                <div className={styles.nextStepsActions}>
                    <button onClick={onPractice} className={styles.secondaryButton}>{t('nextSteps.practice')}</button>
                    {allowLeave && composeMode && (
                        <button onClick={composeHere} className={styles.secondaryButton}>
                            {t('nextSteps.compose', { key: `${keyName} ${scaleName}` })}
                        </button>
                    )}
                </div>
                {/* Why there is no "compose" here (the how-to is in the panel's ⓘ) */}
                {allowLeave && !composeMode && <p className={styles.hint}>{t('nextSteps.modalHint')}</p>}
            </div>
        </div>
    );
}
