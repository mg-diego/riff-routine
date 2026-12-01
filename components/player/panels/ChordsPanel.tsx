"use client";

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Fretboard } from '@/components/player/Fretboard';
import { MiniFretboard } from '@/components/player/MiniFretboard';
import { getChordData, getChordOptions } from '@/app/actions/chords';
import { useAudioSynth } from '@/hooks/useAudioSynth';
import { BASIC_SUFFIXES, FLAT_NOTES, SHARP_NOTES, STANDARD_TUNING } from '@/lib/constants';
import { sortPositions, toPositionData, type RawChordPosition } from '@/lib/chordVoicing';
import { clearToolParams } from '@/lib/toolLinks';
import { cx } from '@/lib/cx';
import styles from './ChordsPanel.module.css';

type Spelling = 'sharp' | 'flat';
type Family = 'triads' | 'sevenths' | 'sixths' | 'extended';

const FAMILIES: Family[] = ['triads', 'sevenths', 'sixths', 'extended'];

/** Which group a database suffix is listed under when every type is shown. */
const familyOf = (suffix: string): Family =>
    /^m?6|add9/.test(suffix) ? 'sixths'
        : /9|11|13/.test(suffix) ? 'extended'
            : suffix.includes('7') ? 'sevenths'
                : 'triads';

/** The usual chords first inside each group; the rest follow alphabetically. */
const PREFERRED_ORDER = [
    'major', 'm', 'dim', 'aug', 'sus2', 'sus4', '5',
    '7', 'm7', 'maj7', 'm7b5', 'dim7', 'mmaj7', '7sus4', '7sus2',
    '6', 'm6', 'add9', '6add9', 'm6add9',
    '9', 'm9', 'maj9', '11', 'm11', '13', 'm13', '7b9', '7#9',
];
const orderOf = (s: string) => { const i = PREFERRED_ORDER.indexOf(s); return i === -1 ? 999 : i; };

/** Degrees of the chords whose notes the panel can spell out (others just show the diagram). */
const SUFFIX_DEGREES: Record<string, string[]> = {
    major: ['1', '3', '5'], m: ['1', '♭3', '5'], dim: ['1', '♭3', '♭5'], aug: ['1', '3', '♯5'],
    sus2: ['1', '2', '5'], sus4: ['1', '4', '5'], '5': ['1', '5'],
    '7': ['1', '3', '5', '♭7'], m7: ['1', '♭3', '5', '♭7'], maj7: ['1', '3', '5', '7'], mmaj7: ['1', '♭3', '5', '7'],
    m7b5: ['1', '♭3', '♭5', '♭7'], dim7: ['1', '♭3', '♭5', '♭♭7'], aug7: ['1', '3', '♯5', '♭7'], augmaj7: ['1', '3', '♯5', '7'],
    '7b5': ['1', '3', '♭5', '♭7'], '7sus4': ['1', '4', '5', '♭7'], '7sus2': ['1', '2', '5', '♭7'],
    '6': ['1', '3', '5', '6'], m6: ['1', '♭3', '5', '6'], add9: ['1', '3', '5', '9'],
    '9': ['1', '3', '5', '♭7', '9'], m9: ['1', '♭3', '5', '♭7', '9'], maj9: ['1', '3', '5', '7', '9'],
};
const DEGREE_SEMITONES: Record<string, number> = {
    '1': 0, '2': 2, '♭3': 3, '3': 4, '4': 5, '♭5': 6, '5': 7, '♯5': 8, '6': 9, '♭♭7': 9, '♭7': 10, '7': 11, '9': 2,
};

const pcOf = (note: string) => {
    const i = SHARP_NOTES.indexOf(note);
    return i !== -1 ? i : FLAT_NOTES.indexOf(note);
};
const pretty = (text: string) => text.replace(/b/g, '♭').replace(/#/g, '♯');
/** "Bb" → "B♭" (only the accidental after the letter). */
const prettyRoot = (root: string) => root[0] + pretty(root.slice(1));
const prettySuffix = (suffix: string) => (suffix === 'major' ? '' : pretty(suffix));

export function ChordsPanel() {
    const t = useTranslations('ChordsPanel');
    const [optionsMap, setOptionsMap] = useState<Record<string, string[]>>({});

    // Opened from harmonization or composition ("all positions"): start on that chord. Types
    // beyond the basic ones only show in the "all types" list.
    const searchParams = useSearchParams();
    const [linked] = useState(() => {
        const root = searchParams.get('root');
        const type = searchParams.get('type');
        if (!root || pcOf(root) === -1) return null;
        return { root, type: type && /^[\w#]{1,12}$/.test(type) ? type : 'major' };
    });

    const [spelling, setSpelling] = useState<Spelling>(linked?.root.includes('b') ? 'flat' : 'sharp');
    const [rootPc, setRootPc] = useState(linked ? pcOf(linked.root) : 0);
    const [baseSuffix, setBaseSuffix] = useState(linked?.type ?? 'major');
    /** Database bass suffix ("/E"), null = root in the bass. */
    const [activeBass, setActiveBass] = useState<string | null>(null);
    const [showAllTypes, setShowAllTypes] = useState(!!linked && !BASIC_SUFFIXES.includes(linked.type));

    const [positionIndex, setPositionIndex] = useState(0);
    const [chordDisplayMode, setChordDisplayMode] = useState<'notes' | 'fingers'>('fingers');
    const [isGridView, setIsGridView] = useState(false);

    /** Last chord the database answered, tagged with what was asked for. */
    const [result, setResult] = useState<{ key: string; data: { positions?: RawChordPosition[] } | null } | null>(null);

    const { playRealSound } = useAudioSynth();

    const names = spelling === 'flat' ? FLAT_NOTES : SHARP_NOTES;
    /** Root as the database and the chord name spell it. */
    const rootNote = names[rootPc];
    /** The fretboards compare against sharp names. */
    const rootSharp = SHARP_NOTES[rootPc];

    useEffect(() => { getChordOptions().then(setOptionsMap); }, []);
    useEffect(() => { clearToolParams(['root', 'type']); }, []);

    const finalSuffix = activeBass
        ? (baseSuffix === 'major' ? activeBass : `${baseSuffix}${activeBass}`)
        : baseSuffix;
    const requestKey = `${rootNote}|${finalSuffix}`;

    useEffect(() => {
        // A newer pick wins over a slower answer.
        let cancelled = false;
        getChordData(rootNote, finalSuffix).then((data) => {
            if (cancelled) return;
            setResult({ key: requestKey, data });
            setPositionIndex(0);
        });
        return () => { cancelled = true; };
    }, [rootNote, finalSuffix, requestKey]);

    const loading = result?.key !== requestKey;
    const rawChord = result?.data ?? null;

    // ── Choices ──
    const rootSuffixes = useMemo(() => optionsMap[rootNote] ?? [], [optionsMap, rootNote]);

    const typeGroups = useMemo(() => {
        const plain = rootSuffixes.filter(s => !s.includes('/'));
        const sorted = [...plain].sort((a, b) => orderOf(a) - orderOf(b) || a.localeCompare(b));
        return FAMILIES
            .map(family => ({ family, types: sorted.filter(s => familyOf(s) === family) }))
            .filter(g => g.types.length > 0);
    }, [rootSuffixes]);

    const basicTypes = useMemo(
        () => BASIC_SUFFIXES.filter(s => s === 'major' || rootSuffixes.includes(s)),
        [rootSuffixes],
    );

    /** Bass notes the database has for this chord ("/E", "/G"…). */
    const bassOptions = useMemo(() => rootSuffixes
        .filter(s => (baseSuffix === 'major' ? s.startsWith('/') && s.indexOf('/', 1) === -1 : s.startsWith(`${baseSuffix}/`)))
        .map(s => (baseSuffix === 'major' ? s : s.slice(baseSuffix.length))), [rootSuffixes, baseSuffix]);

    const degrees = SUFFIX_DEGREES[baseSuffix];
    const tones = useMemo(() => degrees?.map(degree => ({
        degree,
        pc: (rootPc + DEGREE_SEMITONES[degree]) % 12,
    })) ?? [], [degrees, rootPc]);

    /** Chord tones other than the root (up to the 7th) that the database has as a bass. */
    const inversions = useMemo(() => tones.slice(1, 4).flatMap((tone, i) => {
        const bass = bassOptions.find(b => pcOf(b.slice(1)) === tone.pc);
        return bass ? [{ n: i + 1, bass, pc: tone.pc }] : [];
    }), [tones, bassOptions]);

    const otherBasses = bassOptions.filter(b => !inversions.some(inv => inv.bass === b));

    const pickRoot = (pc: number) => { setRootPc(pc); setActiveBass(null); };
    const pickType = (suffix: string) => { setBaseSuffix(suffix); setActiveBass(null); };
    const toggleAllTypes = (all: boolean) => {
        setShowAllTypes(all);
        if (!all) {
            if (!BASIC_SUFFIXES.includes(baseSuffix)) { setBaseSuffix('major'); setActiveBass(null); }
            else if (activeBass && !inversions.some(inv => inv.bass === activeBass)) setActiveBass(null);
        }
    };

    // ── Result ──
    const chordName = `${prettyRoot(rootNote)}${prettySuffix(baseSuffix)}${activeBass ? `/${names[pcOf(activeBass.slice(1))]}` : ''}`;

    const chordPositions = useMemo(() => {
        if (!rawChord?.positions?.length) return [];
        return sortPositions(rawChord.positions).map(position => {
            const data = toPositionData(position);
            // Strings run low E → high E in the database; STANDARD_TUNING lists them high → low.
            const bassString = data.originalFrets.findIndex(f => f !== 'X');
            const bassFret = data.originalFrets[bassString];
            const bassPc = bassString === -1 || bassFret === 'X'
                ? rootPc
                : (pcOf(STANDARD_TUNING[5 - bassString]) + bassFret) % 12;
            return { ...data, bassPc };
        });
    }, [rawChord, rootPc]);

    const current = chordPositions.length ? chordPositions[Math.min(positionIndex, chordPositions.length - 1)] : null;
    const firstLoad = loading && !rawChord;

    const renderTypeChip = (suffix: string, withCaption: boolean) => (
        <button
            key={suffix}
            type="button"
            role="radio"
            aria-checked={baseSuffix === suffix}
            onClick={() => pickType(suffix)}
            className={cx(styles.chip, !withCaption && styles.chipSmall, baseSuffix === suffix && styles.chipActive)}
            title={`${prettyRoot(rootNote)}${prettySuffix(suffix)}`}
        >
            {withCaption ? (
                <>
                    <span className={styles.chipName}>{prettyRoot(rootNote)}{prettySuffix(suffix)}</span>
                    <span className={styles.chipCaption}>{t(`types.${suffix}`)}</span>
                </>
            ) : (
                // The full list repeats one root: show just the type ("m7♭5"), the root alone for major.
                suffix === 'major' ? prettyRoot(rootNote) : prettySuffix(suffix)
            )}
        </button>
    );

    return (
        <section className={styles.panel}>
            <header className={styles.header}>
                <h2 className={styles.title}>{t('title')}</h2>
                <p className={styles.subtitle}>{t('subtitle')}</p>
            </header>

            {/* ── What chord ── */}
            <div className={styles.picker}>
                <div className={styles.pickerRow}>
                    <span className={styles.rowLabel} id="chords-root">{t('root')}</span>
                    <div className={styles.rowBody}>
                        <div className={styles.roots} role="radiogroup" aria-labelledby="chords-root">
                            {names.map((note, pc) => (
                                <button
                                    key={pc}
                                    type="button"
                                    role="radio"
                                    aria-checked={rootPc === pc}
                                    onClick={() => pickRoot(pc)}
                                    className={cx(styles.rootButton, note.length > 1 && styles.rootButtonAccidental, rootPc === pc && styles.rootButtonActive)}
                                >
                                    {prettyRoot(note)}
                                </button>
                            ))}
                        </div>
                        <div className={styles.segmented} role="radiogroup" aria-label={t('spelling')}>
                            {(['sharp', 'flat'] as Spelling[]).map(s => (
                                <button
                                    key={s}
                                    type="button"
                                    role="radio"
                                    aria-checked={spelling === s}
                                    aria-label={t(`spellings.${s}`)}
                                    title={t(`spellings.${s}`)}
                                    onClick={() => setSpelling(s)}
                                    className={cx(styles.segment, spelling === s && styles.segmentActive)}
                                >
                                    {s === 'sharp' ? '♯' : '♭'}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className={styles.pickerRow}>
                    <span className={styles.rowLabel} id="chords-type">{t('type')}</span>
                    <div className={styles.rowBody}>
                        <div className={styles.typeArea} role="radiogroup" aria-labelledby="chords-type">
                            {showAllTypes ? (
                                typeGroups.map(group => (
                                    <div key={group.family} className={styles.family}>
                                        <span className={styles.familyLabel}>{t(`families.${group.family}`)}</span>
                                        <div className={styles.chips}>{group.types.map(s => renderTypeChip(s, false))}</div>
                                    </div>
                                ))
                            ) : (
                                <div className={styles.chips}>{basicTypes.map(s => renderTypeChip(s, true))}</div>
                            )}
                        </div>
                        <div className={styles.segmented} role="radiogroup" aria-label={t('type')}>
                            {[false, true].map(all => (
                                <button
                                    key={String(all)}
                                    type="button"
                                    role="radio"
                                    aria-checked={showAllTypes === all}
                                    onClick={() => toggleAllTypes(all)}
                                    className={cx(styles.segment, showAllTypes === all && styles.segmentActive)}
                                >
                                    {t(all ? 'typeModes.all' : 'typeModes.basic')}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {(inversions.length > 0 || (showAllTypes && otherBasses.length > 0)) && (
                    <div className={styles.pickerRow}>
                        <span className={styles.rowLabel} id="chords-bass">{t('bass')}</span>
                        <div className={styles.chips} role="radiogroup" aria-labelledby="chords-bass">
                            <button
                                type="button"
                                role="radio"
                                aria-checked={activeBass === null}
                                onClick={() => setActiveBass(null)}
                                className={cx(styles.chip, activeBass === null && styles.chipActive)}
                            >
                                <span className={styles.chipName}>{prettyRoot(rootNote)}</span>
                                <span className={styles.chipCaption}>{t('fundamental')}</span>
                            </button>
                            {inversions.map(inv => (
                                <button
                                    key={inv.bass}
                                    type="button"
                                    role="radio"
                                    aria-checked={activeBass === inv.bass}
                                    onClick={() => setActiveBass(inv.bass)}
                                    className={cx(styles.chip, activeBass === inv.bass && styles.chipActive)}
                                >
                                    <span className={styles.chipName}>/{prettyRoot(names[inv.pc])}</span>
                                    <span className={styles.chipCaption}>{t('inversionN', { n: inv.n })}</span>
                                </button>
                            ))}
                            {showAllTypes && otherBasses.length > 0 && (
                                <>
                                    <span className={styles.chipDivider} aria-hidden="true" />
                                    {otherBasses.map(bass => (
                                        <button
                                            key={bass}
                                            type="button"
                                            role="radio"
                                            aria-checked={activeBass === bass}
                                            onClick={() => setActiveBass(bass)}
                                            className={cx(styles.chip, styles.chipSmall, activeBass === bass && styles.chipActive)}
                                        >
                                            /{prettyRoot(names[pcOf(bass.slice(1))])}
                                        </button>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* ── How to play it ── */}
            <div className={styles.result}>
                {firstLoad ? (
                    <p className={styles.loading}>{t('loading')}</p>
                ) : (
                    <div className={cx(styles.resultInner, loading && styles.stale)}>
                        <div className={styles.resultHead}>
                            <div className={styles.chordInfo}>
                                <div className={styles.chordTitleRow}>
                                    <h3 className={styles.chordName}>{chordPositions.length ? chordName : t('notFound')}</h3>
                                    {current && current.bassPc !== rootPc && (
                                        <span className={styles.bassBadge}>{t('inversion', { note: prettyRoot(names[current.bassPc]) })}</span>
                                    )}
                                </div>
                                {tones.length > 0 && (
                                    <ul className={styles.tones} aria-label={t('tones')}>
                                        {tones.map(tone => (
                                            <li key={tone.degree} className={styles.tone}>
                                                <span className={styles.toneNote}>{prettyRoot(names[tone.pc])}</span>
                                                <span className={styles.toneDegree}>{tone.degree}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div className={styles.viewControls}>
                                <div className={styles.segmented} role="radiogroup" aria-label={t('view')}>
                                    {[false, true].map(grid => (
                                        <button
                                            key={String(grid)}
                                            type="button"
                                            role="radio"
                                            aria-checked={isGridView === grid}
                                            onClick={() => setIsGridView(grid)}
                                            className={cx(styles.segment, isGridView === grid && styles.segmentActive)}
                                        >
                                            {t(grid ? 'positions' : 'detail')}
                                        </button>
                                    ))}
                                </div>
                                <div className={styles.segmented} role="radiogroup" aria-label={t('labels')}>
                                    {(['fingers', 'notes'] as const).map(mode => (
                                        <button
                                            key={mode}
                                            type="button"
                                            role="radio"
                                            aria-checked={chordDisplayMode === mode}
                                            onClick={() => setChordDisplayMode(mode)}
                                            className={cx(styles.segment, chordDisplayMode === mode && styles.segmentActive)}
                                        >
                                            {t(mode)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {chordPositions.length > 0 && (
                            isGridView ? (
                                <div className={styles.positionGrid}>
                                    {chordPositions.map((pos, idx) => (
                                        <div key={idx} className={styles.gridItem}>
                                            <span className={styles.gridLabel}>{t('position', { current: idx + 1, total: chordPositions.length })}</span>
                                            <MiniFretboard
                                                positionData={pos}
                                                rootNote={rootSharp}
                                                chordDisplayMode={chordDisplayMode}
                                                playRealSound={playRealSound}
                                            />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <>
                                    {chordPositions.length > 1 && (
                                        <div className={styles.positionNav}>
                                            <button
                                                type="button"
                                                onClick={() => setPositionIndex(p => Math.max(0, p - 1))}
                                                disabled={positionIndex === 0}
                                                className={styles.iconButton}
                                                aria-label={t('prevPosition')}
                                            >
                                                &#10094;
                                            </button>
                                            <span className={styles.positionLabel}>
                                                {t('position', { current: Math.min(positionIndex, chordPositions.length - 1) + 1, total: chordPositions.length })}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setPositionIndex(p => Math.min(chordPositions.length - 1, p + 1))}
                                                disabled={positionIndex >= chordPositions.length - 1}
                                                className={styles.iconButton}
                                                aria-label={t('nextPosition')}
                                            >
                                                &#10095;
                                            </button>
                                        </div>
                                    )}
                                    <div className={styles.fretboard}>
                                        <Fretboard
                                            activeNotesList={current?.activeNotesList}
                                            rootNote={rootSharp}
                                            scaleData={{ intervalAliases: {} }}
                                            labelMode="notes"
                                            isChordMode={true}
                                            chordDisplayMode={chordDisplayMode}
                                            absoluteBarres={current?.absoluteBarres}
                                            playRealSound={playRealSound}
                                            t={t}
                                        />
                                    </div>
                                </>
                            )
                        )}

                        {chordPositions.length > 0 && chordDisplayMode === 'fingers' && (
                            <ul className={styles.legend}>
                                {(['fingerIndex', 'fingerMiddle', 'fingerRing', 'fingerPinky'] as const).map((key, i) => (
                                    <li key={key} className={styles.legendItem}>
                                        <span className={styles.legendDot} data-finger={i + 1} />
                                        {t(key)}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
