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

/** Four groups of four semiquavers: what "4 notes per beat" looks like on the stave. */
export function BeatFigure() {
  const groups = [0, 1, 2, 3];
  const notes = [0, 1, 2, 3];
  const gap = 18;
  const groupWidth = gap * 3 + 30;
  return (
    <svg className={styles.beats} viewBox={`0 0 ${groupWidth * 4} 64`} role="img" aria-hidden="true">
      <line x1="0" y1="52" x2={groupWidth * 4} y2="52" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
      {groups.map(g => {
        const x0 = 8 + g * groupWidth;
        return (
          <g key={g}>
            {notes.map(n => {
              const x = x0 + n * gap;
              return (
                <g key={n}>
                  <ellipse cx={x} cy={52} rx={5.2} ry={3.8} transform={`rotate(-20 ${x} 52)`} fill="currentColor" />
                  <line x1={x + 4.6} y1={50.5} x2={x + 4.6} y2={14} stroke="currentColor" strokeWidth="1.6" />
                </g>
              );
            })}
            <rect x={x0 + 3.8} y={12} width={gap * 3 + 1.6} height={4} fill="currentColor" />
            <rect x={x0 + 3.8} y={20} width={gap * 3 + 1.6} height={4} fill="currentColor" />
          </g>
        );
      })}
    </svg>
  );
}
