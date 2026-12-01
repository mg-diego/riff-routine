"use client";

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { chordDbKey, harmonize, prettyNote, spellScale, strumVoicing, type ChordSize, type DiatonicChord } from '@/lib/harmony';
import { COMPOSABLE_SCALES, DEGREE_PROGRESSIONS, drillToSketchChords, keyForLoop, type TransposeMode } from '@/lib/progressions';
import { encodeChords, KEY_NAMES, notePc } from '@/lib/composition';
import { openTool } from '@/lib/toolLinks';
import { positionNotes } from '@/lib/chordVoicing';
import { MiniFretboard } from '@/components/player/MiniFretboard';
import { useProgressionLoop, type StrumPattern } from '@/hooks/useProgressionLoop';
import type { useAudioSynth } from '@/hooks/useAudioSynth';
import type { useChordDiagrams } from '@/hooks/useChordDiagrams';
import type { PracticeSettings } from '../HarmonizationPanel';
import { cx } from '@/lib/cx';
import styles from '../HarmonizationPanel.module.css';

const BPM_MIN = 40;
const BPM_MAX = 200;
const BEATS_OPTIONS = [2, 4];
const STRUMS: StrumPattern[] = ['whole', 'half', 'quarter'];
const TRANSPOSE_MODES: TransposeMode[] = ['off', 'fourths', 'fifths'];
const EVERY_OPTIONS = [1, 2, 4];

interface PracticeViewProps {
    rootPc: number;
    scaleKey: string;
    scaleName: string;
    size: ChordSize;
    /** Chords of the base key (for the progression labels). */
    chords: DiatonicChord[];
    settings: PracticeSettings;
    onSettingsChange: (patch: Partial<PracticeSettings>) => void;
    audio: ReturnType<typeof useAudioSynth>;
    diagrams: ReturnType<typeof useChordDiagrams>;
    allowLeave: boolean;
}

export function PracticeView({ rootPc, scaleKey, scaleName, size, chords, settings, onSettingsChange, audio, diagrams, allowLeave }: PracticeViewProps) {
    const t = useTranslations('HarmonizationPanel.practice');
    const pn = useTranslations('Progressions');

    const progression = DEGREE_PROGRESSIONS.find(p => p.id === settings.progressionId) ?? DEGREE_PROGRESSIONS[0];
    const { degrees } = progression;
    const { transpose, transposeEvery } = settings;

    /** The chord a given step of a given pass plays (the key moves when transposing). */
    const chordAt = useCallback((step: number, loop: number) => {
        const key = keyForLoop(rootPc, loop, transpose, transposeEvery);
        return harmonize(key, scaleKey, size)[degrees[step % degrees.length]];
    }, [rootPc, transpose, transposeEvery, scaleKey, size, degrees]);

    const { getLatest } = diagrams;
    const notesFor = useCallback((step: number, loop: number) => {
        const chord = chordAt(step, loop);
        if (!chord) return [];
        // Strum the voicing shown in the diagram when it's loaded, so ear and eye agree.
        const shown = getLatest(chordDbKey(chord))?.[0];
        return shown ? positionNotes(shown) : strumVoicing(chord);
    }, [chordAt, getLatest]);

    const loopConfig = useMemo(() => ({
        bpm: settings.bpm,
        beats: degrees.map(() => settings.beatsPerChord),
        strum: settings.strum,
        click: settings.click,
        notesFor,
    }), [settings.bpm, settings.beatsPerChord, degrees, settings.strum, settings.click, notesFor]);

    const { isPlaying, position, start, stop } = useProgressionLoop(loopConfig, audio.playNotesAt);

    // Switching progression mid-loop restarts it from the first chord instead of landing mid-way.
    const playingRef = useRef(isPlaying);
    useEffect(() => { playingRef.current = isPlaying; }, [isPlaying]);
    useEffect(() => { if (playingRef.current) start(); }, [progression.id, start]);

    const step = position?.step ?? 0;
    const loop = position?.loop ?? 0;
    const nextStep = (step + 1) % degrees.length;
    const nextLoop = nextStep === 0 ? loop + 1 : loop;

    const currentKey = keyForLoop(rootPc, loop, transpose, transposeEvery);
    const nextKey = keyForLoop(rootPc, nextLoop, transpose, transposeEvery);
    const currentChords = useMemo(() => harmonize(currentKey, scaleKey, size), [currentKey, scaleKey, size]);
    const nextChords = useMemo(() => harmonize(nextKey, scaleKey, size), [nextKey, scaleKey, size]);
    const current = currentChords[degrees[step]];
    const next = nextChords[degrees[nextStep]];
    const keyChanges = nextKey !== currentKey;

    // Voicings for the key that is sounding and the one coming next.
    const { ensure } = diagrams;
    useEffect(() => { ensure([...currentChords, ...nextChords].map(chordDbKey)); }, [currentChords, nextChords, ensure]);

    const currentDiagram = diagrams.get(current && chordDbKey(current))?.[0] ?? null;
    const nextDiagram = diagrams.get(next && chordDbKey(next))?.[0] ?? null;
    const keyName = prettyNote(spellScale(currentKey, scaleKey)[0] ?? '');
    const nextKeyName = prettyNote(spellScale(nextKey, scaleKey)[0] ?? '');

    /** The drill in the base key, as the first section of a new song (major and minor only). */
    const composeMode = COMPOSABLE_SCALES[scaleKey];
    const songChords = composeMode ? drillToSketchChords(rootPc, scaleKey, size, degrees, settings.beatsPerChord) : null;
    const composeWithIt = () => {
        if (!composeMode || !songChords) return;
        stop();
        openTool('composition', {
            key: KEY_NAMES[composeMode].find(k => notePc(k) === rootPc),
            tonality: composeMode,
            prog: encodeChords(songChords),
            sevenths: size === 'tetrads' ? 1 : 0,
        });
    };

    const romansFor = (degs: number[]) => degs.map(d => chords[d]?.roman ?? '').join(' – ');
    const setBpm = (bpm: number) => onSettingsChange({ bpm: Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm) || BPM_MIN)) });

    return (
        <div className={cx(styles.body, styles.practice)}>
            {/* Left: what to loop and how */}
            <div className={styles.practiceSettings}>
                <div className={styles.group}>
                    <span className={styles.groupLabel} id="harm-prog">{t('progression')}</span>
                    <div className={styles.progressionList} role="radiogroup" aria-labelledby="harm-prog">
                        {DEGREE_PROGRESSIONS.map(p => (
                            <button
                                key={p.id}
                                role="radio"
                                aria-checked={p.id === progression.id}
                                onClick={() => onSettingsChange({ progressionId: p.id })}
                                className={cx(styles.progressionOption, p.id === progression.id && styles.progressionOptionActive)}
                            >
                                <span className={styles.progressionName}>{pn(p.id)}</span>
                                <span className={styles.progressionRomans}>{romansFor(p.degrees)}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className={styles.settingsRow}>
                    <div className={styles.group}>
                        <span className={styles.groupLabel}>{t('tempo')}</span>
                        <div className={styles.stepper}>
                            <button onClick={() => setBpm(settings.bpm - 5)} className={styles.iconButton} aria-label={t('slower')}>−</button>
                            <input
                                type="number"
                                min={BPM_MIN}
                                max={BPM_MAX}
                                value={settings.bpm}
                                onChange={e => onSettingsChange({ bpm: Number(e.target.value) })}
                                onBlur={e => setBpm(Number(e.target.value))}
                                className={styles.bpmInput}
                                aria-label={t('tempo')}
                            />
                            <span className={styles.bpmUnit}>BPM</span>
                            <button onClick={() => setBpm(settings.bpm + 5)} className={styles.iconButton} aria-label={t('faster')}>+</button>
                        </div>
                    </div>

                    <div className={styles.group}>
                        <span className={styles.groupLabel} id="harm-beats">{t('beatsPerChord')}</span>
                        <div className={styles.segmented} role="radiogroup" aria-labelledby="harm-beats">
                            {BEATS_OPTIONS.map(n => (
                                <button
                                    key={n}
                                    role="radio"
                                    aria-checked={settings.beatsPerChord === n}
                                    onClick={() => onSettingsChange({ beatsPerChord: n, strum: n === 2 && settings.strum === 'half' ? 'whole' : settings.strum })}
                                    className={cx(styles.segment, settings.beatsPerChord === n && styles.segmentActive)}
                                >
                                    {n}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className={styles.group}>
                    <span className={styles.groupLabel} id="harm-strum">{t('strum')}</span>
                    <div className={styles.chips} role="radiogroup" aria-labelledby="harm-strum">
                        {STRUMS.map(s => (
                            <button
                                key={s}
                                role="radio"
                                aria-checked={settings.strum === s}
                                onClick={() => onSettingsChange({ strum: s })}
                                className={cx(styles.chip, settings.strum === s && styles.chipActive)}
                            >
                                {t(`strums.${s}`)}
                            </button>
                        ))}
                        <button
                            role="switch"
                            aria-checked={settings.click}
                            onClick={() => onSettingsChange({ click: !settings.click })}
                            className={cx(styles.chip, settings.click && styles.chipActive)}
                        >
                            {t('click')}
                        </button>
                    </div>
                </div>

                <div className={styles.group}>
                    <span className={styles.groupLabel} id="harm-transpose">{t('transpose')}</span>
                    <div className={styles.chips} role="radiogroup" aria-labelledby="harm-transpose">
                        {TRANSPOSE_MODES.map(m => (
                            <button
                                key={m}
                                role="radio"
                                aria-checked={transpose === m}
                                onClick={() => onSettingsChange({ transpose: m })}
                                className={cx(styles.chip, transpose === m && styles.chipActive)}
                            >
                                {t(`transposeModes.${m}`)}
                            </button>
                        ))}
                    </div>
                    {transpose !== 'off' && (
                        <div className={styles.everyRow}>
                            <span className={styles.hint}>{t('every')}</span>
                            <div className={styles.segmented}>
                                {EVERY_OPTIONS.map(n => (
                                    <button
                                        key={n}
                                        aria-pressed={transposeEvery === n}
                                        onClick={() => onSettingsChange({ transposeEvery: n })}
                                        className={cx(styles.segment, transposeEvery === n && styles.segmentActive)}
                                    >
                                        {t('loops', { count: n })}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Right: the stage you read while playing */}
            <div className={styles.stage}>
                <div className={styles.stageTop}>
                    <span className={styles.groupLabel}>{t('currentKey')}</span>
                    <span className={styles.stageKey}>{keyName} {scaleName}</span>
                    {isPlaying && <span className={styles.stageLoop}>{t('loop', { count: loop + 1 })}</span>}
                </div>

                <div className={styles.nowNext}>
                    <div className={styles.now}>
                        <span className={styles.nowRoman}>{current?.roman}</span>
                        <span className={styles.nowName}>{current ? prettyNote(current.name) : '—'}</span>
                        <div className={styles.beats} aria-hidden="true">
                            {Array.from({ length: settings.beatsPerChord }).map((_, i) => (
                                <span key={i} className={cx(styles.beatDot, isPlaying && position?.beat === i && styles.beatDotOn)} />
                            ))}
                        </div>
                    </div>
                    <div className={styles.next}>
                        <span className={styles.groupLabel}>{t('next')}</span>
                        <span className={styles.nextName}>{next ? prettyNote(next.name) : '—'}</span>
                        <span className={styles.nextRoman}>
                            {next?.roman}
                            {keyChanges && <> · {t('newKey', { key: nextKeyName })}</>}
                        </span>
                    </div>
                </div>

                <ol className={styles.bars}>
                    {degrees.map((d, i) => (
                        <li key={i} className={cx(styles.bar, i === step && styles.barActive)}>
                            <span className={styles.barName}>{currentChords[d] ? prettyNote(currentChords[d].name) : ''}</span>
                            <span className={styles.barRoman}>{currentChords[d]?.roman}</span>
                        </li>
                    ))}
                </ol>

                <div className={styles.stageDiagrams}>
                    <div className={styles.stageDiagram}>
                        {currentDiagram && current && (
                            <MiniFretboard positionData={currentDiagram} rootNote={current.root} chordDisplayMode="fingers" playRealSound={audio.playRealSound} />
                        )}
                    </div>
                    <div className={cx(styles.stageDiagram, styles.stageDiagramNext)}>
                        {nextDiagram && next && (
                            <MiniFretboard positionData={nextDiagram} rootNote={next.root} chordDisplayMode="fingers" playRealSound={audio.playRealSound} />
                        )}
                    </div>
                </div>

                <div className={styles.actions}>
                    <button onClick={() => (isPlaying ? stop() : start())} disabled={!audio.isLoaded} className={styles.playButton}>
                        {isPlaying ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <rect x="6" y="6" width="12" height="12" rx="1.5" />
                            </svg>
                        ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" />
                            </svg>
                        )}
                        {isPlaying ? t('stop') : audio.isLoaded ? t('play') : t('loading')}
                    </button>
                    {allowLeave && songChords && (
                        <button onClick={composeWithIt} className={styles.secondaryButton}>{t('compose')}</button>
                    )}
                </div>
                <p className={styles.hint}>{t('hint')}</p>
            </div>
        </div>
    );
}
