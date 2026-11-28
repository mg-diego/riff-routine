"use client";

import { ACCIDENTAL_GLYPH, diatonicStep, parsePitch, type Pitch } from '@/lib/theory/notes';

interface StaffProps {
    clef?: 'treble' | 'bass';
    groups: { pitches: string[]; label?: string; bar?: boolean }[];
    /** Accessible description of what is drawn. */
    title?: string;
}

const S = 10; // gap between staff lines
const HALF = S / 2;
const CLEF_W = 38;
const GROUP_W = 46;
/** Diatonic step of the bottom and top lines (E4–F5 in treble, G2–A3 in bass). */
const LINES = { treble: { bottom: 30, top: 38 }, bass: { bottom: 18, top: 26 } } as const;

/** Notes on a five-line staff (whole notes; a group with several pitches is a chord). */
export function Staff({ clef = 'treble', groups, title }: StaffProps) {
    const { bottom, top } = LINES[clef];
    const parsed = groups.map(g => ({ ...g, notes: g.pitches.map(parsePitch).filter((p): p is Pitch => !!p) }));
    const steps = parsed.flatMap(g => g.notes.map(diatonicStep));
    const maxStep = Math.max(top, ...steps);
    const minStep = Math.min(bottom, ...steps);

    const padTop = (maxStep - top) * HALF + S * 2;
    const padBottom = (bottom - minStep) * HALF + S * 2;
    const hasLabels = parsed.some(g => g.label);
    const height = padTop + 4 * S + padBottom + (hasLabels ? 16 : 0);
    // Each group is as wide as its label needs (≈6px per character at 10.5px), never narrower than GROUP_W.
    const widths = parsed.map(g => Math.max(GROUP_W, (g.label?.length ?? 0) * 6 + 12));
    const lefts = widths.map((_, i) => CLEF_W + widths.slice(0, i).reduce((a, b) => a + b, 0));
    const width = CLEF_W + widths.reduce((a, b) => a + b, 0) + 10;
    const y = (step: number) => padTop + (top - step) * HALF;
    const lineYs = [0, 1, 2, 3, 4].map(i => y(bottom + i * 2));

    const drawn = parsed.map((g, gi) => {
        const cx = lefts[gi] + widths[gi] / 2;
        const sorted = [...g.notes].sort((a, b) => diatonicStep(a) - diatonicStep(b));
        // Seconds in a chord: shift the upper note to the right so the heads don't overlap.
        const offsets = sorted.map((n, i) => (i > 0 && diatonicStep(n) - diatonicStep(sorted[i - 1]) === 1 ? 11 : 0));
        return (
            <g key={gi}>
                {g.bar && gi > 0 && <line x1={lefts[gi]} x2={lefts[gi]} y1={lineYs[4]} y2={lineYs[0]} stroke="currentColor" strokeWidth={1} opacity={0.6} />}
                {sorted.map((n, i) => {
                    const step = diatonicStep(n);
                    const nx = cx + offsets[i] - (offsets.some(o => o) ? 5 : 0);
                    const ny = y(step);
                    const ledgers: number[] = [];
                    for (let s = bottom - 2; s >= step; s -= 2) ledgers.push(s);
                    for (let s = top + 2; s <= step; s += 2) ledgers.push(s);
                    return (
                        <g key={i}>
                            {ledgers.map(s => <line key={s} x1={nx - 9} x2={nx + 9} y1={y(s)} y2={y(s)} stroke="currentColor" strokeWidth={1} />)}
                            {n.accidental !== 0 && (
                                <text x={nx - 11} y={ny} fontSize={13} textAnchor="end" dominantBaseline="central" fill="currentColor">
                                    {ACCIDENTAL_GLYPH[n.accidental]}
                                </text>
                            )}
                            <ellipse cx={nx} cy={ny} rx={6} ry={4.2} transform={`rotate(-20 ${nx} ${ny})`} fill="none" stroke="currentColor" strokeWidth={1.8} />
                        </g>
                    );
                })}
                {g.label && (
                    <text x={cx} y={height - 3} fontSize={10.5} textAnchor="middle" fill="var(--muted)">{g.label}</text>
                )}
            </g>
        );
    });

    // Clef glyphs (Unicode, non-SMuFL fonts): the G clef spans ~1.5 spaces above the
    // staff to ~1 below, so it is anchored a bit above the middle line; the F clef sits
    // on the 4th line (F3). Tuned for Segoe UI Symbol / Noto Music.
    const clefY = clef === 'treble' ? y(34) - S * 0.95 : y(24) + S * 0.4;

    return (
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={title} style={{ maxWidth: '100%', color: 'var(--text)' }}>
            {lineYs.map((ly, i) => <line key={i} x1={0} x2={width - 4} y1={ly} y2={ly} stroke="var(--line-strong)" strokeWidth={1} />)}
            <line x1={width - 4} x2={width - 4} y1={lineYs[4]} y2={lineYs[0]} stroke="var(--line-strong)" strokeWidth={1} />
            <text
                x={3}
                y={clefY}
                fontSize={clef === 'treble' ? S * 6.4 : S * 3.4}
                dominantBaseline="central"
                fill="currentColor"
                style={{ fontFamily: "'Noto Music', 'Segoe UI Symbol', 'Apple Symbols', 'Bravura Text', serif" }}
            >
                {clef === 'treble' ? '𝄞' : '𝄢'}
            </text>
            {drawn}
        </svg>
    );
}
