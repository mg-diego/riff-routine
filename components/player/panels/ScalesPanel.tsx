"use client";

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CHROMATIC_NOTES, INTERVAL_NAMES, PREDEFINED_COLORS, SCALES, getIntervalColor as resolveIntervalColor } from '@/lib/constants';
import { noteNamesFor } from '@/lib/harmony';
import { useScaleLogic } from '@/hooks/useScaleLogic';
import { SmartFretboard } from '@/components/player/SmartFretboard';
import styles from './ScalesPanel.module.css';
import { cx } from '@/lib/cx';
import { ControlBar, ControlGroup, ReferencePanel, ReferenceToggle, Segmented, useReference } from './PanelControls';

const COLOR_KEYS: Record<string, string> = {
  '#7f8c8d': 'grey', '#e74c3c': 'red', '#3498db': 'blue', '#2ecc71': 'green',
  '#f1c40f': 'yellow', '#9b59b6': 'purple', '#e67e22': 'orange', '#e84393': 'pink'
};

const COMPARE_COLOR_A = '#3b82f6';
const COMPARE_COLOR_B = '#f43f5e';

// Selects share one class; only the compare-mode accent border is dynamic
const accentStyle = (accent?: string) =>
  (accent ? { '--select-accent': accent } : undefined) as React.CSSProperties | undefined;

export function ScalesPanel() {
  const t = useTranslations('ScalesPanel');
  const mc = useTranslations('MusicConstants');

  const [rootNote, setRootNote] = useState('A');
  const [scaleKey, setScaleKey] = useState('pentatonic-minor');
  const [rootNoteB, setRootNoteB] = useState('A');
  const [scaleKeyB, setScaleKeyB] = useState('pentatonic-major');

  const [compareMode, setCompareMode] = useState(false);
  const [chordType, setChordType] = useState<'triads' | 'tetrads'>('triads');
  const [userColors, setUserColors] = useState<Record<number, string>>({});

  const { scaleData, scaleNotes } = useScaleLogic(rootNote, scaleKey, 'full', t);
  const { scaleNotes: scaleNotesB } = useScaleLogic(rootNoteB, scaleKeyB, 'full', t);

  const getIntervalColor = (interval: number) => resolveIntervalColor(interval, userColors);
  const handleColorChange = (interval: number, color: string) =>
    setUserColors(prev => ({ ...prev, [interval]: color }));

  const CATEGORY_ORDER = [
    'major-scale-modes',
    'minor-scales',
    'pentatonics',
    'triads',
    'arpeggios',    
    'hirajoshi-modes',
    'exotic',
    'others'
  ];

  const scaleSortedKeys = Object.keys(SCALES).sort((a, b) => {
    const orderA = SCALES[a].order || 999;
    const orderB = SCALES[b].order || 999;

    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return mc(`scales.${a}.name`).localeCompare(mc(`scales.${b}.name`));
  });

  const groupedScales = scaleSortedKeys.reduce<Record<string, string[]>>((acc, key) => {
    const categoryKey = SCALES[key].category || 'others';
    if (!acc[categoryKey]) acc[categoryKey] = [];
    acc[categoryKey].push(key);
    return acc;
  }, {});

  const sortedGroupedEntries = Object.entries(groupedScales).sort(([keyA], [keyB]) => {
    const indexA = CATEGORY_ORDER.indexOf(keyA);
    const indexB = CATEGORY_ORDER.indexOf(keyB);

    const pA = indexA === -1 ? 999 : indexA;
    const pB = indexB === -1 ? 999 : indexB;

    return pA - pB;
  });

  const commonNotes = compareMode ? scaleNotes.filter((n: string) => scaleNotesB.includes(n)) : [];
  const onlyInA = compareMode ? scaleNotes.filter((n: string) => !scaleNotesB.includes(n)) : [];
  const onlyInB = compareMode ? scaleNotesB.filter((n: string) => !scaleNotes.includes(n)) : [];
  const totalUnion = [...new Set([...scaleNotes, ...scaleNotesB])].length;

  // Notes are compared by their sharp names and written the way each scale spells them (Eb in C minor).
  const namesA = noteNamesFor(rootNote, scaleKey);
  const namesB = noteNamesFor(rootNoteB, scaleKeyB);
  const written = (n: string, names = namesA) => names[CHROMATIC_NOTES.indexOf(n)] ?? n;

  const theory = useReference('scales-theory');

  const scaleOptions = sortedGroupedEntries.map(([categoryKey, keys]) => (
    <optgroup key={categoryKey} label={mc(`categories.${categoryKey}`)}>
      {keys.map(k => (
        <option key={k} value={k}>{mc(`scales.${k}.name`)}</option>
      ))}
    </optgroup>
  ));

  const picker = (root: string, setRoot: (v: string) => void, scale: string, setScale: (v: string) => void, accent?: string) => (
    <div className={styles.row}>
      <select value={root} onChange={e => setRoot(e.target.value)} aria-label={t('compare.root')}
        className={cx(styles.select, styles.rootSelect)} style={accentStyle(accent)}>
        {CHROMATIC_NOTES.map(n => <option key={n} value={n}>{written(n, noteNamesFor(n, scale))}</option>)}
      </select>
      <select value={scale} onChange={e => setScale(e.target.value)} aria-label={t('compare.scale')}
        className={styles.select} style={accentStyle(accent)}>
        {scaleOptions}
      </select>
    </div>
  );

  const dotLabel = (text: string, color: string) => (
    <span className={styles.scaleLabel}><span className={styles.label} style={{ background: color }} />{text}</span>
  );

  return (
    <div className={styles.scaleAStack}>

      {/* ── Scale selector: one bar (scale B appears when comparing) ──── */}
      <div className={styles.scaleAStack2}>
        <ControlBar>
          <ControlGroup label={compareMode ? dotLabel(t('compare.scaleA'), COMPARE_COLOR_A) : t('compare.scale')}>
            {picker(rootNote, setRootNote, scaleKey, setScaleKey, compareMode ? `${COMPARE_COLOR_A}66` : undefined)}
          </ControlGroup>
          {compareMode && (
            <ControlGroup label={dotLabel(t('compare.scaleB'), COMPARE_COLOR_B)}>
              {picker(rootNoteB, setRootNoteB, scaleKeyB, setScaleKeyB, `${COMPARE_COLOR_B}66`)}
            </ControlGroup>
          )}
          <button type="button" onClick={() => setCompareMode(v => !v)} aria-pressed={compareMode}
            className={cx(styles.compareButton, compareMode && styles.compareButtonOn)}>
            <span aria-hidden="true">{compareMode ? '✕' : '⇄'}</span>
            {compareMode ? t('compare.deactivate') : t('compare.activate')}
          </button>
        </ControlBar>

        {/* ── Legend (only when comparing) ─────────────────────────────── */}
        {compareMode && (
          <div className={styles.onlyARow}>
            <LegendItem color={COMPARE_COLOR_A} label={t('compare.onlyA')} notes={commonNotes.length === scaleNotes.length && onlyInA.length === 0 ? [] : onlyInA.map((n: string) => written(n))} />
            <LegendItem isShared colorA={COMPARE_COLOR_A} colorB={COMPARE_COLOR_B} label={t('compare.common')} notes={commonNotes.map((n: string) => written(n))} />
            <LegendItem color={COMPARE_COLOR_B} label={t('compare.onlyB')} notes={onlyInB.map((n: string) => written(n, namesB))} />
            <div className={styles.compatibilityRow}>
              <span>{t('compare.compatibility')}</span>
              <SimilarityBar shared={commonNotes.length} total={totalUnion} />
            </div>
          </div>
        )}
      </div>

      {/* ── Fretboard ─────────────────────────────────────────────────── */}
      <div className={styles.box}>
        <SmartFretboard
          rootNote={rootNote}
          scaleKey={scaleKey}
          customIntervalColors={userColors}
          compareMode={compareMode}
          scaleNotesB={scaleNotesB}
          colorA={COMPARE_COLOR_A}
          colorB={COMPARE_COLOR_B}
        />
      </div>

      {/* ── Theory: reference, folded ─────────────────────────────────── */}
      <div className={styles.scaleConfigBox}>
        <ReferenceToggle state={theory}>{t('scaleConfig')}</ReferenceToggle>
        <ReferencePanel state={theory}>
          <div className={styles.triads}>
            <div className={styles.triadsRow}>
              <Segmented ariaLabel={t('labels.chords')} value={chordType} onChange={setChordType}
                options={[{ value: 'triads', label: t('chordType.triads') }, { value: 'tetrads', label: t('chordType.tetrads') }]} />
            </div>

            <div className={styles.notesRow}>
              <div className={styles.notesStack}>

                <TheoryRow label={t('labels.notes')}>
                  {scaleNotes.map((n: string, i: number) => <TheoryCell key={i}>{written(n)}</TheoryCell>)}
                </TheoryRow>

                <TheoryRow label={t('labels.intervals')}>
                  {scaleData.intervals.map((inv: number, i: number) => (
                    <TheoryCell key={i}>{scaleData.intervalAliases?.[inv] || INTERVAL_NAMES[inv]}</TheoryCell>
                  ))}
                </TheoryRow>

                <TheoryRow label={t('labels.chords')}>
                  {scaleNotes.map((n: string, i: number) => {
                    const v = scaleData[chordType]?.[i];
                    return <TheoryCell key={i} gold>{v ? `${written(n)}${v}` : '-'}</TheoryCell>;
                  })}
                </TheoryRow>

                {!compareMode && (
                  <div className={styles.colorsGrid}>
                    <div className={styles.colors}>{t('labels.colors')}</div>
                    <div className={styles.colorsGridRow}>
                      {scaleData.intervals.map((inv: number, i: number) => {
                        const cur = getIntervalColor(inv);
                        const tc = (cur === '#f1c40f' || cur === '#2ecc71') ? '#000' : '#fff';
                        return (
                          <select key={i} value={cur} onChange={e => handleColorChange(inv, e.target.value)}
                            className={styles.colorsGridSelect} style={{ background: cur, color: tc }}>
                            {Object.entries(PREDEFINED_COLORS).map(([hex]) => (
                              <option key={hex} value={hex}>{mc(`colors.${COLOR_KEYS[hex]}`)}</option>
                            ))}
                          </select>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.usageStack}>
                {scaleData.target || scaleData.chords ? (
                  <>
                    <p className={styles.usageText}><span className={styles.usageLabel}>{t('theory.usage')}</span>{mc(`scales.${scaleKey}.desc`)}</p>
                    <p className={styles.usageText}><span className={styles.usageLabel}>{t('theory.targetNotes')}</span>{scaleData.target || '-'}</p>
                    <p className={styles.playOverText}>          <span className={styles.usageLabel}>{t('theory.playOver')}</span>{scaleData.chords || '-'}</p>
                  </>
                ) : (
                  <p className={styles.noInfoText}>{t('theory.noInfo')}</p>
                )}
              </div>
            </div>
          </div>
        </ReferencePanel>
      </div>
    </div>
  );
}

/* ── Sub-components ──────────────────────────────────────────────────────── */

function TheoryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={styles.colorsGrid}>
      <div className={styles.colors}>{label}</div>
      <div className={styles.colorsGridRow}>{children}</div>
    </div>
  );
}

function TheoryCell({ children, gold }: { children: React.ReactNode; gold?: boolean }) {
  return (
    <div className={cx(styles.block, gold && styles.blockGold)}>
      {children}
    </div>
  );
}

interface LegendItemProps {
  color?: string; colorA?: string; colorB?: string;
  isShared?: boolean; label: string; notes: string[];
}
function LegendItem({ color, colorA, colorB, isShared, label, notes }: LegendItemProps) {
  return (
    <div className={styles.row3}>
      <div className={styles.dot} style={{ background: isShared ? `linear-gradient(90deg, ${colorA} 50%, ${colorB} 50%)` : color, opacity: isShared ? 0.65 : 1 }} />
      <div>
        <div className={styles.block2}>{label}</div>
        <div className={styles.block3}>
          {notes.length > 0 ? notes.join(' · ') : '—'}
        </div>
      </div>
    </div>
  );
}

function SimilarityBar({ shared, total }: { shared: number; total: number }) {
  const pct = total > 0 ? Math.round((shared / total) * 100) : 0;
  const col = pct >= 70 ? 'var(--success)' : pct >= 40 ? 'var(--gold)' : 'var(--danger)';
  return (
    <div className={styles.row3}>
      <div className={styles.box2}>
        <div className={styles.block4} style={{ width: `${pct}%`, background: col }} />
      </div>
      <span className={styles.label3} style={{ color: col }}>{pct}%</span>
    </div>
  );
}