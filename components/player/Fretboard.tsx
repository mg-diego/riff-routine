import React from 'react';
import { useTranslations } from 'next-intl';
import { CHROMATIC_NOTES, INTERVAL_NAMES, STANDARD_BASES, STANDARD_TUNING } from '@/lib/constants';
import { Neck, type NeckArrow, type NeckBarre, type NeckDot } from './Neck';
import styles from './Fretboard.module.css';

/** Frets drawn after the nut: the whole neck. */
const FRETS = 24;

const FINGER_COLORS: Record<number, string> = {
  1: '#3b82f6',
  2: '#10b981',
  3: '#f59e0b',
  4: '#ef4444'
};

/** Interval names inside a chord, from its root (following the chords). */
const CHORD_INTERVALS = ['R', 'b9', '9', 'b3', '3', '11', 'b5', '5', '#5', '6', 'b7', '7'];

/** A spot of a position or chord shape: string 0 is high E; fret -1 = string not played. */
export type FretNote = { string: number; fret: number; finger?: number };

/** The notes of a shape, low to high, as the synth plays them. */
export function shapeSounds(notes: FretNote[]) {
  return notes.filter(n => n.fret >= 0).map(n => {
    const stringRootIndex = CHROMATIC_NOTES.indexOf(STANDARD_TUNING[n.string]);
    const baseOctave = Math.floor(STANDARD_BASES[n.string] / 12) - 1;
    const noteName = CHROMATIC_NOTES[(stringRootIndex + n.fret) % 12];
    const octave = baseOctave + Math.floor((stringRootIndex + n.fret) / 12);
    return { note: noteName, octave, string: n.string, fret: n.fret };
  }).sort((a, b) => (STANDARD_BASES[a.string] + a.fret) - (STANDARD_BASES[b.string] + b.fret));
}

export interface FretboardProps {
  activeNotesList?: FretNote[];
  title?: string;
  positionIndex?: number | string;
  rootNote: string;
  scaleData?: { intervalAliases?: Record<number, string> } | null;
  scaleNotes?: string[];

  leftyMode?: boolean;
  labelMode?: 'notes' | 'intervals';
  showGhostNotes?: boolean;
  isChordMode?: boolean;
  chordDisplayMode?: 'notes' | 'fingers' | 'degrees';
  absoluteBarres?: number[];
  getIntervalColor?: (interval: number) => string;

  // Compare mode
  compareMode?: boolean;
  scaleNotesB?: string[];
  colorA?: string;
  colorB?: string;

  /** Following the chords (improvisation): the scale stays on the neck, every note labelled; those
   *  in the chord sounding show in gold (its root ringed) and the rest neutral. In interval mode the
   *  labels count from the chord's root (R/3/5/7…). Only scale notes show, and in a position only
   *  its shape. */
  chordNotes?: string[];
  chordRoot?: string;
  /** The chord after it (the caller passes it just before the change): its notes in the scale as rings. */
  nextChordNotes?: string[];
  nextChordRoot?: string;
  /** Just before a change of scale (per chord): the next scale's notes. The neck shows both scales at
   *  once, with no chord colours: notes in both neutral, those only in this scale faded (they clash
   *  after the change) and those only in the next one highlighted. In a position, the new notes show
   *  around its shape (one fret either side on each string). */
  overlapScaleNotes?: string[];
  /** Chord mode, in a progression: notes of the shape pressed by a finger that stays down from the
   *  previous chord (ringed in gold). */
  heldNotes?: { string: number; fret: number }[];
  /** Chord mode, just before a change: the next chord's shape, drawn as empty rings where it differs. */
  nextShape?: FretNote[];
  /** How to write each note (index = pitch class, C = 0): a chord's (lib/chordSymbols
   *  chordNoteNames: A♭ in B♭7, not G♯) or a scale's (lib/harmony noteNamesFor). Sharps by default. */
  noteNames?: string[];
  /** Chord mode, labels by degree: the degree of each pitch class ('' if not a chord note). */
  noteDegrees?: string[];
  /** No header ("▶ Play" over a position: the caller has its own) and no space below. */
  compact?: boolean;

  initAudio?: () => void;
  audioCtx?: AudioContext | null;
  playFreq?: (freq: number, startTime: number, duration: number, vol?: number) => void;
  playRealSound?: (notesToPlay: { note: string; octave: number; string: number }[], isChord: boolean) => void;
  getNoteFrequency?: (noteName: string, octave: number) => number;

  isEditingPos?: number | string | null;
  draftPosNotes?: FretNote[];
  setDraftPosNotes?: React.Dispatch<React.SetStateAction<FretNote[]>>;
  setIsEditingPos?: (val: string | number | null) => void;
  handleExportCustomPosition?: () => void;
}

export function Fretboard({
  activeNotesList = [],
  title,
  positionIndex,
  rootNote,
  scaleData,
  isEditingPos,
  draftPosNotes = [],
  setDraftPosNotes,
  setIsEditingPos,
  handleExportCustomPosition,
  initAudio,
  audioCtx,
  playFreq,
  playRealSound,
  getNoteFrequency,
  leftyMode = false,
  labelMode = 'notes',
  scaleNotes = [],
  getIntervalColor,
  showGhostNotes = false,
  isChordMode = false,
  chordDisplayMode = 'notes',
  absoluteBarres = [],
  compareMode = false,
  scaleNotesB = [],
  colorA = '#3b82f6',
  colorB = '#f43f5e',
  chordNotes = [],
  chordRoot,
  nextChordNotes = [],
  nextChordRoot,
  overlapScaleNotes,
  heldNotes,
  nextShape,
  noteNames,
  noteDegrees,
  compact = false,
}: FretboardProps) {

  const rootIndexGlobal = CHROMATIC_NOTES.indexOf(rootNote);
  const aliases = scaleData?.intervalAliases || {};
  const isCurrentlyEditing = isEditingPos === positionIndex && positionIndex !== undefined && positionIndex !== null;
  const tf = useTranslations('Fretboard');
  const isDevMode = process.env.NODE_ENV === 'development';
  const displayedNotes = isCurrentlyEditing ? draftPosNotes : activeNotesList;

  const handlePlayPos = () => {
    if (!displayedNotes || displayedNotes.length === 0) return;
    const playableNotes = displayedNotes.filter(n => n.fret >= 0);

    if (playRealSound) {
      playRealSound(shapeSounds(playableNotes), isChordMode);
      return;
    }

    if (!initAudio || !playFreq || !audioCtx) return;
    initAudio();

    const sortedNotes = [...playableNotes].sort((a, b) =>
      (STANDARD_BASES[a.string] + a.fret) - (STANDARD_BASES[b.string] + b.fret)
    );

    const currentTime = audioCtx.currentTime;
    const strumDelay = isChordMode ? 0.04 : 0.3;

    sortedNotes.forEach((n, i) => {
      const pitch = STANDARD_BASES[n.string] + n.fret;
      const freq = 440 * Math.pow(2, (pitch - 69) / 12);
      playFreq(freq, currentTime + i * strumDelay, 0.8, 0.2);
    });
  };

  const handleCellClick = (stringIndex: number, fret: number, currentNote: string, currentOctave: number) => {
    if (isCurrentlyEditing && setDraftPosNotes) {
      setDraftPosNotes((prev) => {
        const exists = prev.find((n) => n.string === stringIndex && n.fret === fret);
        if (exists) return prev.filter((n) => !(n.string === stringIndex && n.fret === fret));
        return [...prev, { string: stringIndex, fret }];
      });
    } else {
      if (playRealSound) {
        playRealSound([{ note: currentNote, octave: currentOctave, string: stringIndex }], false);
        return;
      }
      if (initAudio && getNoteFrequency && playFreq && audioCtx) {
        initAudio();
        const freq = getNoteFrequency(currentNote, currentOctave);
        playFreq(freq, audioCtx.currentTime, 0.8, 0.2);
      }
    }
  };

  // ─── What each spot of the neck shows (fret 0 = open string) ──────────────
  const dots: NeckDot[] = [];
  const chordInterval = (noteIndex: number, root?: string) =>
    CHORD_INTERVALS[root ? (noteIndex - CHROMATIC_NOTES.indexOf(root) + 12) % 12 : 0];
  const mutedRows: number[] = [];
  // Per string, the frets of the shape on screen, one fret wider either side: where a note of the
  // next scale counts as part of the region.
  const shapeSpan = (row: number) => {
    const frets = activeNotesList.filter(n => n.string === row && n.fret >= 0).map(n => n.fret);
    return frets.length ? [Math.min(...frets) - 1, Math.max(...frets) + 1] : null;
  };

  STANDARD_TUNING.forEach((openNote, stringIndex) => {
    const stringRootIndex = CHROMATIC_NOTES.indexOf(openNote);

    if (isChordMode) {
      const stringData = (displayedNotes || []).find((n) => n.string === stringIndex);
      if (!stringData || stringData.fret === -1) mutedRows.push(stringIndex);
    }

    for (let fret = 0; fret <= FRETS; fret++) {
      const currentNote = CHROMATIC_NOTES[(stringRootIndex + fret) % 12];
      const currentNoteIndex = CHROMATIC_NOTES.indexOf(currentNote);
      const interval = (currentNoteIndex - rootIndexGlobal + 12) % 12;
      const intervalNameStr = aliases[interval] || INTERVAL_NAMES[interval];

      const writtenNote = noteNames?.[currentNoteIndex] ?? currentNote;

      const isNoteInScale = scaleNotes?.includes(currentNote);
      let isInActiveList = false;
      let currentFinger = 0;

      if (isCurrentlyEditing || activeNotesList) {
        const activeNote = (displayedNotes || []).find((n) => n.string === stringIndex && n.fret === fret);
        if (activeNote) { isInActiveList = true; currentFinger = activeNote.finger || 0; }
      }

      // ─── Visibility & opacity logic ───────────────────────────────
      let isActive = false;
      let noteOpacity = 1;
      let isCompareShared = false;
      let isCompareOnlyA = false;
      let isCompareOnlyB = false;
      const followsChord = chordNotes.length > 0 && !isCurrentlyEditing && !compareMode && !isChordMode;
      const isChordTone = followsChord && chordNotes.includes(currentNote);

      if (isCurrentlyEditing) {
        isActive = isInActiveList;
        noteOpacity = isNoteInScale ? 1 : 0.4;
      } else if (compareMode) {
        const inA = scaleNotes?.includes(currentNote) ?? false;
        const inB = scaleNotesB?.includes(currentNote) ?? false;
        isActive = inA || inB;
        if (inA && inB) { isCompareShared = true; noteOpacity = 0.3; }
        else if (inA) { isCompareOnlyA = true; }
        else if (inB) { isCompareOnlyB = true; }
      } else if (activeNotesList && activeNotesList.length > 0) {
        if (showGhostNotes && !isChordMode) {
          isActive = isNoteInScale;
          noteOpacity = isInActiveList ? 1 : 0.15;
        } else {
          isActive = isInActiveList;
          noteOpacity = 1;
        }
      } else {
        isActive = isNoteInScale;
        noteOpacity = 1;
      }

      // Following the chords: the neck still draws the chosen scale, every note labelled. Its notes in
      // the chord sounding are the targets (gold), those of the next chord rings to aim at, the rest
      // neutral. A chord note the scale doesn't have isn't drawn. In a position, only its shape.
      let followVariant: NeckDot['variant'];
      if (followsChord) {
        const inShape = !activeNotesList?.length || isInActiveList;
        isActive = !!isNoteInScale && inShape;
        if (isChordTone) followVariant = currentNote === chordRoot ? 'chordRoot' : 'chord';
        else if (nextChordNotes.includes(currentNote)) followVariant = 'next';
        else followVariant = 'ghost';
        noteOpacity = 1;
        if (overlapScaleNotes?.length) {
          const inNext = overlapScaleNotes.includes(currentNote);
          if (isNoteInScale) {
            isActive = inShape;
            followVariant = inNext ? 'ghost' : 'leaving';
          } else if (inNext) {
            const span = activeNotesList?.length ? shapeSpan(stringIndex) : [0, FRETS];
            isActive = !!span && fret >= span[0] && fret <= span[1];
            followVariant = 'incoming';
          }
        }
      }

      if (!isActive) continue;

      // ─── Color logic ──────────────────────────────────────────────
      let bgColor = getIntervalColor ? getIntervalColor(interval) : '#c4b5fd';
      let textColor = (bgColor === '#f1c40f' || bgColor === '#2ecc71') ? '#000' : '#fff';
      // In compare mode, interval colors are overridden by A/B colors
      if (compareMode) {
        if (isCompareOnlyA) { bgColor = colorA; textColor = '#fff'; }
        else if (isCompareOnlyB) { bgColor = colorB; textColor = '#fff'; }
      }

      let displayText = labelMode === 'notes' ? writtenNote : intervalNameStr;
      if (followVariant === 'chord' || followVariant === 'chordRoot') {
        displayText = labelMode === 'notes' ? writtenNote : chordInterval(currentNoteIndex, chordRoot);
      } else if (followVariant === 'next') {
        displayText = labelMode === 'notes' ? writtenNote : chordInterval(currentNoteIndex, nextChordRoot);
      } else if (followVariant === 'ghost' || followVariant === 'leaving' || followVariant === 'incoming') {
        // Intervals from the chord sounding too, so every label on the neck has the same reference.
        displayText = labelMode === 'notes' ? writtenNote : chordInterval(currentNoteIndex, chordRoot);
      }
      // In compare mode always show note names for clarity
      if (compareMode) displayText = writtenNote;

      if (isChordMode && isInActiveList) {
        const written = (chordDisplayMode === 'degrees' && noteDegrees?.[currentNoteIndex]) || writtenNote;
        if (currentFinger > 0) {
          bgColor = FINGER_COLORS[currentFinger] || bgColor;
          textColor = '#fff';
          displayText = chordDisplayMode === 'fingers' ? currentFinger.toString() : written;
        } else {
          displayText = written;
        }
      }

      dots.push({
        row: stringIndex,
        fret,
        label: displayText,
        variant: followVariant,
        // Notes in both scales: half A, half B. Following the chords: the variant's own colours.
        background: followVariant ? undefined : isCompareShared ? `linear-gradient(90deg, ${colorA} 50%, ${colorB} 50%)` : bgColor,
        textColor: followVariant ? undefined : isCompareShared ? '#fff' : textColor,
        opacity: noteOpacity,
        ringed: isChordMode && isInActiveList && !!heldNotes?.some(h => h.string === stringIndex && h.fret === fret),
      });
    }
  });

  // ─── The next chord, just before the change: empty rings where its notes differ from this one ──
  if (isChordMode && nextShape?.length) {
    for (const n of nextShape) {
      if (n.fret < 0 || dots.some(d => d.row === n.string && d.fret === n.fret)) continue;
      dots.push({ row: n.string, fret: n.fret, label: '', variant: 'next' });
    }
  }

  // ─── Barres: from the top string of the chord down to the last note on that fret ──
  const barres: NeckBarre[] = [];
  if (isChordMode) {
    const chordNotes = (displayedNotes || []).filter((n) => n.fret >= 0);
    for (const fret of absoluteBarres || []) {
      const atFret = chordNotes.filter((n) => n.fret === fret);
      if (atFret.length === 0) continue;
      barres.push({
        fret,
        fromRow: Math.min(...chordNotes.map((n) => n.string)),
        toRow: Math.max(...atFret.map((n) => n.string)),
      });
    }
  }

  // ─── Before a change of scale: an arrow from each note that leaves to the new note that replaces
  // it, on the same string within a tone (G → G# from C minor to F minor pentatonic). ──
  const arrows: NeckArrow[] = [];
  if (overlapScaleNotes?.length) {
    const leaving = dots.filter(d => d.variant === 'leaving');
    for (const d of dots.filter(d => d.variant === 'incoming')) {
      const near = leaving
        .filter(l => l.row === d.row && Math.abs(l.fret - d.fret) <= 2)
        .sort((a, b) => Math.abs(a.fret - d.fret) - Math.abs(b.fret - d.fret))[0];
      if (near) arrows.push({ row: d.row, from: near.fret, to: d.fret });
    }
  }

  const canClick = isCurrentlyEditing || !!initAudio || !!playRealSound;
  const onCellClick = canClick ? (stringIndex: number, fret: number) => {
    const stringRootIndex = CHROMATIC_NOTES.indexOf(STANDARD_TUNING[stringIndex]);
    const baseOctave = Math.floor(STANDARD_BASES[stringIndex] / 12) - 1;
    handleCellClick(
      stringIndex,
      fret,
      CHROMATIC_NOTES[(stringRootIndex + fret) % 12],
      baseOctave + Math.floor((stringRootIndex + fret) / 12),
    );
  } : undefined;

  const canPlay = !compact && displayedNotes && displayedNotes.length > 0 && !isCurrentlyEditing && (playRealSound || initAudio);
  const showHeader = title || canPlay;

  return (
    <div className={compact ? styles.blockCompact : styles.block}>
      {showHeader ? (
        <div className={styles.row} style={{ justifyContent: title ? 'space-between' : 'flex-end' }}>
          {title && (
            <div className={styles.row2}>
              <h3 className={styles.subheading}>{title}</h3>
              {isDevMode && positionIndex !== undefined && setIsEditingPos && setDraftPosNotes && (
                isCurrentlyEditing ? (
                  <div className={styles.row3}>
                    <button onClick={() => setDraftPosNotes([])} className={styles.button}>
                      Limpiar
                    </button>
                    <button onClick={handleExportCustomPosition} className={styles.button2}>
                      Exportar a TS
                    </button>
                    <button onClick={() => setIsEditingPos(null)} className={styles.button3}>
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button onClick={() => {
                    setIsEditingPos(positionIndex);
                    setDraftPosNotes(activeNotesList ? [...activeNotesList] : []);
                  }} className={styles.button4}>
                    ✎ Editar Posición
                  </button>
                )
              )}
            </div>
          )}

          {canPlay && (
            <button
              onClick={handlePlayPos}
              className={styles.button5}
            >
              <span aria-hidden="true">▶</span> {isChordMode ? tf('playChord') : tf('playScale')}
            </button>
          )}
        </div>
      ) : null}

      <Neck
        frets={FRETS}
        dots={dots}
        barres={barres}
        arrows={arrows}
        mutedRows={mutedRows}
        lefty={leftyMode}
        editing={isCurrentlyEditing}
        onCellClick={onCellClick}
      />
    </div>
  );
}