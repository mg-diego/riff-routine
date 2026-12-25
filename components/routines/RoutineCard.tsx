"use client";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { RoutineSummary } from '@/lib/routineList';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { useTimeAgo } from '@/hooks/useTimeAgo';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { ExerciseArt } from '@/components/library/ExerciseArt';
import { MoreMenu } from '@/components/ui/MoreMenu';
import { PlayIcon } from '@/components/ui/PlayIcon';
import { cx } from '@/lib/cx';
import ui from '@/components/ui/ui.module.css';
import styles from './RoutineCard.module.css';

const SHOWN_ITEMS = 5;

interface RoutineCardProps {
  routine: RoutineSummary;
  onDelete: () => void;
  /** Over the free plan's limit: it can be looked at, not played nor edited. */
  readonly?: boolean;
}

/** One of the user's routines: what it plays, when it was last played, and the button to start it. */
export function RoutineCard({ routine, onDelete, readonly = false }: RoutineCardProps) {
  const t = useTranslations('RoutineCard');
  const router = useRouter();
  const timeAgo = useTimeAgo();
  const { formatExercise } = useTranslatedExercise();

  const start = () => {
    emitAppEvent(APP_EVENTS.PLAY_ROUTINE);
    router.push(`/practice?routine=${routine.id}`);
  };

  return (
    <article className={cx(styles.card, readonly && styles.readonly)}>
      <div className={styles.head}>
        <div className={styles.identity}>
          <h3 className={styles.title}>
            {readonly ? routine.title : <Link href={`/routines/${routine.id}`}>{routine.title}</Link>}
          </h3>
          <p className={styles.meta}>
            {t('minutes', { count: routine.minutes })} · {routine.lastPlayedAt ? t('played', { when: timeAgo(routine.lastPlayedAt) }) : t('notPlayed')}
          </p>
        </div>
        <MoreMenu label={t('more', { title: routine.title })} items={[
          { label: t('history'), onSelect: () => router.push(`/routines/${routine.id}/history`) },
          { label: t('delete'), onSelect: onDelete, danger: true },
        ]} />
      </div>

      {routine.items.length === 0 ? <p className={styles.empty}>{t('empty')}</p> : (
        <ol className={styles.list}>
          {routine.items.slice(0, SHOWN_ITEMS).map(item => {
            const exercise = formatExercise(item.exercise);
            return (
              <li key={item.id} className={styles.item}>
                <ExerciseArt exercise={exercise} framed className={styles.art} />
                <span className={styles.itemTitle}>{exercise.title}</span>
                {item.minutes > 0 && <span className={styles.itemMinutes}>{t('minutes', { count: item.minutes })}</span>}
              </li>
            );
          })}
          {routine.items.length > SHOWN_ITEMS && (
            <li className={styles.moreItems}>{t('moreItems', { count: routine.items.length - SHOWN_ITEMS })}</li>
          )}
        </ol>
      )}

      {readonly && <p className={styles.locked}>{t('lockedDescription')}</p>}
      <div className={styles.actions}>
        <button type="button" className={ui.pillSecondary} onClick={start} disabled={readonly || !routine.items.length}
          title={readonly ? t('lockedTooltip') : undefined}>
          <PlayIcon />{t('start')}
        </button>
        {!readonly && <Link href={`/routines/${routine.id}`} className={ui.pillQuiet}>{t('edit')}</Link>}
      </div>
    </article>
  );
}
