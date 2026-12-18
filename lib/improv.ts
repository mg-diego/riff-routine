// Harmony helpers for the improvisation panel: chord tones, roman numerals and
// scale suggestions for a backing track (from its key or its chord progression), and
// reading a progression typed as text ("Am F C G").
import { CHROMATIC_NOTES, ENHARMONICS, SCALES, BASIC_SCALE_SUGGESTIONS, SHARP_NOTES, FLAT_NOTES } from '@/lib/constants';
import { parseChord, suffixTones } from '@/lib/chordSymbols';
import type { ChordDefinition } from '@/lib/types';

/** Semitones above the root for each chord suffix of the chord dictionary. */
const SUFFIX_INTERVALS: Record<string, number[]> = {
  major: [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8],
  sus2: [0, 2, 7], sus4: [0, 5, 7], sus2sus4: [0, 2, 5, 7], '5': [0, 7],
  majb5: [0, 4, 6], 'm#5': [0, 3, 8], mbb5: [0, 3, 5], 'sus4#5': [0, 5, 8], sus2b5: [0, 2, 6], 'sus2#5': [0, 2, 8],
  '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], mmaj7: [0, 3, 7, 11],
  dim7: [0, 3, 6, 9], aug7: [0, 4, 8, 10], augmaj7: [0, 4, 8, 11],
  '7b5': [0, 4, 6, 10], maj7b5: [0, 4, 6, 11], m7b5: [0, 3, 6, 10], mmaj7b5: [0, 3, 6, 11], mmaj7bb5: [0, 3, 5, 11],
  'm7#5': [0, 3, 8, 10], 'mmaj7#5': [0, 3, 8, 11],
  '7b9': [0, 4, 7, 10, 1], '7#9': [0, 4, 7, 10, 3], '7#9b5': [0, 4, 6, 10, 3],
  '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '6b5': [0, 4, 6, 9], '6add9': [0, 4, 7, 9, 2], m6add9: [0, 3, 7, 9, 2],
  '9': [0, 4, 7, 10, 2], m9: [0, 3, 7, 10, 2], maj9: [0, 4, 7, 11, 2], mmaj9: [0, 3, 7, 11, 2],
  '9b5': [0, 4, 6, 10, 2], aug9: [0, 4, 8, 10, 2], '9sus4': [0, 5, 7, 10, 2], augmaj9: [0, 4, 8, 11, 2],
  '11': [0, 4, 7, 10, 2, 5], m11: [0, 3, 7, 10, 2, 5], maj11: [0, 4, 7, 11, 2, 5], mmaj11: [0, 3, 7, 11, 2, 5],
  'maj#11': [0, 4, 7, 11, 6],
  '13': [0, 4, 7, 10, 2, 9], m13: [0, 3, 7, 10, 2, 9], maj13: [0, 4, 7, 11, 2, 9], mmaj13: [0, 3, 7, 11, 2, 9],
  '7sus2': [0, 2, 7, 10], maj7sus2: [0, 2, 7, 11], '7sus4': [0, 5, 7, 10], maj7sus4: [0, 5, 7, 11],
  '7sus2#5': [0, 2, 8, 10], '7sus4#5': [0, 5, 8, 10], 'maj7sus4#5': [0, 5, 8, 11],
  '7sus2sus4': [0, 2, 5, 7, 10], maj7sus2sus4: [0, 2, 5, 7, 11],
  add9: [0, 4, 7, 2],
};

/** Scales worth suggesting for improvisation, in the order they are offered. */
const IMPROV_SCALES = [
  'pentatonic-minor', 'pentatonic-major', 'blues',
  'aeolian', 'ionian', 'dorian', 'mixolydian', 'phrygian', 'lydian', 'locrian',
  'harmonic-minor', 'melodic-minor', 'harmonic-major',
  'double-harmonic', 'hungarian', 'persian', 'neopolitan', 'neopolitan-minor', 'hirajoshi',
];
/** Colourful scales only offered when none of the common ones fit. */
const EXOTIC_SCALES = new Set(['double-harmonic', 'hungarian', 'persian', 'neopolitan', 'neopolitan-minor', 'hirajoshi']);
const MAX_SUGGESTIONS = 6;

export const normalizeNote = (note: string) => ENHARMONICS[note] || note;
const pc = (note: string) => CHROMATIC_NOTES.indexOf(normalizeNote(note));

const splitSuffix = (suffix: string) => {
  const [quality, bass] = suffix.split('/');
  return { quality: quality || 'major', bass: bass || null };
};

const isMinorQuality = (q: string) => (q.startsWith('m') && !q.startsWith('maj')) || q.startsWith('dim');
const isDominant = (q: string) => /^(7|9|11|13)/.test(q) && !q.includes('sus');

/** Pitch classes (0–11) a chord sounds, including a slash bass. */
export function chordPitchClasses(chord: ChordDefinition): number[] {
  const root = pc(chord.note);
  if (root < 0) return [];
  const { quality, bass } = splitSuffix(chord.type);
  // A typed suffix the table lacks ("7#11", "m(maj7)") is read by the chord-symbol parser.
  const intervals = SUFFIX_INTERVALS[quality]
    ?? suffixTones(quality === 'major' ? '' : quality)?.map(t => t.pc)
    ?? (isMinorQuality(quality) ? SUFFIX_INTERVALS.m : SUFFIX_INTERVALS.major);
  const set = new Set(intervals.map(i => (root + i) % 12));
  if (bass && pc(bass) >= 0) set.add(pc(bass));
  return [...set];
}

/** Compact chord name: E, F#m, A7, C/G. */
export function chordLabel(chord: ChordDefinition): string {
  const { quality, bass } = splitSuffix(chord.type);
  return `${chord.note}${quality === 'major' ? '' : quality}${bass ? `/${bass}` : ''}`;
}

const ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];

/** Roman numeral of a chord relative to the tonic (lower case for minor, ° for diminished). */
export function romanNumeral(chord: ChordDefinition, tonic: string): string {
  const root = pc(chord.note);
  const t = pc(tonic);
  if (root < 0 || t < 0) return '';
  const base = ROMAN[(root - t + 12) % 12];
  const { quality } = splitSuffix(chord.type);
  if (quality.startsWith('dim') || quality === 'm7b5') return `${base.toLowerCase()}°`;
  return isMinorQuality(quality) ? base.toLowerCase() : base;
}

export function scaleNoteNames(root: string, scaleName: string): string[] {
  const r = pc(root);
  const intervals: number[] = SCALES[scaleName]?.intervals ?? [];
  return r < 0 ? [] : intervals.map(i => CHROMATIC_NOTES[(r + i) % 12]);
}

const scalePcs = (root: number, scaleName: string): Set<number> =>
  new Set((SCALES[scaleName]?.intervals ?? []).map((i: number) => (root + i) % 12));

const isSubset = (a: Iterable<number>, b: Set<number>) => [...a].every(x => b.has(x));

export type SuggestionFit = 'exact' | 'blues' | 'approx' | 'key';
export interface ScaleSuggestion { root: string; name: string }
export interface ProgressionAnalysis {
  /** Root the suggestions are built on. */
  tonic: string;
  /** Major/minor feel of the tonic, used to prefill an empty key. */
  tonality: 'major' | 'minor';
  fit: SuggestionFit;
  scales: ScaleSuggestion[];
  /** The key the user picked does not fit the chords (suggestions use the detected tonic instead). */
  keyMismatch: boolean;
}

/** Diatonic (major-scale) note sets that contain every chord tone. */
const parentScales = (tones: number[]) =>
  CHROMATIC_NOTES.map((_, r) => scalePcs(r, 'ionian')).filter(set => isSubset(tones, set));

/** Scales on `root` that cover the progression: 7-note scales must hold every chord tone,
 *  smaller ones (pentatonics) must sit inside a major-scale set that does. */
function fittingScalesAt(root: number, tones: number[], parents: Set<number>[]): string[] {
  const fits = IMPROV_SCALES.filter(name => {
    if (name === 'blues') return false;
    const notes = scalePcs(root, name);
    if (notes.size >= 7) return isSubset(tones, notes);
    return parents.some(p => isSubset(notes, p));
  });
  if (fits.includes('pentatonic-minor')) fits.splice(fits.indexOf('pentatonic-minor') + 1, 0, 'blues');
  const common = fits.filter(s => !EXOTIC_SCALES.has(s));
  return common.some(s => scalePcs(root, s).size >= 7) ? common : fits;
}

const tonalityOf = (scales: string[]): 'major' | 'minor' => {
  const majorIdx = scales.findIndex(s => ['ionian', 'mixolydian', 'lydian', 'pentatonic-major'].includes(s));
  const minorIdx = scales.findIndex(s => ['aeolian', 'dorian', 'phrygian', 'pentatonic-minor', 'harmonic-minor'].includes(s));
  if (minorIdx === -1) return 'major';
  if (majorIdx === -1) return 'minor';
  return minorIdx < majorIdx ? 'minor' : 'major';
};

/** Order fitting scales so the one matching the chord on the tonic comes first. */
function orderForTonic(scales: string[], tonicChordMinor: boolean | null): string[] {
  if (tonicChordMinor === null) return scales;
  const majorFirst = ['pentatonic-major', 'ionian', 'mixolydian', 'lydian'];
  if (tonicChordMinor) return scales.filter(s => !majorFirst.includes(s)).concat(scales.filter(s => majorFirst.includes(s)));
  return scales.filter(s => majorFirst.includes(s)).concat(scales.filter(s => !majorFirst.includes(s)));
}

/** Suggestions from a progression. `preferredRoot` (the saved key) wins when the chords allow it. */
export function analyzeProgression(chords: ChordDefinition[], preferredRoot?: string | null): ProgressionAnalysis | null {
  const valid = chords.filter(c => c.note && c.type && pc(c.note) >= 0);
  if (valid.length === 0) return null;

  const tones = [...new Set(valid.flatMap(chordPitchClasses))];
  const parents = parentScales(tones);
  const chordRoots = [...new Set(valid.map(c => pc(c.note)))];
  const preferred = preferredRoot ? pc(preferredRoot) : -1;

  /** Whether the chord on `root` is minor; null when there is none or it has no third (E5, Asus4). */
  const minorOnRoot = (root: number) => {
    const chord = valid.find(c => pc(c.note) === root);
    if (!chord) return null;
    const { quality } = splitSuffix(chord.type);
    const intervals = SUFFIX_INTERVALS[quality];
    if (!intervals) return isMinorQuality(quality);
    return intervals.includes(3) ? true : intervals.includes(4) ? false : null;
  };
  const build = (root: number, scales: string[], fit: SuggestionFit, keyMismatch = false): ProgressionAnalysis => {
    const sorted = fit === 'exact' ? orderForTonic(scales, minorOnRoot(root)) : scales;
    // The tonic's pentatonic always comes first, even when it doesn't hold every chord tone (Am–E7,
    // Cm–Fm–Gm–G7): it is the scale everyone knows and it works over the whole progression. Minor
    // (and blues) on a minor tonic chord, major on a major one.
    const minorTonic = minorOnRoot(root) ?? tonalityOf(sorted) === 'minor';
    const pentatonics = minorTonic ? ['pentatonic-minor', 'blues'] : ['pentatonic-major'];
    const ordered = fit === 'blues' ? sorted : [...pentatonics, ...sorted.filter(s => !pentatonics.includes(s))];
    return {
      tonic: CHROMATIC_NOTES[root],
      tonality: fit === 'blues' ? 'major' : tonalityOf(ordered),
      fit,
      scales: ordered.slice(0, MAX_SUGGESTIONS).map(name => ({ root: CHROMATIC_NOTES[root], name })),
      keyMismatch,
    };
  };

  // 1. The saved key, if the chords fit it.
  if (preferred >= 0) {
    const fits = fittingScalesAt(preferred, tones, parents);
    if (fits.some(s => scalePcs(preferred, s).size >= 7)) return build(preferred, fits, 'exact');
  }

  // 2. Detected tonic: the first chord root (then the others) that a 7-note scale fits.
  const candidates = [...chordRoots, ...CHROMATIC_NOTES.map((_, i) => i).filter(i => !chordRoots.includes(i))];
  for (const root of candidates) {
    const fits = fittingScalesAt(root, tones, parents);
    if (fits.some(s => scalePcs(root, s).size >= 7)) return build(root, fits, 'exact', preferred >= 0 && preferred !== root);
  }

  const tonic = preferred >= 0 ? preferred : chordRoots[0];

  // 3. Blues: several dominant chords never fit one scale, but the blues vocabulary covers them.
  const dominants = valid.filter(c => isDominant(splitSuffix(c.type).quality)).length;
  if (dominants >= 2) return build(tonic, ['pentatonic-minor', 'blues', 'pentatonic-major', 'mixolydian', 'dorian'], 'blues');

  // 4. Otherwise the scales on the tonic that leave the fewest chord tones out.
  const ranked = IMPROV_SCALES
    .map(name => ({ name, misses: tones.filter(t => !scalePcs(tonic, name).has(t)).length }))
    .filter(s => scalePcs(tonic, s.name).size >= 7)
    .sort((a, b) => a.misses - b.misses);
  return build(tonic, ranked.map(s => s.name), 'approx');
}

/** Suggestions when only the key is known. */
export function scalesForKey(root: string, type: string): ScaleSuggestion[] {
  const names = BASIC_SCALE_SUGGESTIONS[type as keyof typeof BASIC_SCALE_SUGGESTIONS] ?? [];
  const list: string[] = [...names];
  if (type === 'minor' && !list.includes('blues')) list.splice(1, 0, 'blues');
  return list.map(name => ({ root, name }));
}

/** Seven-note scales a chord can take when the scale follows the chords, most common first. */
const CHORD_SCALES = [
  'ionian', 'aeolian', 'dorian', 'mixolydian', 'lydian', 'phrygian', 'locrian',
  'phrygian-dominant', 'melodic-minor', 'lydian-dominant', 'harmonic-minor', 'mixolydian-b6', 'altered', 'harmonic-major',
];

/** The seven-note scale of the track's key, the reference the chord scales change as little as
 *  possible: the first seven-note suggestion, or the natural major/minor of the tonic. */
export function keyScaleFor(suggestions: ScaleSuggestion[], tonic: string, tonality: 'major' | 'minor' | ''): ScaleSuggestion | null {
  const full = suggestions.find(s => (SCALES[s.name]?.intervals.length ?? 0) >= 7);
  if (full) return full;
  if (pc(tonic) < 0) return null;
  const minor = tonality === 'minor' || suggestions[0]?.name === 'pentatonic-minor' || suggestions[0]?.name === 'blues';
  return { root: CHROMATIC_NOTES[pc(tonic)], name: minor ? 'aeolian' : 'ionian' };
}

/** Scales for a chord inside the key, best first: on the chord's root, holding its tones and changing
 *  the fewest notes of the key's scale. A in E major gives A lydian (no change), G7 in C minor gives
 *  G phrygian dominant (only B♭ → B). The chord's pentatonic is always among them (see
 *  chordPentatonic). Without a key, the chord's own scales. */
export function chordScalesInKey(chord: ChordDefinition, key: ScaleSuggestion | null): ScaleSuggestion[] {
  const root = pc(chord.note);
  if (root < 0) return [];
  if (!key) return scalesForChord(chord);
  const tones = chordPitchClasses(chord);
  const keySet = scalePcs(pc(key.root), key.name);
  const changesOf = (notes: Set<number>) => [...notes].filter(n => !keySet.has(n)).length;
  const full = CHORD_SCALES
    .map((name, order) => {
      const notes = scalePcs(root, name);
      return { name, order, notes, changes: changesOf(notes) };
    })
    .filter(s => isSubset(tones, s.notes))
    .sort((a, b) => a.changes - b.changes || a.order - b.order)
    .slice(0, 4)
    .map(s => ({ name: s.name, changes: s.changes }));
  const pent = chordPentatonic(chord, changesOf);
  // First unless it brings in more notes from outside the key than the best seven-note scale.
  const ranked = pent ? [...full.filter(s => s.changes < pent.changes), pent, ...full.filter(s => s.changes >= pent.changes)] : full;
  return ranked.map(s => ({ root: CHROMATIC_NOTES[root], name: s.name }));
}

/** The pentatonic on a chord's root that holds its triad: minor on a minor chord, major on a major or
 *  dominant one; on a chord without a third (E5, Asus4) the one closer to the key. None for
 *  diminished or augmented chords, whose fifth no pentatonic has. */
function chordPentatonic(chord: ChordDefinition, changesOf: (notes: Set<number>) => number) {
  const root = pc(chord.note);
  const { quality } = splitSuffix(chord.type);
  const intervals = SUFFIX_INTERVALS[quality] ?? (isMinorQuality(quality) ? SUFFIX_INTERVALS.m : SUFFIX_INTERVALS.major);
  const triad = new Set(intervals.filter(i => [0, 3, 4, 6, 7, 8].includes(i)).map(i => (root + i) % 12));
  const names = intervals.includes(3) ? ['pentatonic-minor'] : intervals.includes(4) ? ['pentatonic-major'] : ['pentatonic-minor', 'pentatonic-major'];
  return names
    .map(name => ({ name, notes: scalePcs(root, name) }))
    .filter(p => isSubset(triad, p.notes))
    .map(p => ({ name: p.name, changes: changesOf(p.notes) }))
    .sort((a, b) => a.changes - b.changes)[0] ?? null;
}

/** Scales that fit a single chord, on its own root (for the per-chord view). */
export function scalesForChord(chord: ChordDefinition): ScaleSuggestion[] {
  const root = pc(chord.note);
  if (root < 0) return [];
  const tones = chordPitchClasses(chord);
  const names = IMPROV_SCALES.filter(name => name !== 'blues' && isSubset(tones, scalePcs(root, name)));
  return orderForTonic(names, isMinorQuality(splitSuffix(chord.type).quality))
    .slice(0, 5)
    .map(name => ({ root: CHROMATIC_NOTES[root], name }));
}

// ── Typed progressions ───────────────────────────────────────────────

/** The table's suffix with exactly these notes above the root, if any ("-7" → "m7", "7#5" → "aug7"). */
function tableSuffix(intervals: number[]): string | null {
  const key = [...new Set(intervals)].sort((a, b) => a - b).join(',');
  const same = (list: number[]) => [...new Set(list)].sort((a, b) => a - b).join(',') === key;
  return Object.keys(SUFFIX_INTERVALS).find(s => same(SUFFIX_INTERVALS[s])) ?? null;
}

/** A note as the chord database spells it: flats stay flats, oddities (Cb, E#) take the plain name. */
const dbNote = (written: string, pitchClass: number) => {
  const names = written.includes('b') ? FLAT_NOTES : SHARP_NOTES;
  return names.includes(written) ? written : names[pitchClass];
};

/** Separators between the chords of a written progression: spaces, commas, bars. */
const SEPARATORS = /[\s,|]+/;
/** Tokens that only mark the flow ("-", "→") and are skipped. */
const FILLER = /^[-–—→>·]+$/;

/**
 * Reads a progression typed as text ("Am F C G", "Dm7 | G7 | Cmaj7", "C/E F6/9") into chords
 * named like the chord dictionary (root + suffix, a slash bass as "suffix/bass"), and the words
 * it could not read. A chord the dictionary names otherwise keeps its notes under the
 * dictionary's name ("C-7" → Cm7); one it lacks keeps the suffix as written ("Bb7#11").
 */
export function parseProgression(text: string): { chords: ChordDefinition[]; unknown: string[] } {
  const chords: ChordDefinition[] = [];
  const unknown: string[] = [];
  for (const token of text.split(SEPARATORS)) {
    if (!token || FILLER.test(token)) continue;
    const parsed = parseChord(token);
    if (!parsed) { unknown.push(token); continue; }
    const written = parsed.suffix === '' ? 'major' : parsed.suffix;
    const quality = written in SUFFIX_INTERVALS ? written : tableSuffix(parsed.tones.map(t => t.pc)) ?? written;
    const bass = parsed.bass && parsed.bassPc !== parsed.rootPc ? dbNote(parsed.bass, parsed.bassPc) : null;
    chords.push({
      note: dbNote(parsed.root, parsed.rootPc),
      type: bass ? `${quality === 'major' ? '' : quality}/${bass}` : quality,
    });
  }
  return { chords, unknown };
}

/** A progression written back as text, the way parseProgression reads it. */
export const progressionText = (chords: ChordDefinition[]) =>
  chords.filter(c => c.note && c.type).map(chordLabel).join(' ');

/**
 * MIDI notes to strum a chord when no fretboard shape is loaded yet: the bass (or the root) low,
 * the chord tones stacked above it from E3.
 */
export function strumMidis(chord: ChordDefinition): number[] {
  const root = pc(chord.note);
  if (root < 0) return [];
  const { bass } = splitSuffix(chord.type);
  const low = bass && pc(bass) >= 0 ? pc(bass) : root;
  const notes = [40 + ((low - 4 + 12) % 12)]; // E2..D#3
  const upper = chordPitchClasses(chord).filter(p => p !== low && p !== root)
    .sort((a, b) => ((a - root + 12) % 12) - ((b - root + 12) % 12));
  let floor = 52; // E3
  for (const p of root === low ? upper : [root, ...upper]) {
    let midi = floor;
    while (midi % 12 !== p) midi++;
    notes.push(midi);
    floor = midi + 1;
  }
  return notes;
}
