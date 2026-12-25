"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchBpmGoals } from '@/lib/library';
import { setExerciseGoal } from '@/lib/tempoGoals';
import { Exercise } from '@/lib/types';
import { useTranslations } from 'next-intl';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { ExercisePicker } from '@/components/routines/ExercisePicker';
import styles from './page.module.css';
import ui from '@/components/ui/ui.module.css';
import { cx } from '@/lib/cx';

interface SelectedExercise {
  id: string;
  title: string;
  technique: string;
  durationMinutes: number | string;
  targetBpm: number | string;
  /** The exercise's goal when it was added: editing it here changes it everywhere (lib/bpmGoal). */
  goalBpm: number | null;
  hasFile: boolean;
}

export default function CreateRoutinePage() {
  const router = useRouter();
  const t = useTranslations('CreateRoutinePage');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [selectedExercises, setSelectedExercises] = useState<SelectedExercise[]>([]);
  const [loadingExercises, setLoadingExercises] = useState(true);

  useEffect(() => {
    fetchExercises();
  }, []);

  const { formatExerciseList } = useTranslatedExercise();

  const fetchExercises = async () => {
    try {
      setLoadingExercises(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: rawData, error: fetchError } = await supabase
        .from('exercises')
        .select('*')
        .or(`user_id.eq.${user.id},user_id.is.null`)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      if (rawData) {
        // The table only has the catalog's goal: the user's own comes from their library
        const goals = await fetchBpmGoals();
        const translatedData = formatExerciseList((rawData as Exercise[]).map(e => ({ ...e, bpm_goal: goals.get(e.id) ?? e.bpm_goal })));
        setAllExercises(translatedData);
      } else {
        setAllExercises([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingExercises(false);
    }
  };

  const handleAddExercise = (ex: Exercise) => {
    if (selectedExercises.find(item => item.id === ex.id)) return;

    setSelectedExercises(prev => [...prev, {
      id: ex.id,
      title: ex.title,
      technique: ex.technique || '',
      durationMinutes: 5,
      targetBpm: ex.bpm_goal || '',
      goalBpm: ex.bpm_goal ?? null,
      // Activities open their own mode and never need a score file
      hasFile: !!ex.file_url || ex.kind === 'tool'
    }]);
  };

  const handleRemoveExercise = (id: string) => {
    setSelectedExercises(prev => prev.filter(item => item.id !== id));
  };

  const handleUpdateExercise = (id: string, field: keyof SelectedExercise, value: string | number) => {
    setSelectedExercises(prev => prev.map(item =>
      item.id === id ? { ...item, [field]: value } : item
    ));
  };

  const handleSubmit = async () => {
    if (!title.trim()) return setError(t('errors.nameRequired'));

    try {
      setSaving(true);
      setError(null);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t('errors.loginRequired'));

      const { data: routineData, error: routineError } = await supabase
        .from('routines')
        .insert([{
          user_id: user.id,
          title: title.trim(),
          description: description.trim() || null
        }])
        .select()
        .single();

      if (routineError) throw routineError;

      if (selectedExercises.length > 0) {
        const routineExercisesToInsert = await Promise.all(selectedExercises.map(async (ex, index) => {
          const mins = parseInt(String(ex.durationMinutes), 10);
          const typed = parseInt(String(ex.targetBpm), 10);
          const bpm = isNaN(typed) || typed === ex.goalBpm ? ex.goalBpm : await setExerciseGoal(ex.id, typed);

          return {
            routine_id: routineData.id,
            exercise_id: ex.id,
            order_index: index,
            target_duration_seconds: isNaN(mins) ? 300 : mins * 60,
            target_bpm: bpm
          };
        }));

        const { error: insertExercisesError } = await supabase
          .from('routine_exercises')
          .insert(routineExercisesToInsert);

        if (insertExercisesError) throw insertExercisesError;
      }

      emitAppEvent(APP_EVENTS.ROUTINE_CREATED);
      router.push(`/routines`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  };

  return (
    <div className={styles.backButton}>
      <button
        onClick={() => router.push('/routines')}
        className={ui.backLink}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
        </svg>
        {t('backButton')}
      </button>

      <h1 className={`page-title ${styles.pageTitle}`}>{t('title')}</h1>

      <div className={styles.titleGrid}>

        <div className={`surface-card ${styles.titleStack}`}>
          <div>
            <div className={styles.routineNameStack}>
              <div>
                <label className={styles.routineNameFieldLabel}>
                  {t('labels.routineName')}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder={t('placeholders.routineName')}
                  className={`${styles.input} ${styles.inputFocusable}`}
                />
              </div>

              <div>
                <label className={styles.routineNameFieldLabel}>
                  {t('labels.description')} <span className={styles.optionalLabel}>{t('labels.optional')}</span>
                </label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder={t('placeholders.description')}
                  rows={3}
                  className={cx(styles.input, styles.descriptionTextarea)}
                />
              </div>
            </div>
          </div>

          <div className={styles.title}>
            <div className={styles.titleRow}>
              <h2 className={styles.titleHeading}>
                {t('selectedExercises.title')}
              </h2>
              <span className={styles.label}>
                {selectedExercises.length}
              </span>
            </div>

            <div className={styles.emptyStack}>
              {selectedExercises.length === 0 ? (
                <div className={styles.emptyBox}>
                  <p className={styles.emptyText}>{t('selectedExercises.empty')}</p>
                </div>
              ) : (
                selectedExercises.map((ex, index) => (
                  <div key={ex.id} className={styles.noFileWarningBox}>
                    <div className={styles.noFileWarningRow}>
                      <div className={styles.noFileWarning}>
                        <span className={styles.label2}>#{index + 1}</span>
                        <div className={styles.noFileWarningRow2}>
                          <p className={styles.text}>{ex.title}</p>
                          {!ex.hasFile && <span title={t('selectedExercises.noFileWarning')} className={styles.noFileWarningLabel}>⚠️</span>}
                        </div>
                      </div>
                      <button onClick={() => handleRemoveExercise(ex.id)} className={styles.button}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                      </button>
                    </div>

                    <div className={styles.minutesGrid}>
                      <div className={styles.minutesStack}>
                        <label className={styles.minutesFieldLabel}>{t('labels.minutes')}</label>
                        <input
                          type="number"
                          value={ex.durationMinutes}
                          onChange={e => handleUpdateExercise(ex.id, 'durationMinutes', e.target.value)}
                          className={styles.smallInput}
                        />
                      </div>
                      <div className={styles.minutesStack}>
                        <label className={styles.minutesFieldLabel}>{t('labels.targetBpm')}</label>
                        <input
                          type="number"
                          value={ex.targetBpm}
                          onChange={e => handleUpdateExercise(ex.id, 'targetBpm', e.target.value)}
                          placeholder={t('placeholders.targetBpm')}
                          className={styles.smallInput}
                        />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {error && (
              <div className={`alert-error ${styles.block}`}>
                ⚠ {error}
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={saving}
              className={styles.savingButton} style={{ cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1 }}
            >
              {saving ? t('buttons.saving') : t('buttons.save')}
            </button>
          </div>
        </div>

        <div className={`surface-card ${styles.titleGridStack}`}>
          <h2 className={styles.titleGridHeading}>
            {t('library.title')}
          </h2>

          <ExercisePicker
            exercises={allExercises}
            loading={loadingExercises}
            selectedIds={new Set(selectedExercises.map(e => e.id))}
            onPick={handleAddExercise}
            onUnpick={ex => handleRemoveExercise(ex.id)}
          />
        </div>
      </div>
    </div>
  );
}