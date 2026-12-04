"use client";

import styles from './welcome.module.css';

interface Props {
  /** The display heading, one entry per line (Bebas, like the login). */
  titleLines: string[];
  lead?: React.ReactNode;
  /** More of the brand field under the lead. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * The welcome screens carry on from the sign-up page: the gold field on the left says what is
 * happening, the dark side holds what they answer or read. No sidebar yet (see the dashboard layout).
 */
export function WelcomeFrame({ titleLines, lead, aside, children }: Props) {
  return (
    <div className={styles.frame}>
      <section className={styles.field}>
        <p className={styles.wordmark}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/favicon.ico" alt="" className={styles.logo} />
          <span>RiffRoutine</span>
        </p>
        <div className={styles.fieldHero}>
          <h1 className={styles.display}>
            {titleLines.map(line => <span key={line}>{line}</span>)}
          </h1>
          {lead && <p className={styles.fieldLead}>{lead}</p>}
          {aside}
        </div>
      </section>
      <section className={styles.content}>
        <div className={styles.contentInner}>{children}</div>
      </section>
    </div>
  );
}

/** The first exercise (content/catalog/rock-metal-riffs/rr-00-first-riff.tex) as a small tab: [string, fret] per note. */
type TabBeat = [number, number][];
const A5: TabBeat = [[5, 0], [4, 2], [3, 2]];
const C5: TabBeat = [[5, 3], [4, 5]];
const D5: TabBeat = [[5, 5], [4, 7]];
const A: TabBeat = [[5, 0]];
const RIFF_ROWS: TabBeat[][][] = [
  [[A, A, C5, A, A, D5, C5, A], [A, A, C5, A, D5, C5, A5]],
  [[[[1, 5]], [[2, 8]], [[2, 5]], [[2, 8]], [[1, 5]], [[2, 8]], [[2, 5]], [[3, 7]]],
   [[[3, 5]], [[3, 7]], [[3, 5]], [[4, 7]], [[4, 5]], [[5, 7]], [[4, 7]]]],
];

export function RiffFigure() {
  const lineGap = 8;
  const step = 20;
  const pad = 10;
  const rowGap = 18;
  const barWidth = 8 * step + pad;
  const width = barWidth * 2;
  const rowHeight = lineGap * 5;
  return (
    <svg className={styles.beats} viewBox={`0 0 ${width} ${rowHeight * 2 + rowGap + 12}`} role="img" aria-hidden="true">
      {RIFF_ROWS.map((bars, r) => {
        const top = 6 + r * (rowHeight + rowGap);
        return (
          <g key={r}>
            {[0, 1, 2, 3, 4, 5].map(i => (
              <line key={i} x1="0" y1={top + i * lineGap} x2={width} y2={top + i * lineGap} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
            ))}
            {[0, barWidth, width].map(x => (
              <line key={x} x1={x} y1={top} x2={x} y2={top + rowHeight} stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" />
            ))}
            {bars.map((beats, b) => {
              // The last beat of a bar is a quarter: it takes two eighths' room.
              return beats.map((beat, i) => beat.map(([string, fret]) => (
                <text key={`${b}-${i}-${string}`} x={b * barWidth + pad / 2 + i * step + step / 2} y={top + (string - 1) * lineGap}
                  textAnchor="middle" dominantBaseline="central" fontSize="8.5" fontWeight="600"
                  fill="currentColor" stroke="var(--gold)" strokeWidth="3" paintOrder="stroke">
                  {fret}
                </text>
              )));
            })}
          </g>
        );
      })}
    </svg>
  );
}
