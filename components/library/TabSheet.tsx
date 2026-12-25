"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { parseBar, previewNotes, sheetRows, type TabPreview } from '@/lib/tabPreview';
import { playNotes } from '@/lib/theory/audio';
import { cx } from '@/lib/cx';
import { TabLines } from './TabLines';
import styles from './TabSheet.module.css';

interface Props {
  title: string;
  preview: TabPreview;
  /** Tempo it plays back at. */
  bpm: number;
}

const ROW_BEATS = 32;
const ROWS = 3;

/** The first bars of the score on the exercise's page, with a plain tone to hear how they go. */
export function TabSheet({ title, preview, bpm }: Props) {
  const t = useTranslations('ExercisePage');
  const rows = useMemo(() => sheetRows(preview.bars.map(parseBar), ROW_BEATS, ROWS), [preview]);
  const shown = rows.reduce((n, r) => n + r.length, 0);
  // Every row as wide as the fullest one asks for, so the numbers keep their size
  const most = Math.max(...rows.map(r => r.reduce((n, b) => n + b.length, 0)));

  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const stop = () => { stopRef.current?.(); stopRef.current = null; setPlaying(false); };
  useEffect(() => () => stopRef.current?.(), []);

  const listen = () => {
    if (playing) return stop();
    const { seconds, stop: silence } = playNotes(previewNotes(preview, rows.flat(), bpm));
    const timer = setTimeout(stop, seconds * 1000);
    stopRef.current = () => { clearTimeout(timer); silence(); };
    setPlaying(true);
  };

  return (
    <section className={cx('surface-card', styles.card)}>
      <header className={styles.head}>
        <div>
          <h2 className={styles.title}>{t('sheet')}</h2>
          {shown < preview.total && <p className={styles.sub}>{t('firstBars', { count: shown, total: preview.total })}</p>}
        </div>
        <button type="button" className={styles.listen} onClick={listen}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {playing ? <rect x="5" y="5" width="14" height="14" /> : <polygon points="5 3 19 12 5 21 5 3" />}
          </svg>
          {playing ? t('stop') : t('listen', { bpm })}
        </button>
      </header>
      <div className={styles.rows}>
        {rows.map((bars, i) => {
          const beats = bars.reduce((n, b) => n + b.length, 0);
          // A last row with fewer notes stays short instead of stretching
          const share = i > 0 && beats < most * 0.7 ? Math.max(0.35, beats / most) : 1;
          return (
            <div key={i} style={{ width: `${share * 100}%` }}>
              <TabLines bars={bars} strings={preview.strings} width={1080 * share} gap={22} fontSize={18} sheet label={t('row', { n: i + 1, title })} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
