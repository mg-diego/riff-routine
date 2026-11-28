"use client";

import {
    CHORD_FORMULAS, fretSemitones, INTERVAL_INFO, parseNote, SCALES,
    type ChordType, type IntervalCode, type ScaleName,
} from '@/lib/theory/notes';
import { toRoman } from '@/lib/theory/roman';

interface FretboardProps {
    root: string;
    /** Scale or arpeggio (chord) whose notes are marked. */
    scale?: ScaleName;
    chord?: ChordType;
    /** First fret of the window (0 shows open strings). */
    from: number;
    span?: number;
    title?: string;
}

/** How each interval is written on the dots: degrees relative to the root. */
const DEGREE: Record<IntervalCode, string> = {
    '2m': 'b2', '2': '2', '3m': 'b3', '3': '3', '4': '4', '4aum': '#4', '5dism': 'b5', '5': '5', '5aum': '#5',
    '6m': 'b6', '6': '6', '7dism': 'bb7', '7m': 'b7', '7': '7', '8': 'T',
};

const FRET_W = 34;
const STRING_GAP = 16;
const LEFT = 14;

/**
 * A window of the neck (strings horizontal, 1st string on top, like the course
 * diagrams) with every note of the scale or arpeggio marked by its degree.
 */
export function Fretboard({ root, scale, chord, from, span = 5, title }: FretboardProps) {
    const rootNote = parseNote(root);
    const intervals: IntervalCode[] = scale ? [...SCALES[scale]] : chord ? [...CHORD_FORMULAS[chord]] : [];
    const bySemitone = new Map<number, string>([[0, 'T'], ...intervals.map(i => [INTERVAL_INFO[i].semitones % 12, DEGREE[i]] as [number, string])]);
    const frets = Array.from({ length: span }, (_, i) => from + i);
    const width = LEFT + span * FRET_W + 8;
    const top = title ? 30 : 14; // leave room for the title above the 1st string
    const height = top + STRING_GAP * 5 + 26;
    // string index 0 = 6th (low E) drawn at the bottom
    const sy = (s: number) => top + (5 - s) * STRING_GAP;
    const fx = (f: number) => LEFT + (f - from + 0.5) * FRET_W;

    return (
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={title} style={{ color: 'var(--text)', maxWidth: '100%' }}>
            {[0, 1, 2, 3, 4, 5].map(s => (
                <line key={`s${s}`} x1={LEFT} x2={LEFT + span * FRET_W} y1={sy(s)} y2={sy(s)} stroke="var(--line-strong)" strokeWidth={s < 3 ? 1.4 : 1} />
            ))}
            {Array.from({ length: span + 1 }).map((_, i) => (
                <line key={`f${i}`} x1={LEFT + i * FRET_W} x2={LEFT + i * FRET_W} y1={sy(5)} y2={sy(0)}
                    stroke="var(--line-strong)" strokeWidth={i === 0 && from <= 1 ? 3 : 1} />
            ))}
            {rootNote && [0, 1, 2, 3, 4, 5].flatMap(s => frets.map(f => {
                const label = bySemitone.get(fretSemitones(rootNote, s, f));
                if (!label) return null;
                const isRoot = label === 'T';
                return (
                    <g key={`${s}-${f}`}>
                        <circle cx={fx(f)} cy={sy(s)} r={7.5} fill={isRoot ? 'var(--gold)' : 'var(--text)'} />
                        <text x={fx(f)} y={sy(s)} textAnchor="middle" dominantBaseline="central" fontSize={label.length > 1 ? 7 : 8.5} fontWeight={700} fill="var(--bg)">{label}</text>
                    </g>
                );
            }))}
            <text x={fx(from)} y={height - 6} textAnchor="middle" fontSize={10} fill="var(--muted)">{from === 0 ? '0' : toRoman(from)}</text>
            {title && <text x={LEFT + (span * FRET_W) / 2} y={11} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="var(--muted)">{title}</text>}
        </svg>
    );
}
