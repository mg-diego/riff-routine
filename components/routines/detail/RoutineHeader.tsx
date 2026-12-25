"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Routine } from '@/lib/types';
import { BackLink } from '@/components/ui/Backlink';
import { PlayIcon } from '@/components/ui/PlayIcon';
import ui from '@/components/ui/ui.module.css';
import styles from './RoutineHeader.module.css';

type Field = 'title' | 'description';

interface RoutineHeaderProps {
  routine: Routine;
  minutes: number;
  exerciseCount: number;
  onStart: () => void;
  onUpdateRoutine: (field: Field, value: string) => void;
}

/** What the routine is and the button to start it. The pencil turns a text into a field; leaving it saves. */
export function RoutineHeader({ routine, minutes, exerciseCount, onStart, onUpdateRoutine }: RoutineHeaderProps) {
  const t = useTranslations('RoutineHeader');
  const [editing, setEditing] = useState<Field | null>(null);
  const [draft, setDraft] = useState('');

  const edit = (field: Field) => { setDraft(routine[field] ?? ''); setEditing(field); };
  const commit = () => {
    if (!editing) return;
    const value = draft.trim();
    if (value !== (routine[editing] ?? '') && (value || editing === 'description')) onUpdateRoutine(editing, value);
    setEditing(null);
  };
  const field = (name: Field) => (
    <input autoFocus value={draft} maxLength={name === 'title' ? 120 : 500} aria-label={t(name)}
      className={name === 'title' ? styles.titleInput : styles.descriptionInput}
      onChange={e => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') setEditing(null);
      }} />
  );
  const pencil = (name: Field) => (
    <button type="button" className={styles.pencil} onClick={() => edit(name)} aria-label={t(`edit.${name}`)} title={t(`edit.${name}`)}>
      <svg width={name === 'title' ? 18 : 14} height={name === 'title' ? 18 : 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17 3a2.85 2.85 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z" />
      </svg>
    </button>
  );

  return (
    <header className={styles.header}>
      <div className={styles.back}><BackLink href="/routines" label={t('back')} /></div>
      <div className={styles.row}>
        <div className={styles.text}>
          {editing === 'title' ? field('title') : <h1 className={styles.title}>{routine.title}{pencil('title')}</h1>}
          <p className={styles.meta}>{t('meta', { minutes, count: exerciseCount })}</p>
          {editing === 'description' ? field('description')
            : routine.description && <p className={styles.description}>{routine.description}{pencil('description')}</p>}
        </div>
        <button type="button" className={ui.pillPrimary} onClick={onStart} disabled={exerciseCount === 0}><PlayIcon />{t('start')}</button>
      </div>
    </header>
  );
}
