// The form of an official backing track: which chord sounds at each moment of the video.
// Written by scripts/backing-tracks.mjs from content/backing-tracks/<id>.json and stored in
// backing_tracks.form. User tracks have none (their `chords` stay a plain list).
import type { ChordDefinition } from '@/lib/types';

/** A chord held for a number of bars (0.5 = half a bar). note "N" = no chord (a break). */
export interface FormChord extends ChordDefinition {
  bars: number;
}

export interface TrackForm {
  version: 1;
  /** Time signature, e.g. "4/4", "12/8". */
  meter: string;
  /** Tempo of the meter's beat: the quarter note in 4/4, the dotted quarter in 6/8, 9/8 and 12/8. */
  bpm: number;
  /** Second of the video where bar 1 starts. */
  offset: number;
  /** Only when the tempo drifts (a live recording): the start second of every bar, from bar 1. */
  barStarts?: number[];
  /** Chord sequences by name ("A", "intro", "outro"…), each starting on a bar line. */
  sections: Record<string, FormChord[]>;
  /** Sections in playing order: ["A", "A", "A"] is a three-times loop. */
  order: string[];
}

export const NO_CHORD = 'N';

/** Beats per bar as the bpm counts them: compound meters (6/8, 9/8, 12/8) count dotted quarters. */
export function beatsPerBar(meter: string): number {
  const [num, den] = meter.split('/').map(Number);
  return den === 8 && num % 3 === 0 && num > 3 ? num / 3 : num;
}

export const barSeconds = (form: TrackForm) => (beatsPerBar(form.meter) * 60) / form.bpm;

const sectionBars = (chords: FormChord[]) => chords.reduce((n, c) => n + c.bars, 0);

export const totalBars = (form: TrackForm) =>
  form.order.reduce((n, id) => n + sectionBars(form.sections[id] ?? []), 0);

/** Bar (from 0) where the order's `orderIndex`-th section starts. */
export const orderStartBar = (form: TrackForm, orderIndex: number) =>
  form.order.slice(0, orderIndex).reduce((n, id) => n + sectionBars(form.sections[id] ?? []), 0);

export const sectionLength = (form: TrackForm, section: string) => sectionBars(form.sections[section] ?? []);

export interface BarCellPart {
  chordIndex: number;
  chord: FormChord;
  /** Share of the bar (0–1) and whether the chord starts in this bar. */
  share: number;
  starts: boolean;
}

/** A section as bar cells, each with the chords that sound in it (a split bar has two). */
export function sectionCells(chords: FormChord[]): BarCellPart[][] {
  const total = Math.ceil(sectionBars(chords) - 1e-6);
  const cells: BarCellPart[][] = Array.from({ length: total }, () => []);
  let at = 0;
  chords.forEach((chord, chordIndex) => {
    let left = chord.bars;
    let first = true;
    while (left > 1e-6) {
      const cell = Math.floor(at + 1e-6);
      const take = Math.min(left, cell + 1 - at);
      cells[Math.min(cell, total - 1)].push({ chordIndex, chord, share: take, starts: first });
      first = false;
      at += take;
      left -= take;
    }
  });
  return cells;
}

/** Bar position (bar 0 = the first bar, fractional inside it) at a second of the video; null outside the form. */
export function barAt(form: TrackForm, time: number): number | null {
  const starts = form.barStarts;
  if (starts?.length) {
    if (time < starts[0]) return null;
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= time) lo = mid; else hi = mid - 1; }
    const next = starts[lo + 1] ?? starts[lo] + (lo > 0 ? starts[lo] - starts[lo - 1] : barSeconds(form));
    return lo + (time - starts[lo]) / (next - starts[lo]);
  }
  const bar = (time - form.offset) / barSeconds(form);
  return bar < 0 ? null : bar;
}

/** Second of the video where a bar starts (the inverse of barAt). */
export function timeOfBar(form: TrackForm, bar: number): number {
  const starts = form.barStarts;
  if (starts?.length) {
    const i = Math.min(Math.floor(bar), starts.length - 1);
    const len = (starts[i + 1] ?? starts[i] + barSeconds(form)) - starts[i];
    return starts[i] + (bar - i) * len;
  }
  return form.offset + bar * barSeconds(form);
}

export interface FormPosition {
  /** Index in `order` and the section playing. */
  orderIndex: number;
  section: string;
  /** How many times this section has started so far, from 1 (the chorus count in a loop). */
  pass: number;
  /** Bar inside the section, from 0, and progress through it (0–1). */
  barInSection: number;
  barProgress: number;
  /** Index in the section's chords of the chord playing, and the chord after it (null at the end). */
  chordIndex: number;
  chord: FormChord;
  next: FormChord | null;
  /** Bars left until the next chord. */
  barsToNext: number;
}

/** What is playing at a second of the video; null before bar 1 or after the last bar. */
export function positionAt(form: TrackForm, time: number): FormPosition | null {
  const bar = barAt(form, time);
  if (bar === null) return null;
  let start = 0;
  for (let o = 0; o < form.order.length; o++) {
    const id = form.order[o];
    const chords = form.sections[id] ?? [];
    const len = sectionBars(chords);
    if (bar < start + len) {
      const inSection = bar - start;
      let at = 0;
      for (let c = 0; c < chords.length; c++) {
        if (inSection < at + chords[c].bars) {
          const nextChord = chords[c + 1] ?? form.sections[form.order[o + 1]]?.[0] ?? null;
          return {
            orderIndex: o,
            section: id,
            pass: form.order.slice(0, o + 1).filter(s => s === id).length,
            barInSection: Math.floor(inSection),
            barProgress: inSection - Math.floor(inSection),
            chordIndex: c,
            chord: chords[c],
            next: nextChord,
            barsToNext: at + chords[c].bars - inSection,
          };
        }
        at += chords[c].bars;
      }
    }
    start += len;
  }
  return null;
}

/** The distinct chords of a form in order of appearance, for the scale analysis (no breaks). */
export function formChords(form: TrackForm): ChordDefinition[] {
  const seen = new Set<string>();
  const out: ChordDefinition[] = [];
  for (const id of form.order) {
    for (const { note, type } of form.sections[id] ?? []) {
      const key = `${note}:${type}`;
      if (note === NO_CHORD || seen.has(key)) continue;
      seen.add(key);
      out.push({ note, type });
    }
  }
  return out;
}
