"use client";

import React from 'react';
import { Exercise } from '@/lib/types';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { DeleteButton } from '@/components/ui/DeleteButton';
import { HistoryButton } from '@/components/ui/HistoryButton';
import { EditButton } from '@/components/ui/EditButton';
import { useTranslations } from 'next-intl';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { isCatalog, practiceHref } from '@/lib/library';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import styles from './ExerciseRow.module.css';
import { cx } from '@/lib/cx';
import { ExerciseThumb } from './ExerciseThumb';

interface ExerciseRowProps {
  file: Exercise;
  currentBpm?: number;
  onEdit: (exercise: Exercise) => void;
  onHistory: (exercise: Exercise) => void;
  onDelete: (exercise: Exercise) => void;
  readonly?: boolean;
}

export function ExerciseRow({ file, currentBpm, onEdit, onHistory, onDelete, readonly = false }: ExerciseRowProps) {
  const t = useTranslations('ExerciseRow');

  const isFromSystem = isCatalog(file);
  const { describe } = useTaxonomy();
  // Area first, then the format when it isn't a plain exercise, then techniques.
  const d = describe(file);
  const cats = [d.areaLabel, ...(d.format !== 'exercise' ? [d.formatLabel] : []), ...d.techniqueLabels];
  const diff = file.difficulty || 1;

  const activeBpm = currentBpm || file.bpm_suggested;
  const isCurrent = !!currentBpm;
  const isSuggested = !currentBpm && !!file.bpm_suggested;

  // The bar shows real progress only: a suggested tempo is not progress.
  const hasProgressBpms = isCurrent && !!file.bpm_goal;
  const progressPercent = hasProgressBpms ? Math.min(100, (activeBpm! / file.bpm_goal!) * 100) : 0;

  const missingFile = !file.file_url;

  return (
    <div className={cx(styles.row, missingFile && styles.missing, readonly && styles.readonly)}>

      <ExerciseThumb area={d.area} coverUrl={file.cover_url} label={d.areaLabel} />

      {/* Identity: title, then level · techniques · badges on one grey line */}
      <div className={styles.identity}>
        <h3 className={styles.title} title={file.title}>
          {missingFile && (
            <span title={t('noFile')} className={styles.missingIcon}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <line x1="9" y1="15" x2="15" y2="15" />
              </svg>
            </span>
          )}
          <span className={styles.titleText}>{file.title}</span>
        </h3>

        <div className={styles.meta}>
          <span className={styles.level} style={{ color: DIFFICULTY_COLORS[diff] }}>{t('level', { level: diff })}</span>
          {cats.slice(0, 3).map(cat => (
            <span key={cat} className={styles.tag}>{cat}</span>
          ))}
          {cats.length > 3 && <span className={styles.tag}>+{cats.length - 3}</span>}
          {!isFromSystem && <span className={styles.systemBadge}>{t('ownBadge')}</span>}
          {readonly && <span className={styles.lockedBadge}>{t('lockedBadge')}</span>}
        </div>

        {readonly && (
          <p className={styles.lockedDescription}>
            {t('lockedDescription')}
          </p>
        )}
      </div>

      {/* Speed toward the goal: the one hue is on this bar */}
      <div className={styles.bpm}>
        {(activeBpm || file.bpm_goal) ? (
          <>
            <div className={styles.bpmFigures}>
              {activeBpm ? (
                <span>
                  <strong className={styles.bpmValue}>{activeBpm}</strong>{' '}
                  <span className={styles.bpmCaption}>
                    {isCurrent ? t('bpmStatus.current') : isSuggested ? t('bpmStatus.suggested') : t('bpmStatus.initial')}
                  </span>
                </span>
              ) : <span />}
              {file.bpm_goal && (
                <span className={styles.bpmCaption}>
                  {t('goal')} <strong className={styles.bpmGoal}>{file.bpm_goal}</strong>
                </span>
              )}
            </div>
            {hasProgressBpms && (
              <div className={styles.track}>
                <div className={styles.fill} style={{ width: `${progressPercent}%` }} />
              </div>
            )}
          </>
        ) : (
          <span className={styles.bpmEmpty}>—</span>
        )}
      </div>

      <div className={styles.actions}>

        <button
         
          title={readonly ? t('lockedTooltip') : undefined}
          onClick={(e) => {
            if (readonly) {
              e.preventDefault();
              return;
            }
            emitAppEvent(APP_EVENTS.PLAY_EXERCISE);
            window.location.href = practiceHref(file);
          }}
          className={cx(styles.playButton, readonly && styles.playReadonly)}
        >
          {missingFile ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8.5 3h7l3 18h-13z" /><path d="M12 21l4.5-16" /><circle cx="14.25" cy="13" r="2.5" fill="currentColor" stroke="none" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 4l14 8-14 8V4z" />
            </svg>
          )}
          {missingFile ? t('freePractice') : t('play')}
        </button>

        {/* Secondary actions: shown on hover / focus so the list reads as titles, not buttons */}
        <div className={styles.secondary}>
          <div
            title={readonly ? t('lockedTooltip') : undefined}
            className={cx(styles.editWrap, readonly && styles.editLocked)}
            onClick={(e) => {
              if (readonly) {
                e.stopPropagation();
              } else {
                onEdit(file);
              }
            }}
          >
            <div style={{ pointerEvents: readonly ? 'none' : 'auto' }}>
              <EditButton onClick={() => { }} />
            </div>
          </div>

          <HistoryButton onClick={() => onHistory(file)} />
          <DeleteButton onClick={() => onDelete(file)} />
        </div>
      </div>
    </div>
  );
}
