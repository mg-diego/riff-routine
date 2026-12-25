"use client";

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import type { Exercise } from '@/lib/types';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { isCoverUrl } from '@/lib/covers';
import { openingBpm } from '@/lib/bpmGoal';
import { practiceHref } from '@/lib/library';
import { useExerciseTempo } from '@/hooks/useExerciseTempo';
import { useTabPreview } from '@/hooks/useTabPreview';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { TempoChart } from '@/components/history/HistoryCharts';
import { ExerciseThumb } from './ExerciseThumb';
import { TabSheet } from './TabSheet';
import styles from './ExerciseOverview.module.css';

interface Props {
  /** Already translated. */
  exercise: Exercise;
  /** In place of the score, for an exercise without one. */
  notes?: ReactNode;
  /** Beside the tempo chart. */
  children?: ReactNode;
}

const NO_CLEAN_RUNS = new Map<number, number>();
const DEFAULT_BPM = 80;

/** The top of an exercise's page: what it is, "Play", the start of its score and how its tempo has moved. */
export function ExerciseOverview({ exercise, notes, children }: Props) {
  const t = useTranslations('ExercisePage');
  const tr = useTranslations('ExerciseRow');
  const format = useFormatter();
  const { describe } = useTaxonomy();
  const preview = useTabPreview(exercise);
  const tempo = useExerciseTempo(exercise.id);

  const d = describe(exercise);
  const difficulty = exercise.difficulty || 1;
  const cats = [d.areaLabel, ...(d.format !== 'exercise' ? [d.formatLabel] : []), ...d.techniqueLabels];
  const hasTempo = exercise.has_bpm !== false;
  const played = !!tempo?.points.some(p => p.value !== null);
  // Without a score, the button says the tempo the metronome opens at
  const lastBpm = tempo?.points.findLast(p => p.value !== null)?.value ?? null;
  const playBpm = notes && hasTempo && tempo ? Math.round(lastBpm ?? openingBpm(exercise, null) ?? exercise.bpm_goal ?? 0) : 0;
  const hint = tempo && [
    tempo.gain && t('gain', { bpm: tempo.gain.bpm, since: format.dateTime(new Date(tempo.gain.since), { month: 'long', year: 'numeric' }) }),
    t('times', { count: tempo.logs }),
  ].filter(Boolean).join(' · ');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        {/* The cover identifies a song; without one the score below does */}
        {isCoverUrl(exercise.cover_url) && <ExerciseThumb area={d.area} coverUrl={exercise.cover_url} label={d.areaLabel} size="xl" className={styles.cover} />}
        <div className={styles.identity}>
          <h1 className={styles.title}>{exercise.title}</h1>
          <p className={styles.meta}>
            <span style={{ color: DIFFICULTY_COLORS[difficulty] }}>{tr('level', { level: difficulty })}</span>
            {cats.map(c => <span key={c}>{c}</span>)}
            {exercise.bpm_suggested && <span>{t('suggested', { bpm: exercise.bpm_suggested })}</span>}
          </p>
        </div>
        {/* The player reads the exercise on mount: a full navigation */}
        <a href={practiceHref(exercise)} className={styles.play}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3" /></svg>
          {playBpm ? t('playAt', { bpm: playBpm }) : tr('play')}
        </a>
      </header>

      {preview && <TabSheet key={exercise.id} title={exercise.title} preview={preview} bpm={exercise.bpm_suggested || DEFAULT_BPM} />}

      {notes}

      {(hasTempo || children) && (
        <div className={children && hasTempo ? styles.columns : undefined}>
          {hasTempo && (
            <div className={styles.tempo}>
              {tempo === undefined ? <div className={styles.loading} aria-hidden="true" />
                : played ? <TempoChart points={tempo.points} domain={tempo.domain} metric="bpm" target={exercise.bpm_goal} cleanRuns={NO_CLEAN_RUNS} hint={hint} />
                : (
                  <div className="surface-card">
                    <h2 className={styles.cardTitle}>{t('tempo')}</h2>
                    <p className={styles.empty}>{t('noTempo')}</p>
                  </div>
                )}
              {played && <Link href={`/library/${exercise.id}/history`} className={styles.historyLink}>{t('history')}</Link>}
            </div>
          )}
          {children}
        </div>
      )}
    </div>
  );
}
