import { CHROMATIC_NOTES, STANDARD_BASES, STANDARD_TUNING } from '@/lib/constants';

/** A note of a position: string 0 = high E … 5 = low E (like STANDARD_TUNING). */
export interface PositionNote { string: number; fret: number; note: string }
export interface ScalePosition { activeNotes: PositionNote[]; startFret: number; title: string; id: string }

/** Hand-made fingering: root on `rootStr`, notes as (string, fret offset from the root). */
interface CustomPosition { rootStr: number; notes: { s: number; o: number }[] }
export interface PositionScaleData { intervals: number[]; customPositions?: Record<string, CustomPosition> }

type TitleFn = (key: 'positionTitle' | 'positionFretTitle', values: Record<string, string | number>) => string;
const defaultTitle: TitleFn = (_key, values) => String(values.pos);

/**
 * Playable positions of a scale over the whole neck, as the scales panel shows
 * them: hand-made fingerings when the scale has them, otherwise 3 notes per
 * string (2 for pentatonics) or, for arpeggios, a fret-distance cost model.
 * Each position also appears an octave (and two) higher when it fits.
 * `rootNote` uses the sharp chromatic names of CHROMATIC_NOTES.
 */
export function computeScalePositions(rootNote: string, scaleData: PositionScaleData, t: TitleFn = defaultTitle): ScalePosition[] {
    const rootIndex = CHROMATIC_NOTES.indexOf(rootNote);
    const scaleNotes: string[] = scaleData.intervals.map((interval: number) => CHROMATIC_NOTES[(rootIndex + interval) % 12]);
  const N = scaleNotes.length;
  const baseLowest = STANDARD_BASES[5];
  const stringBasesInternal = STANDARD_BASES.map(b => b - baseLowest);
  const eRootIndex = CHROMATIC_NOTES.indexOf(STANDARD_TUNING[5]);

  let positions: { activeNotes: PositionNote[], startFret: number, title: string, id: string }[] = [];

  if (N <= 4) {
    const scalePitches: number[] = [];
    for (let pitch = 0; pitch <= 60; pitch++) {
      const noteName = CHROMATIC_NOTES[(eRootIndex + pitch) % 12];
      if (scaleNotes.includes(noteName)) scalePitches.push(pitch);
    }

    for (let p = 0; p < N; p++) {
      const activeNotes = [];
      const startNote = scaleNotes[p];
      let baseFret = (CHROMATIC_NOTES.indexOf(startNote) - eRootIndex + 12) % 12;
      if (baseFret === 0) baseFret += 12;

      const startPitch = baseFret;
      let startIndex = scalePitches.indexOf(startPitch);
      if (startIndex === -1) startIndex = scalePitches.indexOf(startPitch + 12);

      let currentIndex = startIndex;
      let currentString = 5;
      let currentFret = scalePitches[currentIndex] - stringBasesInternal[5];
      let notesOnString = 0;

      while (currentIndex < scalePitches.length && currentString >= 0) {
        const pitch = scalePitches[currentIndex];
        const fretSame = pitch - stringBasesInternal[currentString];
        const fretNext = currentString > 0 ? pitch - stringBasesInternal[currentString - 1] : -1;
        let placeOnSame = false;

        if (notesOnString === 0) {
          placeOnSame = true;
        } else if (notesOnString < 2 && fretSame <= currentFret + 5) {
          const costSame = (fretSame - currentFret) * 1;
          let costNext = Infinity;
          if (fretNext >= 0) {
            if (fretNext < currentFret) costNext = (currentFret - fretNext) * 3 + 2;
            else costNext = (fretNext - currentFret) * 1 + 2;
          }
          if (costSame <= costNext) placeOnSame = true;
        }

        if (placeOnSame && fretSame >= 0 && fretSame <= 24) {
          activeNotes.push({ string: currentString, fret: fretSame, note: CHROMATIC_NOTES[(eRootIndex + pitch) % 12] });
          currentFret = fretSame;
          notesOnString++;
          currentIndex++;
        } else {
          currentString--;
          notesOnString = 0;
        }
      }

      const string6Note = activeNotes.find(n => n.string === 5);
      const startFret = string6Note ? string6Note.fret : 0;
      positions.push({ activeNotes, startFret, title: t('positionTitle', { pos: String(p + 1) }), id: String(p + 1) });
    }
  } else if (N === 6) {
    // 6-note scales (blues): neither 2 nor 3 notes per string fits, so use the classic
    // box: a 5-fret window from the start note on the 6th string, climbing string by
    // string without repeating a pitch already played on the previous string.
    for (let p = 0; p < N; p++) {
      let startFret = (CHROMATIC_NOTES.indexOf(scaleNotes[p]) - eRootIndex + 12) % 12;
      if (startFret === 0) startFret = 12;
      const activeNotes: PositionNote[] = [];
      let highest = -1;
      for (let s = 5; s >= 0; s--) {
        for (let fret = Math.max(0, startFret - 1); fret <= startFret + 3; fret++) {
          const pitch = stringBasesInternal[s] + fret;
          const noteName = CHROMATIC_NOTES[(eRootIndex + pitch) % 12];
          if (scaleNotes.includes(noteName) && pitch > highest) activeNotes.push({ string: s, fret, note: noteName });
        }
        const onString = activeNotes.filter(n => n.string === s);
        if (onString.length) highest = stringBasesInternal[s] + Math.max(...onString.map(n => n.fret));
      }
      positions.push({ activeNotes, startFret, title: t('positionFretTitle', { pos: String(p + 1), fret: startFret }), id: String(p + 1) });
    }
  } else {
    // 2 notes per string for pentatonics, 3 for 7-note scales
    const nps = N <= 5 ? 2 : 3;
    for (let p = 0; p < N; p++) {
      let activeNotes: { string: number, fret: number, note: string }[] = [];
      const startNote = scaleNotes[p];
      const baseFret = (CHROMATIC_NOTES.indexOf(startNote) - eRootIndex + 12) % 12;
      // Build an octave up so no note falls below an open string (that used to jump
      // a whole octave mid-position), then bring it down if it fits on the neck.
      let currentPitch = baseFret + 12;

      for (let s = 5; s >= 0; s--) {
        let found = 0;
        while (found < nps) {
          const noteName = CHROMATIC_NOTES[(eRootIndex + currentPitch) % 12];
          if (scaleNotes.includes(noteName)) {
            let fret = currentPitch - stringBasesInternal[s];
            if (fret < 0) { fret += 12; currentPitch += 12; }
            activeNotes.push({ string: s, fret: fret, note: noteName });
            found++;
          }
          currentPitch++;
        }
      }

      if (Math.min(...activeNotes.map(n => n.fret)) >= 12) activeNotes = activeNotes.map(n => ({ ...n, fret: n.fret - 12 }));

      const string6Note = activeNotes.find(n => n.string === 5);
      let startFret = string6Note ? string6Note.fret : 0;

      if (startFret === 0) {
        activeNotes = activeNotes.map(n => ({ ...n, fret: n.fret + 12 }));
        startFret += 12;
      }

      positions.push({ activeNotes, startFret, title: t('positionFretTitle', { pos: String(p + 1), fret: startFret }), id: String(p + 1) });
    }
  }

  positions = positions.map((pos) => {
    const customPosData = scaleData.customPositions?.[pos.id];

    if (customPosData && customPosData.rootStr !== undefined) {
      const rootStr = customPosData.rootStr;
      const stringRootIndex = CHROMATIC_NOTES.indexOf(STANDARD_TUNING[rootStr]);

      let anchorFret = (CHROMATIC_NOTES.indexOf(rootNote) - stringRootIndex + 12) % 12;

      const minOffset = Math.min(...customPosData.notes.map((n: { s: number; o: number }) => n.o));
      if (anchorFret + minOffset < 0) {
        anchorFret += 12;
      }

      const customActiveNotes = customPosData.notes.map((n: { s: number; o: number }) => {
        const fret = anchorFret + n.o;
        const noteName = CHROMATIC_NOTES[(CHROMATIC_NOTES.indexOf(STANDARD_TUNING[n.s]) + fret) % 12];
        return { string: n.s, fret, note: noteName };
      }).filter((n: PositionNote) => n.fret >= 0 && n.fret <= 24);

      const fallbackStartFret = customActiveNotes.length > 0 ? Math.min(...customActiveNotes.map((n: { string: number; fret: number; note: string }) => n.fret)) : 0;
      return { ...pos, activeNotes: customActiveNotes, startFret: fallbackStartFret };
    }
    return pos;
  });

  positions = positions.filter(pos => {
    if (scaleData.customPositions?.[pos.id]) return true;

    if (scaleData.customPositions) {
      const hasVariants = Object.keys(scaleData.customPositions).some(key => {
        const regex = new RegExp(`^${pos.id}[a-zA-Z]+$`);
        return regex.test(key);
      });

      if (hasVariants) return false;
    }
    return true;
  });

  if (scaleData.customPositions) {
    Object.keys(scaleData.customPositions).forEach(key => {
      if (!positions.some(p => p.id === key)) {
        const customPosData = scaleData.customPositions![key];
        if (customPosData && customPosData.rootStr !== undefined) {
          const rootStr = customPosData.rootStr;
          const stringRootIndex = CHROMATIC_NOTES.indexOf(STANDARD_TUNING[rootStr]);

          let anchorFret = (CHROMATIC_NOTES.indexOf(rootNote) - stringRootIndex + 12) % 12;

          const minOffset = Math.min(...customPosData.notes.map((n: { s: number; o: number }) => n.o));
          if (anchorFret + minOffset < 0) anchorFret += 12;

          const customActiveNotes = customPosData.notes.map((n: { s: number; o: number }) => {
            const fret = anchorFret + n.o;
            const noteName = CHROMATIC_NOTES[(CHROMATIC_NOTES.indexOf(STANDARD_TUNING[n.s]) + fret) % 12];
            return { string: n.s, fret, note: noteName };
          }).filter((n: PositionNote) => n.fret >= 0 && n.fret <= 24);

          const fallbackStartFret = customActiveNotes.length > 0 ? Math.min(...customActiveNotes.map((n: { string: number; fret: number; note: string }) => n.fret)) : 0;

          positions.push({
            activeNotes: customActiveNotes,
            startFret: fallbackStartFret,
            title: t('positionTitle', { pos: key }),
            id: key
          });
        }
      }
    });
  }

  const extendedPositions: { activeNotes: PositionNote[]; startFret: number; title: string; id: string }[] = [];

  positions.forEach(pos => {
    extendedPositions.push(pos);

    const newStartFret12 = pos.startFret + 12;
    if (newStartFret12 <= 24) {
      const newActiveNotes = pos.activeNotes
        .map((n: { string: number; fret: number; note: string }) => ({ ...n, fret: n.fret + 12 }))
        .filter((n: { string: number; fret: number; note: string }) => n.fret <= 24);

      if (newActiveNotes.length > 0) {
        extendedPositions.push({
          activeNotes: newActiveNotes,
          startFret: newStartFret12,
          title: t('positionFretTitle', { pos: pos.id, fret: newStartFret12 }),
          id: pos.id
        });
      }
    }

    const newStartFret24 = pos.startFret + 24;
    if (newStartFret24 <= 24) {
      const newActiveNotes = pos.activeNotes
        .map((n: { string: number; fret: number; note: string }) => ({ ...n, fret: n.fret + 24 }))
        .filter((n: { string: number; fret: number; note: string }) => n.fret <= 24);

      if (newActiveNotes.length > 0) {
        extendedPositions.push({
          activeNotes: newActiveNotes,
          startFret: newStartFret24,
          title: t('positionFretTitle', { pos: pos.id, fret: newStartFret24 }),
          id: pos.id
        });
      }
    }
  });

  return extendedPositions.sort((a, b) => a.startFret - b.startFret);
}
