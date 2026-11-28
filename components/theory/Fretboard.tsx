"use client";

import { CHROMATIC_NOTES, SCALES as PANEL_SCALES } from '@/lib/constants';
import { computeScalePositions, type ScalePosition } from '@/lib/scalePositions';
import {
    CHORD_FORMULAS, fretSemitones, INTERVAL_INFO, midiOf, parseNote, SCALES,
    type ChordType, type IntervalCode, type ScaleName,
} from '@/lib/theory/notes';
import { toRoman } from '@/lib/theory/roman';

interface FretboardProps {
    root: string;
    /** Scale or arpeggio (chord) whose notes are marked. */
    scale?: ScaleName;
    chord?: ChordType;
    /** Where the position starts: the one whose first note on the 6th string is closest to this fret is shown. */
    from: number;
    /** Kept for old content; the window now fits the position. */
    span?: number;
    title?: string;
}

/** How each interval is written on the dots: degrees relative to the root. */
const DEGREE: Record<IntervalCode, string> = {
    '2m': 'b2', '2': '2', '2aum': '#2', '3m': 'b3', '3': '3', '4dism': 'b4', '4': '4', '4aum': '#4', '5dism': 'b5', '5': '5', '5aum': '#5',
    '6m': 'b6', '6': '6', '7dism': 'bb7', '7m': 'b7', '7': '7', '8': 'T',
};

/** Same scale in the scales panel (lib/constants), to reuse its hand-made fingerings. */
const PANEL_SCALE: Partial<Record<ScaleName, string>> = {
    major: 'ionian', naturalMinor: 'aeolian', aeolian: 'aeolian', dorian: 'dorian', phrygian: 'phrygian', lydian: 'lydian',
    mixolydian: 'mixolydian', locrian: 'locrian', harmonicMinor: 'harmonic-minor', melodicMinor: 'melodic-minor',
    pentatonicMinor: 'pentatonic-minor', pentatonicMajor: 'pentatonic-major', blues: 'blues', hirajoshi: 'hirajoshi', iwato: 'iwato',
};
const PANEL_ARPEGGIO: Partial<Record<ChordType, string>> = {
    maj: 'major-triad', m: 'minor-triad', maj7: 'm7-arpeggio', m7: 'min7-arpeggio', '7': 'dom7-arpeggio', dim7: 'arpeggio-diminished',
};

const intervalsOf = (scale?: ScaleName, chord?: ChordType): IntervalCode[] =>
    scale ? [...SCALES[scale]] : chord ? [...CHORD_FORMULAS[chord]] : [];

/** Every position of the scale/arpeggio over the neck, from the scales panel algorithm. */
function positionsFor({ root, scale, chord }: Pick<FretboardProps, 'root' | 'scale' | 'chord'>): ScalePosition[] {
    const rootNote = parseNote(root);
    if (!rootNote) return [];
    const panelKey = scale ? PANEL_SCALE[scale] : chord ? PANEL_ARPEGGIO[chord] : undefined;
    return computeScalePositions(CHROMATIC_NOTES[midiOf({ ...rootNote, octave: 4 }) % 12], {
        intervals: [0, ...intervalsOf(scale, chord).map(i => INTERVAL_INFO[i].semitones % 12)],
        customPositions: panelKey ? PANEL_SCALES[panelKey]?.customPositions : undefined,
    });
}

/** Same dots = same position, whatever its id or octave label. */
const signature = (p: ScalePosition) => p.activeNotes.map(n => `${n.string}:${n.fret}`).sort().join(',');

/** The position starting closest to `from` (6th-string fret) that isn't already shown. */
function choosePosition(positions: ScalePosition[], from: number, used: Set<string>): ScalePosition | null {
    const free = positions.filter(p => !used.has(signature(p)));
    return (free.length ? free : positions).reduce<ScalePosition | null>(
        (best, p) => (!best || Math.abs(p.startFret - from) < Math.abs(best.startFret - from) ? p : best), null);
}

/** Positions for a row of diagrams: each item gets the closest one not already used by a previous item. */
export function pickPositions(items: FretboardProps[]): (ScalePosition | null)[] {
    const used = new Set<string>();
    return items.map(item => {
        const p = choosePosition(positionsFor(item), item.from, used);
        if (p) used.add(signature(p));
        return p;
    });
}

const FRET_W = 34;
const STRING_GAP = 16;
const LEFT = 14;
const MIN_SPAN = 4;

/**
 * A window of the neck (strings horizontal, 1st string on top, like the course
 * diagrams) showing one playable position of the scale or arpeggio, marked by
 * degree. Positions come from the same algorithm as the scales panel
 * (lib/scalePositions): hand-made fingerings when they exist, otherwise 3
 * notes per string (2 for pentatonics), so the scale climbs across the
 * strings without repeating notes.
 */
export function Fretboard({ root, scale, chord, from, title, position: given }: FretboardProps & { position?: ScalePosition | null }) {
    const rootNote = parseNote(root);
    const intervals = intervalsOf(scale, chord);
    const bySemitone = new Map<number, string>([[0, 'T'], ...intervals.map(i => [INTERVAL_INFO[i].semitones % 12, DEGREE[i]] as [number, string])]);
    const position = given !== undefined ? given : choosePosition(positionsFor({ root, scale, chord }), from, new Set());

    // Panel strings: 0 = high E … 5 = low E. Here: 0 = low E (drawn at the bottom).
    const dots = (position?.activeNotes ?? []).map(n => {
        const s = 5 - n.string;
        return { s, f: n.fret, label: rootNote ? bySemitone.get(fretSemitones(rootNote, s, n.fret)) ?? '?' : '?' };
    });
    const minFret = dots.length ? Math.min(...dots.map(d => d.f)) : from;
    const maxFret = dots.length ? Math.max(...dots.map(d => d.f)) : from + MIN_SPAN - 1;
    const first = minFret;
    const span = Math.max(MIN_SPAN, maxFret - minFret + 1);

    const width = LEFT + span * FRET_W + 8;
    const top = title ? 30 : 14; // leave room for the title above the 1st string
    const height = top + STRING_GAP * 5 + 26;
    const sy = (s: number) => top + (5 - s) * STRING_GAP;
    const fx = (f: number) => LEFT + (f - first + 0.5) * FRET_W;

    return (
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={title} style={{ color: 'var(--text)', maxWidth: '100%' }}>
            {[0, 1, 2, 3, 4, 5].map(s => (
                <line key={`s${s}`} x1={LEFT} x2={LEFT + span * FRET_W} y1={sy(s)} y2={sy(s)} stroke="var(--line-strong)" strokeWidth={s < 3 ? 1.4 : 1} />
            ))}
            {Array.from({ length: span + 1 }).map((_, i) => (
                <line key={`f${i}`} x1={LEFT + i * FRET_W} x2={LEFT + i * FRET_W} y1={sy(5)} y2={sy(0)}
                    stroke="var(--line-strong)" strokeWidth={i === 0 && first <= 1 ? 3 : 1} />
            ))}
            {dots.map(({ s, f, label }) => {
                const isRoot = label === 'T';
                return (
                    <g key={`${s}-${f}`}>
                        <circle cx={fx(f)} cy={sy(s)} r={7.5} fill={isRoot ? 'var(--gold)' : 'var(--text)'} />
                        <text x={fx(f)} y={sy(s)} textAnchor="middle" dominantBaseline="central" fontSize={label.length > 1 ? 7 : 8.5} fontWeight={700} fill="var(--bg)">{label}</text>
                    </g>
                );
            })}
            <text x={fx(first)} y={height - 6} textAnchor="middle" fontSize={10} fill="var(--muted)">{first === 0 ? '0' : toRoman(first)}</text>
            {title && <text x={LEFT + (span * FRET_W) / 2} y={11} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="var(--muted)">{title}</text>}
        </svg>
    );
}
