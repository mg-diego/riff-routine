"use client";

import React from 'react';
import Link from 'next/link';
import { Exercise } from '@/lib/types';
import { DIFFICULTY_COLORS } from '@/lib/constants';
import { DeleteButton } from '@/components/ui/DeleteButton';
import { EditButton } from '@/components/ui/EditButton';
import { HistoryButton } from '@/components/ui/HistoryButton';
import { useTranslations } from 'next-intl';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { isCatalog, practiceHref } from '@/lib/library';
import styles from './ExerciseCard.module.css';
import { cx } from '@/lib/cx';
import { ExerciseArt } from './ExerciseArt';
import { ExerciseBpm } from './ExerciseBpm';

interface ExerciseCardProps {
  file: Exercise;
  currentBpm?: number;
  onEdit: (exercise: Exercise) => void;
  onHistory: (exercise: Exercise) => void;
  onDelete: (exercise: Exercise) => void;
  readonly?: boolean;
}

export function ExerciseCard({ file, currentBpm, onEdit, onHistory, onDelete, readonly = false }: ExerciseCardProps) {
  const t = useTranslations('ExerciseRow');
  
  const { describe } = useTaxonomy();
  const d = describe(file);
  const diff = file.difficulty || 1;
  const isFromSystem = isCatalog(file);

  const missingFile = !file.file_url;

  return (
    <div className={cx(styles.card, missingFile && styles.missing, readonly && styles.readonly)}>

      <span className={styles.art}><ExerciseArt exercise={file} /></span>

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
            {readonly ? <span className={styles.titleText}>{file.title}</span> : <Link href={`/library/${file.id}`} className={styles.titleText}>{file.title}</Link>}
          </h3>
          <div className={styles.meta}>
            <span className={styles.level} style={{ color: DIFFICULTY_COLORS[diff] }}>{t('level', { level: diff })}</span>
            <span className={styles.tag}>{d.areaLabel}</span>
            {!isFromSystem && <span className={styles.systemBadge}>{t('ownBadge')}</span>}
          </div>
      </div>

      {readonly && (
        <div className={styles.lockedBox}>
          <span className={styles.lockedBadge}>{t('lockedBadge')}</span>
          <p className={styles.lockedDescription}>{t('lockedDescription')}</p>
        </div>
      )}

      <div className={styles.bpm}><ExerciseBpm exercise={file} current={currentBpm} /></div>

      {/* Action Buttons */}
      <div className={styles.actions}>
        <button
          title={readonly ? t('lockedTooltip') : undefined}
          onClick={(e) => {
            if (readonly) {
              e.preventDefault();
              return;
            }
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
              <EditButton onClick={() => {}} />
            </div>
          </div>

          <HistoryButton onClick={() => onHistory(file)} />
          <DeleteButton onClick={() => onDelete(file)} />
        </div>
      </div>
    </div>
  );
}
