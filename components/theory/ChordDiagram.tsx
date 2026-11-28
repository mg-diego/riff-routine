"use client";

import { chordToneFor, fretSemitones, parseNote, type ChordType } from '@/lib/theory/notes';

interface ChordDiagramProps {
    name: string;
    root: string;
    chord: ChordType;
    /** 6th string (low E) → 1st string; null = muted, 0 = open. */
    frets: (number | null)[];
}

/** How each chord tone is written on the dots. */
const TONE_TEXT: Record<string, string> = {
    T: 'T', '3': '3', '3m': '3m', '5': '5', '5dism': 'b5', '5aum': '#5', '7': '7', '7m': '7m', '7dism': '°7',
};

const STRING_GAP = 18;
const FRET_GAP = 22;
const FRETS_SHOWN = 4;
const LEFT = 34; // room for the "8fr" label left of the 6th string
const TOP = 34;

/** Classic vertical chord box: strings as columns (low E on the left), dots labelled by chord tone. */
export function ChordDiagram({ name, root, chord, frets }: ChordDiagramProps) {
    const rootNote = parseNote(root);
    const fretted = frets.filter((f): f is number => f !== null && f > 0);
    const minFret = fretted.length ? Math.min(...fretted) : 1;
    const startFret = minFret <= 2 ? 1 : minFret;
    const width = LEFT + STRING_GAP * 5 + 16;
    const height = TOP + FRET_GAP * FRETS_SHOWN + 12;
    const sx = (s: number) => LEFT + s * STRING_GAP;
    const fy = (f: number) => TOP + (f - startFret + 0.5) * FRET_GAP;

    return (
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={name} style={{ color: 'var(--text)' }}>
            <text x={LEFT + STRING_GAP * 2.5} y={12} textAnchor="middle" fontSize={12} fontWeight={700} fill="currentColor">{name}</text>

            {/* nut or starting fret number */}
            {startFret === 1
                ? <line x1={sx(0)} x2={sx(5)} y1={TOP} y2={TOP} stroke="currentColor" strokeWidth={3} />
                : <text x={LEFT - 11} y={TOP + FRET_GAP * 0.5} textAnchor="end" dominantBaseline="central" fontSize={10} fill="var(--muted)">{startFret}fr</text>}

            {Array.from({ length: FRETS_SHOWN + 1 }).map((_, i) => (
                <line key={`f${i}`} x1={sx(0)} x2={sx(5)} y1={TOP + i * FRET_GAP} y2={TOP + i * FRET_GAP} stroke="var(--line-strong)" strokeWidth={1} />
            ))}
            {Array.from({ length: 6 }).map((_, s) => (
                <line key={`s${s}`} x1={sx(s)} x2={sx(s)} y1={TOP} y2={TOP + FRETS_SHOWN * FRET_GAP} stroke="var(--line-strong)" strokeWidth={1} />
            ))}

            {frets.map((f, s) => {
                if (f === null) return <text key={s} x={sx(s)} y={TOP - 9} textAnchor="middle" fontSize={10} fill="var(--muted)">×</text>;
                const tone = rootNote ? chordToneFor(chord, fretSemitones(rootNote, s, f)) : null;
                const label = tone ? TONE_TEXT[tone] ?? tone : '?';
                const isRoot = tone === 'T';
                if (f === 0) return <circle key={s} cx={sx(s)} cy={TOP - 10} r={4} fill="none" stroke="currentColor" strokeWidth={1.2} />;
                return (
                    <g key={s}>
                        <circle cx={sx(s)} cy={fy(f)} r={8} fill={isRoot ? 'var(--gold)' : 'var(--text)'} />
                        <text x={sx(s)} y={fy(f)} textAnchor="middle" dominantBaseline="central" fontSize={label.length > 1 ? 7.5 : 9} fontWeight={700} fill="var(--bg)">{label}</text>
                    </g>
                );
            })}
        </svg>
    );
}
