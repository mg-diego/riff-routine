import type { TabBeat } from '@/lib/tabPreview';
import { cx } from '@/lib/cx';
import styles from './TabLines.module.css';

interface Props {
  bars: TabBeat[][];
  strings: number;
  /** Drawing units: the SVG scales to its box. */
  width: number;
  gap: number;
  fontSize: number;
  /** "TAB" at the start and a line after each bar (a sheet, not a thumbnail). */
  sheet?: boolean;
  label: string;
  className?: string;
}

/** A piece of tab: string lines and fret numbers, evenly spaced. Ink is currentColor, over --tab-ground. */
export function TabLines({ bars, strings, width, gap, fontSize, sheet = false, label, className }: Props) {
  const top = fontSize;
  const bottom = top + gap * (strings - 1);
  const left = sheet ? fontSize * 2.2 : fontSize * 0.4;
  const barPad = sheet ? fontSize * 0.45 : 0;
  const beats = bars.reduce((n, b) => n + b.length, 0);
  const step = (width - left - fontSize * 0.5 - barPad * 2 * bars.length) / Math.max(1, beats);

  let x = left;
  const notes: { x: number; y: number; fret: string }[] = [];
  const barLines: number[] = [];
  for (const bar of bars) {
    x += barPad;
    for (const beat of bar) {
      for (const n of beat.notes) notes.push({ x: x + step / 2, y: top + (n.string - 1) * gap, fret: n.fret });
      x += step;
    }
    x += barPad;
    barLines.push(x);
  }

  return (
    <svg viewBox={`0 0 ${width} ${bottom + top}`} role="img" aria-label={label} className={cx(styles.svg, className)}>
      {Array.from({ length: strings }, (_, i) => (
        <line key={i} x1="0" x2={width} y1={top + i * gap} y2={top + i * gap} className={styles.string} />
      ))}
      {sheet && barLines.map(bx => <line key={bx} x1={bx} x2={bx} y1={top} y2={bottom} className={styles.bar} />)}
      {sheet && ['T', 'A', 'B'].map((c, i) => (
        <text key={c} x={fontSize * 0.9} y={(top + bottom) / 2 + (i - 1) * gap * 1.5 + fontSize * 0.36} fontSize={fontSize} className={styles.clef}>{c}</text>
      ))}
      {notes.map((n, i) => {
        const w = fontSize * (0.62 * n.fret.length + 0.3);
        return (
          <g key={i}>
            <rect x={n.x - w / 2} y={n.y - fontSize * 0.55} width={w} height={fontSize * 1.1} className={styles.ground} />
            <text x={n.x} y={n.y + fontSize * 0.36} fontSize={fontSize} className={styles.note}>{n.fret}</text>
          </g>
        );
      })}
    </svg>
  );
}
