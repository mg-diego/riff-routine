"use client";

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { HERO_BPM, HERO_NOTES, HERO_PASSES, heroMark, heroPct } from './landingData';
import styles from './page.module.css';

const NOTE_MS = 60000 / HERO_BPM / 3; // triplets
const START_MS = 900;
const BETWEEN_MS = 1600;
const TOTAL = HERO_NOTES.length;
const LAST = { pass: HERO_PASSES - 1, played: TOTAL };

/** What the app does, in one picture: the tab fills with colour as the guitar is heard. Two passes, then it rests. */
export function HeroTab() {
  const t = useTranslations('LandingPage.heroTab');
  const [{ pass, played }, setAt] = useState({ pass: 0, played: 0 });
  const [running, setRunning] = useState(true);
  const done = pass === LAST.pass && played === TOTAL;

  useEffect(() => {
    if (!running || done) return;
    // Reduced motion: straight to the result
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wait = still ? 0 : played === TOTAL ? BETWEEN_MS : played === 0 && pass === 0 ? START_MS : NOTE_MS;
    const id = setTimeout(() => setAt(still ? LAST : played === TOTAL ? { pass: pass + 1, played: 0 } : { pass, played: played + 1 }), wait);
    return () => clearTimeout(id);
  }, [running, done, pass, played]);

  const press = () => {
    if (done) { setAt({ pass: 0, played: 0 }); setRunning(true); }
    else setRunning(r => !r);
  };
  const action = done ? 'replay' : running ? 'pause' : 'resume';

  return (
    <div className={styles.heroTab} data-ui>
      <div className={styles.heroTabHead}>
        <div>
          <p className={styles.uiMeta}>{t('listening', { bpm: HERO_BPM })}</p>
          <p className={styles.uiTitle}>{t('title')}</p>
        </div>
        <p className={styles.heroTabScore} aria-hidden="true">
          <span>{t('pass', { n: pass + 1 })}</span>
          <strong>{heroPct(pass, played)}<small> %</small></strong>
        </p>
      </div>

      <div className={styles.heroTabStaff} role="img" aria-label={t('alt', { first: heroPct(0, TOTAL), last: heroPct(LAST.pass, TOTAL) })}
        style={{ '--notes': TOTAL } as React.CSSProperties}>
        {[0, 1, 2, 3, 4, 5].map(s => <span key={s} className={styles.heroTabString} style={{ gridRow: s + 1 }} />)}
        <span className={styles.heroTabBarline} style={{ gridColumn: TOTAL / 2 + 1 }} />
        {HERO_NOTES.map(([string, fret], i) => (
          <span key={i} className={cx(styles.heroTabNote, i === played - 1 && !done && styles.heroTabNow)}
            data-mark={i < played ? heroMark(pass, i) : undefined}
            style={{ gridRow: string + 1, gridColumn: i + 1 }}>{fret}</span>
        ))}
      </div>

      <div className={styles.heroTabFoot}>
        <p className={styles.heroTabLegend}>
          {(['hit', 'off', 'missed'] as const).map(m => <span key={m} data-mark={m}>{t(m)}</span>)}
        </p>
        <button type="button" onClick={press} className={styles.heroTabButton}>{t(action)}</button>
      </div>
    </div>
  );
}
