"use client";

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ExerciseForm } from '@/components/library/ExerciseForm';
import { ExerciseAudioField } from '@/components/library/ExerciseAudioField';
import { getYoutubeId } from '@/lib/utils';
import { attachExerciseAudio, attachExerciseYouTube } from '@/lib/exerciseAudio';
import { useTranslations } from 'next-intl';
import { useExerciseActions } from '@/hooks/useExerciseActions';
import { VALID_FILE_TYPES } from '@/lib/constants';
import { DEFAULT_AREA, DEFAULT_FORMAT, type Classification } from '@/lib/taxonomy';
import styles from './page.module.css';
import ui from '@/components/ui/ui.module.css';
import { cx } from '@/lib/cx';

export default function NewExercisePage() {
  const router = useRouter();
  const t = useTranslations('NewExercisePage');
  const inputRef = useRef<HTMLInputElement>(null);

  const { saving, error, createCustomExercise, setError } = useExerciseActions();

  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [name, setName] = useState('');
  const [classification, setClassification] = useState<Classification>({ area: DEFAULT_AREA, techniques: [], format: DEFAULT_FORMAT });
  const [bpmSuggested, setBpmSuggested] = useState<string | number>('');
  const [bpmGoal, setBpmGoal] = useState<string | number>('');
  const [difficulty, setDifficulty] = useState(0);
  const [notes, setNotes] = useState('');
  const [fileType, setFileType] = useState('gp5');
  const [cover, setCover] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioStart, setAudioStart] = useState('');
  const [audioYoutube, setAudioYoutube] = useState('');
  const tAudio = useTranslations('ExerciseAudioField');

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement> | React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    setDragOver(false);
    let f: File | undefined;

    if ('dataTransfer' in e) {
      f = e.dataTransfer?.files[0];
    } else {
      f = e.target.files?.[0];
    }

    if (!f) return;

    const ext = f.name.split('.').pop()?.toLowerCase();
    if (!ext || !['gp', 'gp3', 'gp4', 'gp5', 'gpx', 'pdf'].includes(ext)) {
      setError(t('fileDrop.invalidFormat'));
      return;
    }

    const MAX_PDF_SIZE = 5 * 1024 * 1024; // 5 MB en bytes
    if (ext === 'pdf' && f.size > MAX_PDF_SIZE) {
      setError(t('fileDrop.invalidSize')); // Asegúrate de tener esta traducción
      return;
    }

    // ACTUALIZACIÓN DE LÓGICA: Seteamos tanto el archivo como su tipo
    setFile(f);
    setFileType(ext === 'pdf' ? 'pdf' : 'gp5');
    setError(null);

    if (!name.trim()) {
      const fileNameWithoutExt = f.name.replace(/\.[^/.]+$/, "");
      setName(fileNameWithoutExt);
    }
  };

  const handleSubmit = async () => {
    // Validaciones locales de UI rápidas
    if (!name.trim()) return setError(t('form.nameRequired'));
    if (difficulty < 1 || difficulty > 5) return setError(t('form.difficultyRequired'));
    const videoId = audioYoutube.trim() ? getYoutubeId(audioYoutube.trim()) : null;
    if (audioYoutube.trim() && !videoId) return setError(tAudio('youtubeInvalid'));

    // Delegamos la creación al hook
    const newExerciseId = await createCustomExercise({
      name,
      classification,
      difficulty,
      bpmSuggested,
      bpmGoal,
      notes,
      file,
      fileType, // Ahora sí enviará 'pdf' si el usuario subió un PDF
      cover,
    });

    if (newExerciseId) {
      // The recording is optional and kept in this browser: a failure here doesn't undo the exercise.
      const start = parseFloat(audioStart.replace(',', '.'));
      const startS = Number.isFinite(start) && start > 0 ? start : null;
      if (audioFile) {
        await attachExerciseAudio(newExerciseId, audioFile, startS).catch(err => console.warn('[NewExercisePage] audio', err));
      } else if (videoId) {
        await attachExerciseYouTube(newExerciseId, videoId, startS).catch(err => console.warn('[NewExercisePage] video', err));
      }
      router.push('/library');
    }
  };

  return (
    <div className={styles.back}>
      <button
        onClick={() => router.push('/library')}
        className={ui.backLink}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
        </svg>
        {t('back')}
      </button>

      <h1 className={cx('page-title', styles.title)}>{t('title')}</h1>

      <ExerciseForm
        {...{ name, setName, classification, setClassification, bpmSuggested, setBpmSuggested, bpmGoal, setBpmGoal, difficulty, setDifficulty, notes, setNotes, cover, setCover }}
        file={
          <div
           
            onDrop={handleFileDrop}
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onClick={() => inputRef.current?.click()}
            className={styles.readyToUploadStack} style={{ border: `2px dashed ${dragOver ? 'var(--gold)' : file ? 'rgba(74,222,128,0.5)' : 'rgba(220,185,138,0.3)'}`, background: dragOver ? 'rgba(220,185,138,0.05)' : file ? 'rgba(74,222,128,0.04)' : 'rgba(255,255,255,0.02)' }}
          >
            {/* Se usa la constante que debería incluir .pdf */}
            <input ref={inputRef} type="file" accept={VALID_FILE_TYPES} onChange={handleFileDrop} hidden />

            {file ? (
              <div className={styles.readyToUploadRow}>
                {/* Cambia el emoji dinámicamente si es PDF */}
                <div className={styles.block}>{fileType === 'pdf' ? '📄' : '🎵'}</div>
                <div>
                  <p className={styles.text}>{file.name}</p>
                  <p className={styles.readyToUploadText}>
                    {(file.size / 1024).toFixed(1)} KB · {t('fileDrop.readyToUpload')}
                  </p>
                </div>
              </div>
            ) : (
              <div className={styles.optionalRow}>
                <div className={styles.block}>🎸</div>
                <div className={styles.optional}>
                  <p className={styles.optionalText}>
                    {/* Aquí podrías añadir una clave nueva al JSON: fileDrop.guitarProOrPdfFile */}
                    Guitar Pro / PDF <span className={styles.optionalLabel}>{t('fileDrop.optional')}</span>
                  </p>
                  <p className={styles.dragOrClickText}>{t('fileDrop.dragOrClick')}</p>
                </div>
              </div>
            )}
          </div>
        }
        audio={<ExerciseAudioField file={audioFile} onFile={setAudioFile} youtube={audioYoutube} onYoutube={setAudioYoutube} start={audioStart} onStart={setAudioStart} />}
        footer={
          <>
            {error && (
              <div className={`alert-error ${styles.errorBlock}`}>
                ⚠ {error}
              </div>
            )}

            <div className={styles.savingStack}>
              <button
                onClick={handleSubmit}
                disabled={saving}
                className={styles.savingButton} style={{ cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1 }}
              >
                {saving ? t('buttons.saving') : t('buttons.save')}
              </button>
            </div>
          </>
        }
      />

    </div>
  );
}