"use client";

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { SCALES, SHARP_NOTES, FLAT_NOTES } from '@/lib/constants';
import { HARMONIZABLE_SCALES, harmonize, pitchClassOf, prettyNote, type ChordSize } from '@/lib/harmony';
import type { TransposeMode } from '@/lib/progressions';
import { clearToolParams } from '@/lib/toolLinks';
import type { StrumPattern } from '@/hooks/useProgressionLoop';
import { useAudioSynth } from '@/hooks/useAudioSynth';
import { useChordDiagrams } from '@/hooks/useChordDiagrams';
import { cx } from '@/lib/cx';
import { ToolHeader } from './ToolHeader';
import { KeyView } from './harmonization/KeyView';
import { PracticeView } from './harmonization/PracticeView';
import styles from './HarmonizationPanel.module.css';

type Tab = 'key' | 'practice';

export interface PracticeSettings {
    progressionId: string;
    bpm: number;
    beatsPerChord: number;
    strum: StrumPattern;
    click: boolean;
    transpose: TransposeMode;
    transposeEvery: number;
}

const DEFAULT_PRACTICE: PracticeSettings = {
    progressionId: 'basic',
    bpm: 80,
    beatsPerChord: 4,
    strum: 'half',
    click: true,
    transpose: 'off',
    transposeEvery: 2,
};

const CATEGORY_ORDER = ['major-scale-modes', 'minor-scales', 'exotic'];

/** "C", "C♯ / D♭"… for the key picker. */
const keyLabel = (pc: number) =>
    SHARP_NOTES[pc] === FLAT_NOTES[pc] ? SHARP_NOTES[pc] : `${prettyNote(SHARP_NOTES[pc])} / ${prettyNote(FLAT_NOTES[pc])}`;

interface HarmonizationPanelProps {
    /** Links to the other tools navigate away, which would abandon a routine session. */
    allowLeave?: boolean;
}

export function HarmonizationPanel({ allowLeave = true }: HarmonizationPanelProps) {
    const t = useTranslations('HarmonizationPanel');
    const mc = useTranslations('MusicConstants');

    // Opened from another tool (composition → "why these chords?"): start in that key.
    const searchParams = useSearchParams();
    const [tab, setTab] = useState<Tab>('key');
    const [rootPc, setRootPc] = useState(() => {
        const key = searchParams.get('key');
        return key && /^[A-G][#b]?$/.test(key) ? pitchClassOf(key) : 0;
    });
    const [scaleKey, setScaleKey] = useState(() => {
        const scale = searchParams.get('scale');
        return scale && HARMONIZABLE_SCALES.includes(scale) ? scale : 'ionian';
    });
    const [size, setSize] = useState<ChordSize>(() => (searchParams.get('size') === 'triads' ? 'triads' : 'tetrads'));
    useEffect(() => { clearToolParams(['key', 'scale', 'size']); }, []);
    const [selectedDegree, setSelectedDegree] = useState(0);
    const [practice, setPractice] = useState<PracticeSettings>(DEFAULT_PRACTICE);

    // One sampler and one voicing cache for both tabs.
    const audio = useAudioSynth();
    const diagrams = useChordDiagrams();

    const chords = useMemo(() => harmonize(rootPc, scaleKey, size), [rootPc, scaleKey, size]);

    const scaleGroups = useMemo(() => {
        const byOrder = (a: string, b: string) => (SCALES[a].order || 999) - (SCALES[b].order || 999);
        const groups = CATEGORY_ORDER.map(cat => ({
            category: cat,
            keys: HARMONIZABLE_SCALES.filter(k => SCALES[k].category === cat).sort(byOrder),
        }));
        const rest = HARMONIZABLE_SCALES.filter(k => !CATEGORY_ORDER.includes(SCALES[k].category));
        if (rest.length) groups.push({ category: 'others', keys: rest.sort(byOrder) });
        return groups.filter(g => g.keys.length > 0);
    }, []);

    const scaleName = mc(`scales.${scaleKey}.name`);

    return (
        <section className={styles.panel}>
            <header className={styles.header}>
                <ToolHeader tool="harmonization" title={t('title')} info={<>
                    <p>{t('subtitle')}</p>
                    {tab === 'key' && <p>{t('nextSteps.hint')}</p>}
                    {tab === 'practice' && <p>{t('practice.hint')}</p>}
                </>}>
                    <div className={styles.tabs} role="tablist" aria-label={t('title')}>
                        {(['key', 'practice'] as Tab[]).map(id => (
                            <button
                                key={id}
                                role="tab"
                                aria-selected={tab === id}
                                onClick={() => setTab(id)}
                                className={cx(styles.tab, tab === id && styles.tabActive)}
                            >
                                {t(`tabs.${id}`)}
                            </button>
                        ))}
                    </div>
                </ToolHeader>

                <div className={styles.controls}>
                    <label className={styles.field}>
                        <span className={styles.groupLabel}>{t('key')}</span>
                        <select value={rootPc} onChange={e => setRootPc(Number(e.target.value))} className={styles.select}>
                            {SHARP_NOTES.map((_, pc) => <option key={pc} value={pc}>{keyLabel(pc)}</option>)}
                        </select>
                    </label>

                    <label className={cx(styles.field, styles.fieldWide)}>
                        <span className={styles.groupLabel}>{t('scale')}</span>
                        <select value={scaleKey} onChange={e => setScaleKey(e.target.value)} className={styles.select}>
                            {scaleGroups.map(group => (
                                <optgroup key={group.category} label={mc(`categories.${group.category}`)}>
                                    {group.keys.map(k => <option key={k} value={k}>{mc(`scales.${k}.name`)}</option>)}
                                </optgroup>
                            ))}
                        </select>
                    </label>

                    <div className={styles.field}>
                        <span className={styles.groupLabel} id="harm-size">{t('chordSize')}</span>
                        <div className={styles.segmented} role="radiogroup" aria-labelledby="harm-size">
                            {(['triads', 'tetrads'] as ChordSize[]).map(s => (
                                <button
                                    key={s}
                                    role="radio"
                                    aria-checked={size === s}
                                    onClick={() => setSize(s)}
                                    className={cx(styles.segment, size === s && styles.segmentActive)}
                                >
                                    {t(s)}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </header>

            {tab === 'key' ? (
                <KeyView
                    rootPc={rootPc}
                    scaleKey={scaleKey}
                    scaleName={scaleName}
                    chords={chords}
                    selectedDegree={selectedDegree}
                    onSelectDegree={setSelectedDegree}
                    size={size}
                    audio={audio}
                    diagrams={diagrams}
                    allowLeave={allowLeave}
                    onPractice={() => setTab('practice')}
                />
            ) : (
                <PracticeView
                    rootPc={rootPc}
                    scaleKey={scaleKey}
                    scaleName={scaleName}
                    size={size}
                    chords={chords}
                    settings={practice}
                    onSettingsChange={patch => setPractice(prev => ({ ...prev, ...patch }))}
                    audio={audio}
                    diagrams={diagrams}
                    allowLeave={allowLeave}
                />
            )}
        </section>
    );
}
