"use client";

import { useTranslations } from 'next-intl';
import type { Exercise } from '@/lib/types';
import styles from './ExerciseBpm.module.css';

/** Speed toward the goal, in the library's rows and cards. Not played yet: the range it is meant for. */
export function ExerciseBpm({ exercise, current }: { exercise: Exercise; current?: number }) {
  const t = useTranslations('ExerciseRow');
  const goal = exercise.bpm_goal;
  const suggested = exercise.bpm_suggested;

  if (!current) {
    const range = suggested && goal ? t('bpmRange', { from: suggested, to: goal }) : suggested || goal ? `${suggested || goal} BPM` : null;
    return <p className={styles.figures}><span>{t('notPlayed')}</span>{range && <span>{range}</span>}</p>;
  }
  return (
    <div>
      <p className={styles.figures}>
        <span><strong className={styles.value}>{current}</strong> BPM</span>
        {goal && <span>{t('goal', { bpm: goal })}</span>}
      </p>
      {goal && <div className={styles.track} aria-hidden="true"><div className={styles.fill} style={{ width: `${Math.min(100, (current / goal) * 100)}%` }} /></div>}
    </div>
  );
}
