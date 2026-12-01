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
  colorB = '#f43f5e'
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
        // Notes in both scales: half A, half B
        background: isCompareShared ? `linear-gradient(90deg, ${colorA} 50%, ${colorB} 50%)` : bgColor,
        textColor: isCompareShared ? '#fff' : textColor,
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