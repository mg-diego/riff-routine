import React from 'react';
import { useTranslations } from 'next-intl';
import { CHROMATIC_NOTES, INTERVAL_NAMES, STANDARD_BASES, STANDARD_TUNING } from '@/lib/constants';
import { Neck, type NeckBarre, type NeckDot } from './Neck';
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
  chordDisplayMode?: 'notes' | 'fingers';
  absoluteBarres?: number[];
  getIntervalColor?: (interval: number) => string;

  // Compare mode
  compareMode?: boolean;
  scaleNotesB?: string[];
  colorA?: string;
  colorB?: string;

  /** Following the chords (improvisation): the notes of the chord sounding show in gold (its root
   *  ringed, labelled R/3/5/7 in interval mode) and the rest of the scale as small unlabelled dots. */
  chordNotes?: string[];
  chordRoot?: string;
  /** The chord after it: empty rings (stronger when `nextNear`), a cream ring around the notes both
   *  chords share and an arrow on the notes a semitone from one of the next chord. */
  nextChordNotes?: string[];
  nextChordRoot?: string;
  nextNear?: boolean;
  /** The scale following the chords changes with the next chord: notes it brings in and drops. */
  incomingScaleNotes?: string[];
  leavingScaleNotes?: string[];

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
  nextNear = false,
  incomingScaleNotes = [],
  leavingScaleNotes = [],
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
      const mappedNotes = playableNotes.map(n => {
        const stringRootIndex = CHROMATIC_NOTES.indexOf(STANDARD_TUNING[n.string]);
        const baseOctave = Math.floor(STANDARD_BASES[n.string] / 12) - 1;
        const noteName = CHROMATIC_NOTES[(stringRootIndex + n.fret) % 12];
        const octave = baseOctave + Math.floor((stringRootIndex + n.fret) / 12);
        return { note: noteName, octave, string: n.string, fret: n.fret };
      }).sort((a, b) => (STANDARD_BASES[a.string] + a.fret) - (STANDARD_BASES[b.string] + b.fret));

      playRealSound(mappedNotes, isChordMode);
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
  // In a position, notes outside its shape (the next chord's, a chord tone off the scale) still show
  // when they sit within its frets.
  const shapeFrets = activeNotesList.filter(n => n.fret >= 0).map(n => n.fret);
  const nearShape = (fret: number) =>
    !shapeFrets.length || (fret >= Math.min(...shapeFrets) - 1 && fret <= Math.max(...shapeFrets) + 1);
  const chordInterval = (noteIndex: number, root?: string) =>
    CHORD_INTERVALS[root ? (noteIndex - CHROMATIC_NOTES.indexOf(root) + 12) % 12 : 0];
  const mutedRows: number[] = [];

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

      // Following the chords: chord notes are the targets (even outside the scale), the next chord's
      // are rings to aim at, the rest of the scale stays as passing dots. In a position, its shape
      // (and what lies within its frets) counts as playable.
      let followVariant: NeckDot['variant'];
      let common = false;
      let arrow: NeckDot['arrow'];
      if (followsChord) {
        const inShape = !activeNotesList?.length || isInActiveList || (!isNoteInScale && nearShape(fret));
        const isNextTone = nextChordNotes.includes(currentNote);
        if (isChordTone && inShape) {
          isActive = true;
          noteOpacity = 1;
          followVariant = currentNote === chordRoot ? 'chordRoot' : 'chord';
          common = isNextTone;
          if (!isNextTone && nextChordNotes.length) {
            const up = CHROMATIC_NOTES[(currentNoteIndex + 1) % 12];
            const down = CHROMATIC_NOTES[(currentNoteIndex + 11) % 12];
            arrow = nextChordNotes.includes(up) ? 'up' : nextChordNotes.includes(down) ? 'down' : undefined;
          }
        } else if (isNextTone && inShape) {
          isActive = true;
          noteOpacity = nextNear ? 1 : 0.5;
          followVariant = 'next';
        } else if (isActive) {
          followVariant = leavingScaleNotes.includes(currentNote) ? 'ghostLeaving' : 'ghost';
          noteOpacity = inShape ? 1 : 0.35;
        } else if (incomingScaleNotes.includes(currentNote) && nearShape(fret)) {
          isActive = true;
          followVariant = 'ghostNext';
          noteOpacity = nextNear ? 1 : 0.6;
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

      let displayText = labelMode === 'notes' ? currentNote : intervalNameStr;
      if (followVariant === 'chord' || followVariant === 'chordRoot') {
        displayText = labelMode === 'notes' ? currentNote : chordInterval(currentNoteIndex, chordRoot);
      } else if (followVariant === 'next') {
        displayText = labelMode === 'notes' ? currentNote : chordInterval(currentNoteIndex, nextChordRoot);
      } else if (followVariant) {
        displayText = '';
      }
      // In compare mode always show note names for clarity
      if (compareMode) displayText = currentNote;

      if (isChordMode && isInActiveList) {
        if (currentFinger > 0) {
          bgColor = FINGER_COLORS[currentFinger] || bgColor;
          textColor = '#fff';
          displayText = chordDisplayMode === 'fingers' ? currentFinger.toString() : currentNote;
        } else {
          displayText = currentNote;
        }
      }

      dots.push({
        row: stringIndex,
        fret,
        label: displayText,
        variant: followVariant,
        common,
        arrow,
        // Notes in both scales: half A, half B. Following the chords: the variant's own colours.
        background: followVariant ? undefined : isCompareShared ? `linear-gradient(90deg, ${colorA} 50%, ${colorB} 50%)` : bgColor,
        textColor: followVariant ? undefined : isCompareShared ? '#fff' : textColor,
        opacity: noteOpacity,
      });
    }
  });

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

  const showHeader = title || (displayedNotes && displayedNotes.length > 0 && !isCurrentlyEditing && (playRealSound || initAudio));

  return (
    <div className={styles.block}>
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

          {displayedNotes && displayedNotes.length > 0 && !isCurrentlyEditing && (playRealSound || initAudio) && (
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
        mutedRows={mutedRows}
        lefty={leftyMode}
        editing={isCurrentlyEditing}
        onCellClick={onCellClick}
      />
    </div>
  );
}