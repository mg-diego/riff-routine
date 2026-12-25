"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import type { Exercise } from '@/lib/types';
import type { ExerciseAudio } from '@/lib/exerciseAudio';
import ui from '@/components/ui/ui.module.css';
import { AttachMaterial } from './AttachMaterial';
import styles from './NotesCard.module.css';

interface Props {
  exercise: Exercise;
  audio: ExerciseAudio | null;
  /** The notes were saved, or a tab was added. */
  onExercise: (exercise: Exercise) => void;
  onAudio: (audio: ExerciseAudio) => void;
}

/** An exercise with no tab: the user's notes take its place, with the way to add what is missing. */
export function NotesCard({ exercise, audio, onExercise, onAudio }: Props) {
  const t = useTranslations('NotesCard');
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async () => {
    if (draft === null) return;
    const notes = draft.trim() || null;
    setSaving(true); setFailed(false);
    const { error } = await supabase.from('exercises').update({ notes }).eq('id', exercise.id);
    setSaving(false);
    if (error) { console.error(error); setFailed(true); return; }
    setDraft(null);
    onExercise({ ...exercise, notes });
  };

  return (
    <section className={styles.card} aria-label={t('title')}>
      <div className={styles.head}>
        <h2 className={styles.title}>{t('title')}</h2>
        {draft === null && (
          <button type="button" className={ui.pillQuiet} onClick={() => setDraft(exercise.notes ?? '')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.85 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z" /></svg>
            {t(exercise.notes ? 'edit' : 'write')}
          </button>
        )}
      </div>
      {draft === null ? <p className={exercise.notes ? styles.notes : styles.hint}>{exercise.notes || t('empty')}</p> : (
        <>
          <textarea autoFocus rows={6} value={draft} onChange={e => setDraft(e.target.value)} aria-label={t('title')} className={styles.input} />
          <div className={styles.actions}>
            <button type="button" className={ui.pillSecondary} onClick={save} disabled={saving}>{t(saving ? 'saving' : 'save')}</button>
            <button type="button" className={ui.pillQuiet} onClick={() => { setDraft(null); setFailed(false); }} disabled={saving}>{t('cancel')}</button>
            {failed && <span className={styles.error} role="alert">{t('failed')}</span>}
          </div>
        </>
      )}
      <div className={styles.foot}>
        <p className={styles.hint}>{audio ? t('hasRecording', { name: audio.name ?? 'YouTube' }) : t('hint')}</p>
        <AttachMaterial exerciseId={exercise.id} onScore={onExercise} onRecording={audio ? undefined : onAudio} />
      </div>
    </section>
  );
}
