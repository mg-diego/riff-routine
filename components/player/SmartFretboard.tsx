"use client";

import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { getIntervalColor as resolveIntervalColor } from '@/lib/constants';
import { noteNamesFor } from '@/lib/harmony';
import { Fretboard, shapeSounds } from './Fretboard';
import { Segmented } from './panels/PanelControls';
import { cx } from '@/lib/cx';
import { useScaleLogic } from '@/hooks/useScaleLogic';
import { supabase } from '@/lib/supabase';
import { useAudioSynth } from '@/hooks/useAudioSynth';
import styles from './SmartFretboard.module.css';

interface SmartFretboardProps {
  rootNote: string;
  scaleKey: string;
  customIntervalColors?: Record<number, string>;
  // Compare mode
  compareMode?: boolean;
  scaleNotesB?: string[];
  colorA?: string;
  colorB?: string;
  /** Notes and root of the chord sounding (improvisation): see Fretboard. */
  chordNotes?: string[];
  chordRoot?: string;
  nextChordNotes?: string[];
  nextChordRoot?: string;
  /** Just before a change of scale: the next scale's notes, drawn over this one (see Fretboard). */
  overlapScaleNotes?: string[];
  /** The scale follows the chords: on a change of scale, stay in the same region of the neck
   *  (the nearest position) instead of going back to the first one. */
  keepRegion?: boolean;
  /** Whole neck or one position when it opens. */
  defaultView?: 'full' | 'positions';
  /** One slim row of view options either way (view, position picker, labels, lefty).
   *  study (scales): the row above the neck, with the position's name and "▶ Play"; a position shows
   *  the rest of the scale faded.
   *  play (improvisation): the neck first, so it sits right under the chord chart, and the row under it
   *  with `legend` on the left; nothing shows outside a position. */
  variant?: 'study' | 'play';
  legend?: ReactNode;
  /** An extra option at the start of the view options (play only). */
  toolbarExtra?: ReactNode;
}

export function SmartFretboard({
  rootNote,
  scaleKey,
  customIntervalColors = {},
  compareMode = false,
  scaleNotesB = [],
  colorA = '#3b82f6',
  colorB = '#f43f5e',
  chordNotes,
  chordRoot,
  nextChordNotes,
  nextChordRoot,
  overlapScaleNotes,
  keepRegion = false,
  defaultView = 'full',
  variant = 'study',
  legend,
  toolbarExtra,
}: SmartFretboardProps) {
  const t = useTranslations('ScalesPanel');

  const [labelMode, setLabelMode] = useState<'notes' | 'intervals'>('notes');
  const [leftyMode, setLeftyMode] = useState(false);
  // Positions view is incompatible with compare mode — reset if needed
  const [viewMode, setViewMode] = useState<'full' | 'positions'>(defaultView);
  const [carouselIndex, setCarouselIndex] = useState(0);

  const { scaleData, scaleNotes, positionsData } = useScaleLogic(rootNote, scaleKey, viewMode, t);
  const { playRealSound } = useAudioSynth();

  // If compare mode is turned on while in positions view, switch to full
  useEffect(() => {
    if (compareMode && viewMode === 'positions') setViewMode('full');
  }, [compareMode]);

  useEffect(() => {
    const fetchPreferences = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('lefty_mode, default_view')
          .eq('id', user.id)
          .single();

        if (profile) {
          if (profile.lefty_mode !== null) setLeftyMode(profile.lefty_mode);
          if (profile.default_view) setLabelMode(profile.default_view);
        }
      }
    };
    fetchPreferences();
  }, []);

  // The fret where the position on screen starts, to find the nearest one when the scale changes.
  const regionFret = useRef<number | null>(null);
  useEffect(() => {
    const from = regionFret.current;
    if (!keepRegion || from === null || !positionsData?.length) { setCarouselIndex(0); return; }
    let best = 0;
    positionsData.forEach((p, i) => {
      if (Math.abs(p.startFret - from) < Math.abs(positionsData[best].startFret - from)) best = i;
    });
    setCarouselIndex(best);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scaleKey, rootNote, viewMode]);
  // After the effect above, so a change of scale still reads the region it comes from.
  useEffect(() => {
    regionFret.current = positionsData?.[carouselIndex]?.startFret ?? null;
  }, [positionsData, carouselIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== 'positions' || !positionsData?.length) return;
      if (e.key === 'ArrowLeft') setCarouselIndex(prev => Math.max(0, prev - 1));
      else if (e.key === 'ArrowRight') setCarouselIndex(prev => Math.min(positionsData.length - 1, prev + 1));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, positionsData]);

  const getIntervalColor = (interval: number) => resolveIntervalColor(interval, customIntervalColors);

  const fretboardProps = {
    rootNote,
    scaleData,
    scaleNotes,
    labelMode,
    leftyMode,
    getIntervalColor,
    playRealSound,
    isEditingPos: null,
    draftPosNotes: [],
    setDraftPosNotes: () => {},
    setIsEditingPos: () => {},
    handleExportCustomPosition: () => {},
    // Compare
    compareMode,
    scaleNotesB,
    colorA,
    colorB,
    chordNotes,
    chordRoot,
    nextChordNotes,
    nextChordRoot,
    overlapScaleNotes,
    // Written as the scale spells them (Eb in C minor, not D#).
    noteNames: noteNamesFor(rootNote, scaleKey),
    compact: true,
  };
  const playing = variant === 'play';

  const positionCount = viewMode === 'positions' ? positionsData?.length ?? 0 : 0;
  const position = positionCount ? positionsData?.[carouselIndex] : undefined;
  const goTo = (idx: number) => setCarouselIndex(Math.max(0, Math.min(positionCount - 1, idx)));

  // Positions don't apply when comparing two scales: the switch hides and the whole neck shows.
  const viewSwitch = !compareMode && (
    <Segmented ariaLabel={t('viewMode.label')} value={viewMode} onChange={setViewMode}
      options={[{ value: 'full', label: t('viewMode.full') }, { value: 'positions', label: t('viewMode.positions') }]} />
  );

  // "‹ 1 2 3 4 5 ›", the position's name on hover (and, to study it, next to it).
  const picker = position && (
    <div className={styles.picker} role="group" aria-label={t('viewMode.positions')}>
      <button type="button" className={styles.pickerArrow} onClick={() => goTo(carouselIndex - 1)} disabled={carouselIndex === 0} aria-label="‹">‹</button>
      {positionsData?.map((pos, idx) => (
        <button key={idx} type="button" onClick={() => setCarouselIndex(idx)} aria-pressed={carouselIndex === idx}
          title={pos.title} className={styles.pickerItem}>
          {idx + 1}
        </button>
      ))}
      <button type="button" className={styles.pickerArrow} onClick={() => goTo(carouselIndex + 1)} disabled={carouselIndex === positionCount - 1} aria-label="›">›</button>
    </div>
  );

  const positionInfo = !playing && position && (
    <>
      <span className={styles.positionName}>{position.title}</span>
      <button type="button" className={styles.playButton} onClick={() => playRealSound(shapeSounds(position.activeNotes), false)}>
        <span aria-hidden="true">▶</span> {t('playScale')}
      </button>
    </>
  );

  const labelOptions = (
    <>
      {/* In compare mode, only note names make sense */}
      {!compareMode && (
        <Segmented ariaLabel={t('labelMode.label')} value={labelMode} onChange={setLabelMode}
          options={[{ value: 'notes', label: t('labelMode.notes') }, { value: 'intervals', label: t('labelMode.intervals') }]} />
      )}
      <button type="button" onClick={() => setLeftyMode(!leftyMode)} aria-pressed={leftyMode}
        className={cx(styles.toggle, leftyMode && styles.toggleOn)}>
        {t('leftyMode')}
      </button>
    </>
  );

  const neck = viewMode === 'full' ? (
    <Fretboard {...fretboardProps} />
  ) : position ? (
    <Fretboard
      activeNotesList={position.activeNotes}
      title=""
      positionIndex={position.id}
      showGhostNotes={!playing}
      {...fretboardProps}
    />
  ) : null;

  const bar = (
    <div className={styles.bar}>
      {playing && <div className={styles.legend}>{legend}</div>}
      <div className={styles.options}>
        {playing && toolbarExtra}
        {viewSwitch}
        {picker}
        {positionInfo}
      </div>
      <div className={styles.options}>{labelOptions}</div>
    </div>
  );

  return (
    <div className={styles.stack}>
      {!playing && bar}
      {neck}
      {playing && bar}
    </div>
  );
}
