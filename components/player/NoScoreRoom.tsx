"use client";

import { useTranslations } from 'next-intl';
import type { Exercise } from '@/lib/types';
import { AttachMaterial } from '@/components/library/AttachMaterial';
import styles from './NoScoreRoom.module.css';

interface Props {
  /** Already translated. */
  exercise: Exercise;
  /** Where PlayerHeader, which owns the metronome, draws it in large (MetronomeStage). */
  onStageSlot: (el: HTMLElement | null) => void;
  onScore: (exercise: Exercise) => void;
  onRecording: () => void;
}

/** An exercise with neither tab nor recording: the metronome, its notes and the way to add what is missing. */
export function NoScoreRoom({ exercise, onStageSlot, onScore, onRecording }: Props) {
  const t = useTranslations('GuitarPlayer.noScore');
  return (
    <div className={styles.room}>
      <div ref={onStageSlot} className={styles.stage} />
      <aside className={styles.side}>
        <h2 className={styles.title}>{t('notes')}</h2>
        <p className={exercise.notes ? styles.notes : styles.hint}>{exercise.notes || t('noNotes')}</p>
        {exercise.user_id && (
          <div className={styles.missing}>
            <h2 className={styles.title}>{t('title')}</h2>
            <p className={styles.hint}>{t('description')}</p>
            <AttachMaterial exerciseId={exercise.id} onScore={onScore} onRecording={onRecording} />
          </div>
        )}
      </aside>
    </div>
  );
}
