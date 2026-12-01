// Music logic for the composition panel: a song sketch is a key plus sections of chords.
// Chords are stored as degrees (semitones above the tonic), so changing the key transposes
// the whole song. Everything here is pure; the panel only renders and plays it.
import { SCALES, STANDARD_BASES } from '@/lib/constants';
import type { ChordDefinition } from '@/lib/types';

export type Quality = 'major' | 'm' | 'dim' | 'aug' | '7' | 'm7' | 'maj7' | 'm7b5' | 'sus2' | 'sus4';
export type Mode = 'major' | 'minor';
export type SectionKind = 'intro' | 'verse' | 'prechorus' | 'chorus' | 'bridge' | 'solo' | 'outro';
export type StrumPattern = 'strum' | 'pad';

export interface SketchChord { degree: number; quality: Quality; beats: number }
export interface Section { id: string; kind: SectionKind; chords: SketchChord[]; lyrics: string }
export interface Sketch {
  title: string;
  /** Key name as offered in the selector (conventional spelling for the mode). */
  key: string;
  mode: Mode;
  bpm: number;
  pattern: StrumPattern;
  sevenths: boolean;
  sections: Section[];
  /**
   * Shapes picked instead of the first position: chord name ("C", "Bdim") → frets key
   * (lib/chordVoicing fretsKey). Kept when starting a new song: they are the player's choice.
   */
  shapes: Record<string, string>;
}

export const SECTION_KINDS: SectionKind[] = ['intro', 'verse', 'prechorus', 'chorus', 'bridge', 'solo', 'outro'];
export const BEAT_OPTIONS = [2, 4, 8] as const;
export const BPM_MIN = 40;
export const BPM_MAX = 220;

/** Keys with the spelling a musician would write (fewest accidentals for each mode). */
export const KEY_NAMES: Record<Mode, string[]> = {
  major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
  minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
};

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
/** Scale step (letter distance) of each chromatic degree: ♭II/II → 1, ♭III/III → 2, ♯IV → 3… */
const DEGREE_STEP = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Names the chord dictionary and the rest of the app understand. */
const STANDARD_NAMES = new Set([...SHARPS, ...FLATS]);

export const notePc = (name: string) => {
  const letter = LETTERS.indexOf(name[0]);
  if (letter < 0) return -1;
  const acc = name.slice(1).split('').reduce((n, c) => n + (c === '#' ? 1 : c === 'b' ? -1 : 0), 0);
  return (LETTER_PC[letter] + acc + 12) % 12;
};

const prefersFlats = (key: string, mode: Mode) =>
  key.includes('b') || (mode === 'major' ? key === 'F' : ['D', 'G', 'C', 'F'].includes(key));

/** Spell the note `semis` above `root` with the letter its degree calls for (B♭ in F, not A♯). */
export function spellNote(root: string, semis: number, flats = root.includes('b')): string {
  const rootPc = notePc(root);
  const pitch = (rootPc + semis + 120) % 12;
  const letter = (LETTERS.indexOf(root[0]) + DEGREE_STEP[((semis % 12) + 12) % 12]) % 7;
  const diff = (pitch - LETTER_PC[letter] + 12) % 12;
  const acc = diff === 0 ? '' : diff === 1 ? '#' : diff === 11 ? 'b' : null;
  const name = acc === null ? null : `${LETTERS[letter]}${acc}`;
  if (name && STANDARD_NAMES.has(name)) return name;
  return (flats ? FLATS : SHARPS)[pitch];
}

export const chordRoot = (sketch: Pick<Sketch, 'key' | 'mode'>, degree: number) =>
  spellNote(sketch.key, degree, prefersFlats(sketch.key, sketch.mode));

const QUALITY_LABEL: Record<Quality, string> = {
  major: '', m: 'm', dim: 'dim', aug: 'aug', '7': '7', m7: 'm7', maj7: 'maj7', m7b5: 'm7♭5', sus2: 'sus2', sus4: 'sus4',
};

export const QUALITY_INTERVALS: Record<Quality, number[]> = {
  major: [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8],
  '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m7b5: [0, 3, 6, 10],
  sus2: [0, 2, 7], sus4: [0, 5, 7],
};

/** Triad family, used to match chords whatever their extension: M (major-ish), m, d (diminished). */
const family = (q: Quality) => (q === 'm' || q === 'm7' ? 'm' : q === 'dim' || q === 'm7b5' ? 'd' : 'M');
export const chordKey = (c: Pick<SketchChord, 'degree' | 'quality'>) => `${c.degree}${family(c.quality)}`;

export function chordName(sketch: Pick<Sketch, 'key' | 'mode'>, c: Pick<SketchChord, 'degree' | 'quality'>) {
  return `${chordRoot(sketch, c.degree)}${QUALITY_LABEL[c.quality]}`;
}

const ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
const ROMAN_SUFFIX: Record<Quality, string> = {
  major: '', m: '', dim: '°', aug: '+', '7': '7', m7: '7', maj7: 'maj7', m7b5: 'ø7', sus2: 'sus2', sus4: 'sus4',
};

export function romanFor(c: Pick<SketchChord, 'degree' | 'quality'>) {
  const base = ROMAN[c.degree];
  const lower = family(c.quality) !== 'M';
  return `${lower ? base.toLowerCase() : base}${ROMAN_SUFFIX[c.quality]}`;
}

/** What the chord and the app's other tools (improvisation, chord dictionary) call it. */
export const toChordDefinition = (sketch: Pick<Sketch, 'key' | 'mode'>, c: SketchChord): ChordDefinition => ({
  note: chordRoot(sketch, c.degree),
  type: c.quality,
});

// ── Palette ──────────────────────────────────────────────────────────

export type HarmonicFunction = 'tonic' | 'subdominant' | 'dominant';
export interface PaletteChord { degree: number; quality: Quality; fn?: HarmonicFunction; hint?: string }

const DIATONIC: Record<Mode, { degrees: number[]; triads: Quality[]; sevenths: Quality[]; fns: HarmonicFunction[] }> = {
  major: {
    degrees: [0, 2, 4, 5, 7, 9, 11],
    triads: ['major', 'm', 'm', 'major', 'major', 'm', 'dim'],
    sevenths: ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'],
    fns: ['tonic', 'subdominant', 'tonic', 'subdominant', 'dominant', 'tonic', 'dominant'],
  },
  minor: {
    degrees: [0, 2, 3, 5, 7, 8, 10],
    triads: ['m', 'dim', 'major', 'm', 'm', 'major', 'major'],
    sevenths: ['m7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7', '7'],
    fns: ['tonic', 'subdominant', 'tonic', 'subdominant', 'dominant', 'subdominant', 'dominant'],
  },
};

export function diatonicChords(mode: Mode, sevenths: boolean): PaletteChord[] {
  const d = DIATONIC[mode];
  return d.degrees.map((degree, i) => ({ degree, quality: (sevenths ? d.sevenths : d.triads)[i], fn: d.fns[i] }));
}

/** Chords from outside the key that sound good in it: borrowed from the parallel mode and secondary dominants. */
const COLOUR: Record<Mode, PaletteChord[]> = {
  major: [
    { degree: 5, quality: 'm', hint: 'borrowedMinor' },
    { degree: 8, quality: 'major', hint: 'borrowedMinor' },
    { degree: 10, quality: 'major', hint: 'borrowedMinor' },
    { degree: 3, quality: 'major', hint: 'borrowedMinor' },
    { degree: 2, quality: '7', hint: 'secondaryV' },
    { degree: 4, quality: '7', hint: 'secondaryVi' },
    { degree: 9, quality: '7', hint: 'secondaryIi' },
    { degree: 0, quality: '7', hint: 'secondaryIv' },
  ],
  minor: [
    { degree: 7, quality: 'major', hint: 'harmonicMinor' },
    { degree: 7, quality: '7', hint: 'harmonicMinor' },
    { degree: 11, quality: 'dim', hint: 'harmonicMinor' },
    { degree: 5, quality: 'major', hint: 'dorian' },
    { degree: 1, quality: 'major', hint: 'neapolitan' },
    { degree: 0, quality: 'major', hint: 'picardy' },
  ],
};

export const colourChords = (mode: Mode) => COLOUR[mode];

/** Chords that commonly follow each chord (by degree + triad family), most usual first. */
const NEXT: Record<Mode, Record<string, string[]>> = {
  major: {
    '0M': ['5M', '7M', '9m', '2m'], '2m': ['7M', '11d', '5M'], '4m': ['9m', '5M'],
    '5M': ['7M', '0M', '2m', '5m'], '7M': ['0M', '9m', '5M'], '9m': ['5M', '2m', '7M'], '11d': ['0M', '9m'],
    '5m': ['0M'], '8M': ['10M', '7M', '0M'], '10M': ['0M', '5M'], '3M': ['8M', '5M', '10M'],
    '2M': ['7M'], '4M': ['9m'], '9M': ['2m'],
  },
  minor: {
    '0m': ['5m', '10M', '8M', '7M'], '2d': ['7M', '7m'], '3M': ['8M', '5m', '10M'],
    '5m': ['7M', '0m', '10M'], '7m': ['0m', '8M'], '7M': ['0m', '8M'], '8M': ['10M', '3M', '5m', '7M'],
    '10M': ['0m', '3M', '8M'], '5M': ['0m', '10M'], '1M': ['7M', '0m'], '11d': ['0m'], '0M': ['5m', '5M'],
  },
};

export const nextChordKeys = (mode: Mode, c: Pick<SketchChord, 'degree' | 'quality'> | null): string[] =>
  c ? NEXT[mode][chordKey(c)] ?? [] : [];

export type SubReason = 'relative' | 'function' | 'borrowed' | 'tritone' | 'dominant' | 'harmonic';
export interface Substitution { degree: number; quality: Quality; reason: SubReason }

/** Chords that can take the place of each chord (same function or shared notes). */
const SUBS: Record<Mode, Record<string, Substitution[]>> = {
  major: {
    '0M': [{ degree: 9, quality: 'm', reason: 'relative' }, { degree: 4, quality: 'm', reason: 'function' }],
    '2m': [{ degree: 5, quality: 'major', reason: 'function' }, { degree: 5, quality: 'm', reason: 'borrowed' }],
    '4m': [{ degree: 0, quality: 'major', reason: 'function' }],
    '5M': [{ degree: 2, quality: 'm', reason: 'function' }, { degree: 5, quality: 'm', reason: 'borrowed' }, { degree: 8, quality: 'major', reason: 'borrowed' }],
    '7M': [{ degree: 11, quality: 'dim', reason: 'dominant' }, { degree: 1, quality: '7', reason: 'tritone' }, { degree: 10, quality: 'major', reason: 'borrowed' }],
    '9m': [{ degree: 0, quality: 'major', reason: 'relative' }, { degree: 5, quality: 'major', reason: 'function' }],
    '11d': [{ degree: 7, quality: '7', reason: 'dominant' }],
  },
  minor: {
    '0m': [{ degree: 3, quality: 'major', reason: 'relative' }, { degree: 8, quality: 'major', reason: 'function' }],
    '2d': [{ degree: 5, quality: 'm', reason: 'function' }],
    '3M': [{ degree: 0, quality: 'm', reason: 'relative' }],
    '5m': [{ degree: 2, quality: 'dim', reason: 'function' }, { degree: 8, quality: 'major', reason: 'function' }, { degree: 5, quality: 'major', reason: 'borrowed' }],
    '7m': [{ degree: 7, quality: '7', reason: 'harmonic' }],
    '7M': [{ degree: 11, quality: 'dim', reason: 'dominant' }, { degree: 1, quality: '7', reason: 'tritone' }],
    '8M': [{ degree: 0, quality: 'm', reason: 'function' }, { degree: 5, quality: 'm', reason: 'function' }],
    '10M': [{ degree: 7, quality: 'major', reason: 'harmonic' }],
  },
};

export const substitutionsFor = (mode: Mode, c: SketchChord): Substitution[] => SUBS[mode][chordKey(c)] ?? [];

// ── Sound ────────────────────────────────────────────────────────────

/** A guitar-like voicing when no chord shape is loaded: root in the bass, the rest stacked above. */
export function fallbackVoicing(rootPc: number, quality: Quality): number[] {
  const bass = 40 + ((rootPc - 4 + 12) % 12); // E2..D#3
  const upper: number[] = [];
  let floor = 52; // E3
  for (const interval of QUALITY_INTERVALS[quality]) {
    const pc = (rootPc + interval) % 12;
    let midi = floor;
    while (midi % 12 !== pc) midi++;
    upper.push(midi);
    floor = midi + 1;
  }
  return [bass, ...upper];
}

/** MIDI notes of a chord-dictionary shape (frets listed from the low E string). */
export const shapeMidis = (frets: (number | 'X')[]) =>
  frets.flatMap((f, i) => (f === 'X' ? [] : [STANDARD_BASES[5 - i] + f])).sort((a, b) => a - b);

/** Tone/sampler note name of a MIDI number ("E2", "G#3"). */
export const midiToNote = (midi: number) => `${SHARPS[midi % 12]}${Math.floor(midi / 12) - 1}`;

// ── Sketch helpers ───────────────────────────────────────────────────

export const newId = () => Math.random().toString(36).slice(2, 10);

export const emptySketch = (): Sketch => ({
  title: '',
  key: 'C',
  mode: 'major',
  bpm: 90,
  pattern: 'strum',
  sevenths: false,
  sections: [{ id: newId(), kind: 'verse', chords: [], lyrics: '' }],
  shapes: {},
});

const MAX_SHAPES = 200;

/** Chosen shapes read from storage: string → string entries only. */
function parseShapes(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>)
      .filter((e): e is [string, string] => typeof e[1] === 'string' && e[0].length <= 16 && e[1].length <= 40)
      .slice(0, MAX_SHAPES),
  );
}

export const totalBeats = (chords: SketchChord[]) => chords.reduce((n, c) => n + c.beats, 0);

/** A stored or received chord the panel can play. */
const isChord = (c: SketchChord) =>
  Number.isInteger(c.degree) && c.degree >= 0 && c.degree < 12 &&
  c.quality in QUALITY_INTERVALS && Number.isInteger(c.beats) && c.beats > 0 && c.beats <= 8;

/** Sanitise a sketch read from storage (older or hand-edited data must not crash the panel). */
export function parseSketch(raw: unknown): Sketch | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<Sketch>;
  const mode: Mode = s.mode === 'minor' ? 'minor' : 'major';
  if (!s.key || !KEY_NAMES[mode].includes(s.key) || !Array.isArray(s.sections) || !s.sections.length) return null;
  const sections = s.sections
    .filter(sec => sec && SECTION_KINDS.includes(sec.kind) && Array.isArray(sec.chords))
    .map(sec => ({
      id: typeof sec.id === 'string' ? sec.id : newId(),
      kind: sec.kind,
      lyrics: typeof sec.lyrics === 'string' ? sec.lyrics : '',
      chords: sec.chords.filter(c => c && isChord(c)),
    }));
  if (!sections.length) return null;
  return {
    title: typeof s.title === 'string' ? s.title : '',
    key: s.key,
    mode,
    bpm: typeof s.bpm === 'number' ? Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(s.bpm))) : 90,
    pattern: s.pattern === 'pad' ? 'pad' : 'strum',
    sevenths: !!s.sevenths,
    sections,
    shapes: parseShapes(s.shapes),
  };
}

/** Plain-text chord chart (one bar per cell) to paste anywhere. */
export function chartText(sketch: Sketch, labels: { section: (s: Section, n: number) => string; header: string }): string {
  const lines = [labels.header, ''];
  sketch.sections.forEach((sec, i) => {
    lines.push(`[${labels.section(sec, i)}]`);
    if (sec.chords.length) {
      const cells: string[] = [];
      let bar: string[] = [];
      let beats = 0;
      for (const c of sec.chords) {
        // A chord longer than a bar fills several cells (the extra ones shown as %).
        let left = c.beats;
        let first = true;
        while (left > 0) {
          const take = Math.min(left, 4 - beats);
          bar.push(first ? chordName(sketch, c) : '%');
          first = false;
          left -= take;
          beats += take;
          if (beats === 4) { cells.push(bar.join(' ')); bar = []; beats = 0; }
        }
      }
      if (bar.length) cells.push(bar.join(' '));
      for (let b = 0; b < cells.length; b += 4) lines.push(`| ${cells.slice(b, b + 4).join(' | ')} |`);
    }
    if (sec.lyrics.trim()) lines.push(sec.lyrics.trim());
    lines.push('');
  });
  return lines.join('\n').trim() + '\n';
}

/** Scale notes spelled from `root` (letters follow the degrees where the scale has seven notes). */
export function scaleNotes(root: string, scaleName: string): string[] {
  const intervals: number[] = SCALES[scaleName]?.intervals ?? [];
  const flats = root.includes('b') || root === 'F';
  return intervals.map(i => spellNote(root, i, flats));
}

/** Prefer the key's accidentals for a note name that came out of another helper with sharps. */
export const respell = (name: string, sketch: Pick<Sketch, 'key' | 'mode'>) => {
  const pc = notePc(name);
  return pc < 0 ? name : (prefersFlats(sketch.key, sketch.mode) ? FLATS : SHARPS)[pc];
};

// ── Arriving from another tool ───────────────────────────────────────

/** A key (and maybe a progression) another tool hands over: harmonization → "compose in this key". */
export interface IncomingSketch { key: string; mode: Mode; chords: SketchChord[]; sevenths?: boolean }

/** Chords as `degree:quality:beats`, comma separated, for a URL. */
export const encodeChords = (chords: SketchChord[]) =>
  chords.map(c => `${c.degree}:${c.quality}:${c.beats}`).join(',');

export function decodeChords(text: string): SketchChord[] {
  return text.split(',').filter(Boolean).slice(0, 32).map(item => {
    const [degree, quality, beats] = item.split(':');
    return { degree: Number(degree), quality: quality as Quality, beats: Number(beats) };
  }).filter(isChord);
}

/** Reads `key`, `tonality`, `prog` and `sevenths` (see lib/toolLinks); null when there is no valid key. */
export function parseIncoming(params: Record<string, string>): IncomingSketch | null {
  const mode: Mode = params.tonality === 'minor' ? 'minor' : 'major';
  const pc = params.key ? notePc(params.key) : -1;
  if (pc < 0) return null;
  // Take the spelling the key selector offers (D♭ major, C♯ minor).
  const key = KEY_NAMES[mode].find(k => notePc(k) === pc)!;
  return {
    key, mode,
    chords: params.prog ? decodeChords(params.prog) : [],
    sevenths: params.sevenths === undefined ? undefined : params.sevenths === '1',
  };
}

/** A new song in the incoming key, keeping the tempo and accompaniment of the current one. */
export const sketchFromIncoming = (incoming: IncomingSketch, current: Sketch): Sketch => ({
  ...emptySketch(),
  bpm: current.bpm,
  pattern: current.pattern,
  key: incoming.key,
  mode: incoming.mode,
  sevenths: incoming.sevenths ?? current.sevenths,
  sections: [{ id: newId(), kind: 'verse', chords: incoming.chords.map(c => ({ ...c })), lyrics: '' }],
  shapes: current.shapes,
});
