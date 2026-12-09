"use client";

import { memo, type CSSProperties } from 'react';
import { CHROMATIC_NOTES, STANDARD_BASES } from '@/lib/constants';
import { cx } from '@/lib/cx';
import styles from './Neck.module.css';

/**
 * The guitar neck every full-neck view draws with: the scales, improvisation and chords
 * panels (through Fretboard) and the score's live fretboard (ScoreFretboard). Purely visual:
 * callers decide which dots show and how they look.
 *
 * Rows: 0 is the highest string (the top line of a tab). Frets: 0 is the open string, drawn
 * in the column left of the nut.
 */

export type NeckDot = {
    row: number;
    fret: number;
    label: string;
    /** Score states (note sounding now, the one before it, the dimmed shape); following chords
     *  (a note of the chord sounding, its root, a scale note outside the chord, a note of the next
     *  chord). */
    variant?: 'live' | 'trail' | 'map' | 'chord' | 'chordRoot' | 'ghost' | 'next' | 'leaving' | 'incoming';
    /** Plain fill (interval colour, finger colour…); `background` wins (e.g. a gradient). */
    color?: string;
    background?: string;
    textColor?: string;
    opacity?: number;
    /** A gold ring around the dot: a finger that stays down from the previous chord. */
    ringed?: boolean;
};

export type NeckBarre = { fret: number; fromRow: number; toRow: number };
/** An arrow along one string, from one fret's dot to another's (a note that leaves → the one that comes in). */
export type NeckArrow = { row: number; from: number; to: number };

export interface NeckProps {
    /** Open-string pitches (MIDI), top row first. Standard tuning by default. */
    tuning?: number[];
    /** Frets drawn after the nut. */
    frets?: number;
    capo?: number;
    dots: NeckDot[];
    barres?: NeckBarre[];
    arrows?: NeckArrow[];
    /** Strings not played (chords): an ✕ instead of the open-string name. */
    mutedRows?: number[];
    lefty?: boolean;
    size?: 'regular' | 'compact';
    /** Dashed outline (a position being edited). */
    editing?: boolean;
    /** Every spot of the neck becomes clickable (play the note, edit a position). */
    onCellClick?: (row: number, fret: number) => void;
}

const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
const DOUBLE_INLAYS = [12, 24];

const noteName = (midi: number) => CHROMATIC_NOTES[((midi % 12) + 12) % 12];

/** Frets get narrower up the neck, like on the instrument. */
function fretColumns(frets: number) {
    return Array.from({ length: frets }, (_, i) => `${(10 - i * (4 / 23)).toFixed(2)}fr`).join(' ');
}

export function Neck({
    tuning = STANDARD_BASES, frets = 24, capo = 0, dots, barres = [], arrows = [], mutedRows = [],
    lefty = false, size = 'regular', editing = false, onCellClick,
}: NeckProps) {
    const strings = tuning.length;
    const clickable = !!onCellClick;

    return (
        <div className={styles.scroller}>
            <div
                className={cx(styles.board, styles[size], lefty && styles.lefty, editing && styles.editing)}
                style={{
                    gridTemplateColumns: `var(--nut-col) ${fretColumns(frets)}`,
                    gridTemplateRows: `var(--num-row) repeat(${strings}, var(--string-row))`,
                }}
            >
                <NeckBackground tuning={tuning} capo={capo} frets={frets} mutedRows={mutedRows} />

                {onCellClick && tuning.map((_, row) => Array.from({ length: frets + 1 }, (_, fret) => (
                    <span
                        key={`c${row}:${fret}`}
                        className={styles.cell}
                        style={{ gridRow: row + 2, gridColumn: fret + 1 }}
                        onClick={() => onCellClick(row, fret)}
                    />
                )))}

                {barres.map(b => b.fret <= frets && (
                    <span
                        key={`b${b.fret}`}
                        className={styles.barre}
                        style={{ gridRow: `${Math.min(b.fromRow, b.toRow) + 2} / ${Math.max(b.fromRow, b.toRow) + 3}`, gridColumn: b.fret + 1 }}
                    />
                ))}

                {arrows.map(a => {
                    const lo = Math.min(a.from, a.to);
                    const hi = Math.max(a.from, a.to);
                    if (hi > frets || a.row >= strings || lo === hi) return null;
                    return (
                        <span
                            key={`a${a.row}:${a.from}:${a.to}`}
                            className={cx(styles.arrow, a.to < a.from && styles.arrowBack)}
                            style={{ gridRow: a.row + 2, gridColumn: `${lo + 1} / ${hi + 2}`, '--cells': hi - lo + 1 } as CSSProperties}
                            aria-hidden
                        />
                    );
                })}

                {dots.map(d => d.fret <= frets && d.row < strings && (
                    <span
                        key={`${d.row}:${d.fret}`}
                        className={cx(styles.dot, d.variant && styles[d.variant], d.ringed && styles.ringed, d.fret === 0 && styles.open, clickable && styles.playable)}
                        style={{
                            gridRow: d.row + 2,
                            gridColumn: d.fret + 1,
                            ...(d.background || d.color ? { background: d.background ?? d.color } : null),
                            ...(d.textColor ? { color: d.textColor } : null),
                            ...(d.opacity !== undefined ? { opacity: d.opacity } : null),
                        } as CSSProperties}
                        onClick={onCellClick ? () => onCellClick(d.row, d.fret) : undefined}
                    >
                        <span className={styles.flip}>{d.label}</span>
                    </span>
                ))}
            </div>
        </div>
    );
}

/** Wood, frets, strings, inlays and the capo: only changes with the tuning, not with the dots. */
const NeckBackground = memo(function NeckBackground({ tuning, capo, frets, mutedRows }: {
    tuning: number[]; capo: number; frets: number; mutedRows: number[];
}) {
    const strings = tuning.length;
    const rows = `2 / ${strings + 2}`;
    return (
        <>
            {Array.from({ length: frets }, (_, i) => i + 1).map(fret => (
                <span key={`n${fret}`} className={styles.fretNumber} style={{ gridRow: 1, gridColumn: fret + 1 }}>
                    <span className={styles.flip}>{fret}</span>
                </span>
            ))}
            <span className={styles.wood} style={{ gridRow: rows, gridColumn: `2 / ${frets + 2}` }} />
            {Array.from({ length: frets }, (_, i) => i + 1).map(fret => (
                <span key={`f${fret}`} className={styles.fret} style={{ gridRow: rows, gridColumn: fret + 1 }}>
                    {SINGLE_INLAYS.includes(fret) && <span className={styles.inlay} />}
                    {DOUBLE_INLAYS.includes(fret) && <><span className={styles.inlay} /><span className={styles.inlay} /></>}
                </span>
            ))}
            <span className={styles.nut} style={{ gridRow: rows, gridColumn: 1 }} />
            {tuning.map((pitch, row) => {
                const muted = mutedRows.includes(row);
                return (
                    <span key={`s${row}`} className={styles.stringRow} style={{ gridRow: row + 2, gridColumn: `1 / ${frets + 2}` }}>
                        <span className={cx(styles.openName, muted && styles.muted)}>
                            <span className={styles.flip}>{muted ? '✕' : noteName(pitch)}</span>
                        </span>
                        <span className={styles.string} style={{ height: `${1 + (row / Math.max(1, strings - 1)) * 2.2}px` }} />
                    </span>
                );
            })}
            {capo > 0 && capo <= frets && (
                <span className={styles.capo} style={{ gridRow: rows, gridColumn: capo + 1 }} />
            )}
        </>
    );
});
