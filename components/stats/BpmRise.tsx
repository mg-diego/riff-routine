"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { averageRise, bpmRises, type RiseLog } from '@/lib/bpmRise';
import { startOfDay } from '@/lib/exerciseHistory';
import { TempoChart } from '@/components/history/HistoryCharts';
import { cx } from '@/lib/cx';
import styles from './BpmRise.module.css';

interface Props {
  /** The period's logs of the exercises played at a tempo. */
  logs: RiseLog[];
  /** Start of the period (null: all time). */
  from: string | null;
  exercises: Map<string, { title: string; goal: number | null }>;
}

const NO_CLEAN_RUNS = new Map<number, number>();

/** What the stats page opens with: how much faster the most practised exercises have got. */
export function BpmRise({ logs, from, exercises }: Props) {
  const t = useTranslations('BpmRise');
  const format = useFormatter();
  const [picked, setPicked] = useState<string | null>(null);
  const rises = useMemo(() => bpmRises(logs), [logs]);
  const average = averageRise(rises);

  if (!average) {
    return (
      <section className={styles.card}>
        <h2 className={styles.headline}>{t('emptyTitle')}</h2>
        <p className={styles.sub}>{t('empty')}</p>
      </section>
    );
  }

  const shown = rises.find(r => r.exerciseId === picked) ?? rises[0];
  const domain: [number, number] = [from ? startOfDay(from) : shown.since, startOfDay(new Date())];
  const since = format.dateTime(new Date(average.since), { day: 'numeric', month: 'long' });

  return (
    <section className={cx(styles.card, styles.columns)}>
      <div className={styles.main}>
        <h2 className={styles.headline}>
          {average.bpm > 0
            ? t.rich('headline', { bpm: average.bpm, since, b: chunks => <span className={styles.figure}>{chunks}</span> })
            : t('steady')}
        </h2>
        <p className={styles.sub}>{t('average', { count: rises.length })}</p>
        <TempoChart plain points={shown.points} domain={domain} metric="bpm" target={exercises.get(shown.exerciseId)?.goal ?? null} cleanRuns={NO_CLEAN_RUNS} />
      </div>
      <div className={styles.side}>
        <ul className={styles.list}>
          {rises.map(r => (
            <li key={r.exerciseId}>
              <button type="button" aria-pressed={r === shown} className={cx(styles.item, r === shown && styles.itemOn)} onClick={() => setPicked(r.exerciseId)}>
                <span className={styles.name}>{exercises.get(r.exerciseId)?.title}</span>
                <span className={styles.range}>{r.to > r.from ? t('range', { from: r.from, to: r.to }) : `${r.from} BPM`}</span>
                <span className={cx(styles.gain, r.to > r.from && styles.up)}>{r.to > r.from ? `+${r.to - r.from}` : '='}</span>
              </button>
            </li>
          ))}
        </ul>
        <Link href={`/library/${shown.exerciseId}/history`} className={styles.link}>{t('history')}</Link>
      </div>
    </section>
  );
}
