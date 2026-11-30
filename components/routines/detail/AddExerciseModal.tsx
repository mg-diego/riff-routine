"use client";

import React from 'react';
import { Exercise } from '@/lib/types';
import { Modal } from '@/components/ui/Modal';
import { useTranslations } from 'next-intl';
import { ExercisePicker } from '@/components/routines/ExercisePicker';
import styles from './AddExerciseModal.module.css';

interface AddExerciseModalProps {
  exercises: Exercise[];
  /** Exercises already in the routine: shown as added. */
  selectedIds: ReadonlySet<string>;
  onAdd: (exerciseId: string) => void;
  onClose: () => void;
}

export function AddExerciseModal({ exercises, selectedIds, onAdd, onClose }: AddExerciseModalProps) {
  const t = useTranslations('AddExerciseModal');

  return (
    <Modal title={t('title')} subtitle={t('subtitle')} onClose={onClose}>
      <ExercisePicker
        exercises={exercises}
        selectedIds={selectedIds}
        onPick={ex => onAdd(ex.id)}
        autoFocus
        className={styles.picker}
      />
    </Modal>
  );
}
