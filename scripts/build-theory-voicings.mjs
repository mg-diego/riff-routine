// Builds lib/theory/voicings.json: a small subset of data/chords.json (the
// chord panel's database, ~70 MB) with the chord types the theory course uses,
// so lesson diagrams can show the same fingerings as the chords panel without
// loading the whole database in the browser.
//
//   node --max-old-space-size=4096 scripts/build-theory-voicings.mjs
//
// Kept per chord: root-position voicings (lowest sounding note = root), in the
// database's order, up to MAX_PER_CHORD. Roots are stored with sharps only.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SUFFIXES = ['', 'm', 'aug', 'dim', 'maj7', 'm7', '7', 'm7b5', 'dim7', 'mmaj7', 'augmaj7', '6', 'm6', 'sus4', '7sus4'];
const MAX_PER_CHORD = 40;
const OPEN_MIDI = [40, 45, 50, 55, 59, 64]; // 6th → 1st string

const db = JSON.parse(readFileSync(path.join(ROOT_DIR, 'data', 'chords.json'), 'utf8'));
const toFret = f => (String(f).toLowerCase() === 'x' ? null : parseInt(String(f), 10));

const out = {};
for (const [r, root] of ROOTS.entries()) {
    for (const suffix of SUFFIXES) {
        const key = root + suffix;
        const list = db[key];
        if (!list) continue;
        const voicings = list
            .map(v => v.positions.map(toFret))
            .filter(frets => {
                const sounding = frets.map((f, s) => (f === null ? null : OPEN_MIDI[s] + f)).filter(m => m !== null);
                return sounding.length >= 3 && Math.min(...sounding) % 12 === r;
            })
            .slice(0, MAX_PER_CHORD);
        if (voicings.length) out[key] = voicings;
    }
}

const file = path.join(ROOT_DIR, 'lib', 'theory', 'voicings.json');
writeFileSync(file, JSON.stringify(out));
console.log(`${Object.keys(out).length} chords → ${file} (${(JSON.stringify(out).length / 1024).toFixed(1)} KB)`);
