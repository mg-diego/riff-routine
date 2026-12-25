"use client";

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Exercise } from '@/lib/types';
import type { RoutineRow } from '@/lib/routineEdit';
import { useTimeAgo } from '@/hooks/useTimeAgo';
import { ExerciseArt } from '@/components/library/ExerciseArt';
import { NumberField } from '@/components/ui/NumberField';
import { cx } from '@/lib/cx';
import styles from './RoutineExerciseItem.module.css';

export interface RoutineExerciseDetail extends RoutineRow {
  routine_id: string;
  exercise_id: string;
  lastPlayedAt: string | null;
  /** Already translated. */
  exercises: Exercise;
}

interface RoutineExerciseItemProps {
  item: RoutineExerciseDetail;
  index: number;
  count: number;
  /** While something is dragged: how far this row is moved to make room (or follow the pointer). */
  offset: number;
  dragging: boolean;
  onDragStart: (index: number, e: React.PointerEvent<HTMLElement>) => void;
  onMove: (index: number, to: number) => void;
  onUpdate: (id: string, patch: Partial<Pick<RoutineRow, 'target_bpm' | 'target_duration_seconds'>>) => void;
  onRemove: (id: string) => void;
}

export function RoutineExerciseItem({ item, index, count, offset, dragging, onDragStart, onMove, onUpdate, onRemove }: RoutineExerciseItemProps) {
  const t = useTranslations('RoutineExerciseItem');
  const timeAgo = useTimeAgo();
  const { exercises: exercise } = item;
  const isTool = exercise.kind === 'tool';
  const played = item.lastPlayedAt ? t('played', { when: timeAgo(item.lastPlayedAt) }) : t('notPlayed');

  return (
    <li className={cx(styles.row, dragging && styles.dragging)} style={offset ? { transform: `translateY(${offset}px)` } : undefined}>
      <button type="button" className={styles.handle} disabled={count < 2}
        aria-label={t('move', { title: exercise.title, position: index + 1, count })} title={t('moveHint')}
        onPointerDown={e => onDragStart(index, e)}
        onKeyDown={e => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          onMove(index, index + (e.key === 'ArrowUp' ? -1 : 1));
        }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {[5, 12, 19].map(y => [8, 16].map(x => <circle key={`${x}${y}`} cx={x} cy={y} r="1.9" />))}
        </svg>
      </button>

      <ExerciseArt exercise={exercise} className={styles.art} />

      <div className={styles.identity}>
        <h3 className={styles.title}>{isTool ? exercise.title : <Link href={`/library/${exercise.id}`}>{exercise.title}</Link>}</h3>
        <p className={styles.meta}>{!isTool && exercise.difficulty ? `${t('level', { level: exercise.difficulty })} · ${played}` : played}</p>
      </div>

      <div className={styles.fields}>
        <NumberField className={styles.minutes} min={1} max={60} placeholder="–" label={t('minutesOf', { title: exercise.title })}
          value={item.target_duration_seconds === null ? null : Math.round(item.target_duration_seconds / 60)}
          onCommit={v => onUpdate(item.id, { target_duration_seconds: v === null ? null : v * 60 })} />
        <span>{t('durationUnit')}</span>
        {!isTool && exercise.has_bpm !== false && (
          <span className={styles.goal}>
            <span>{t('goal')}</span>
            <NumberField className={styles.bpm} min={30} max={300} placeholder={t('bpmPlaceholder')} label={t('goalOf', { title: exercise.title })}
              value={item.target_bpm} onCommit={v => onUpdate(item.id, { target_bpm: v })} />
            <span>BPM</span>
          </span>
        )}
      </div>

      <button type="button" className={styles.remove} onClick={() => onRemove(item.id)}
        aria-label={t('remove', { title: exercise.title })} title={t('remove', { title: exercise.title })}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </li>
  );
}
