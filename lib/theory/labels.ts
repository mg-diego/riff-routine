import { ACCIDENTAL_GLYPH, CHORD_SUFFIX, type ChordType, type IntervalCode, type Note, type ScaleName } from './notes';

/** Course content is Spanish for now; these labels follow it. */
export const INTERVAL_LABELS: Record<IntervalCode, string> = {
    '2m': '2ª menor', '2': '2ª mayor', '2aum': '2ª aumentada', '3m': '3ª menor', '3': '3ª mayor',
    '4dism': '4ª disminuida', '4': '4ª justa', '4aum': '4ª aumentada', '5dism': '5ª disminuida', '5': '5ª justa', '5aum': '5ª aumentada',
    '6m': '6ª menor', '6': '6ª mayor', '7dism': '7ª disminuida', '7m': '7ª menor', '7': '7ª mayor', '8': '8ª justa',
};

const SOLFEGE: Record<string, string> = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

/** "G♭" */
export const noteGlyph = (n: Note) => `${n.letter}${ACCIDENTAL_GLYPH[n.accidental] ?? ''}`;
/** "Sol♭" */
export const noteSolfege = (n: Note) => `${SOLFEGE[n.letter]}${ACCIDENTAL_GLYPH[n.accidental] ?? ''}`;

export const CHORD_NAMES: Record<ChordType, string> = {
    maj: 'tríada mayor', m: 'tríada menor', aug: 'tríada aumentada', dim: 'tríada disminuida',
    maj7: 'mayor séptima', m7: 'menor séptima', '7': 'dominante', m7b5: 'semidisminuido', dim7: 'disminuido séptima',
    mMaj7: 'menor con séptima mayor', 'maj7#5': 'mayor séptima con quinta aumentada',
    '6': 'mayor con sexta', m6: 'menor con sexta', sus4: 'cuarta suspendida', '7sus4': 'dominante con cuarta suspendida',
};

/** "CMaj7", "A°", "D#m7(b5)" */
export const chordSymbol = (root: Note, type: ChordType) => `${noteGlyph(root)}${CHORD_SUFFIX[type]}`;

export const SCALE_NAMES: Record<ScaleName, string> = {
    major: 'mayor', naturalMinor: 'menor natural', harmonicMinor: 'menor armónica', melodicMinor: 'menor melódica',
    dorian: 'dórica', phrygian: 'frigia', lydian: 'lidia', mixolydian: 'mixolidia', aeolian: 'eólica', locrian: 'locria',
    pentatonicMinor: 'pentatónica menor', pentatonicMajor: 'pentatónica mayor', hirajoshi: 'Hirajoshi', blues: 'de blues', majorBlues: 'de blues mayor',
    locrianNat6: 'locria ♮6', ionianAug: 'jónica #5', dorianSharp4: 'dórica #4', phrygianDominant: 'frigia dominante',
    lydianSharp2: 'lidia #2', superlocrianBb7: 'superlocria bb7',
    dorianB2: 'dórica b2', lydianAug: 'lidia aumentada', lydianDominant: 'lidia dominante', mixolydianB6: 'mixolidia b6',
    locrianNat2: 'locria ♮2', altered: 'alterada',
    iwato: 'Iwato', hirajoshi3: 'Hirajoshi (3er modo)', inScale: 'In', hirajoshi5: 'Hirajoshi (5º modo)',
};
