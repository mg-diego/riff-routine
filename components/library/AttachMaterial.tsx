"use client";

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import type { Exercise } from '@/lib/types';
import { VALID_FILE_TYPES } from '@/lib/constants';
import { getYoutubeId } from '@/lib/utils';
import { checkScoreFile } from '@/lib/scoreFile';
import { attachExerciseAudio, attachExerciseYouTube, type ExerciseAudio } from '@/lib/exerciseAudio';
import { useExerciseActions } from '@/hooks/useExerciseActions';
import { Modal, ModalActions } from '@/components/ui/Modal';
import ui from '@/components/ui/ui.module.css';
import { ExerciseAudioField } from './ExerciseAudioField';
import styles from './AttachMaterial.module.css';

interface Props {
  exerciseId: string;
  onScore: (exercise: Exercise) => void;
  /** Leave it out where the exercise already has a recording: only the tab is offered. */
  onRecording?: (audio: ExerciseAudio) => void;
}

/** What an exercise made without a file is missing: its tab and its recording, added on the spot. */
export function AttachMaterial({ exerciseId, onScore, onRecording }: Props) {
  const t = useTranslations('AttachMaterial');
  const tAudio = useTranslations('ExerciseAudioField');
  const inputRef = useRef<HTMLInputElement>(null);
  const { attachScore, saving, error, setError } = useExerciseActions();
  const [open, setOpen] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [youtube, setYoutube] = useState('');
  const [start, setStart] = useState('');
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const addScore = async (file: File) => {
    const kind = checkScoreFile(file);
    if (kind === 'invalidFormat' || kind === 'invalidSize') { setError(t(kind)); return; }
    const updated = await attachScore(exerciseId, file);
    if (updated) onScore(updated);
  };

  const addRecording = async () => {
    const videoId = youtube.trim() ? getYoutubeId(youtube.trim()) : null;
    if (!audioFile && !videoId) { setLinkError(youtube.trim() ? tAudio('youtubeInvalid') : t('pickRecording')); return; }
    const seconds = parseFloat(start.replace(',', '.'));
    const startS = Number.isFinite(seconds) && seconds > 0 ? seconds : null;
    setLinking(true); setLinkError(null);
    try {
      const audio = audioFile ? await attachExerciseAudio(exerciseId, audioFile, startS) : await attachExerciseYouTube(exerciseId, videoId!, startS);
      setOpen(false);
      onRecording?.(audio);
    } catch (err) {
      console.error('[AttachMaterial]', err);
      setLinkError(t('recordingFailed'));
    } finally {
      setLinking(false);
    }
  };

  return (
    <div className={styles.root}>
      <div className={styles.buttons}>
        <button type="button" className={ui.pillSecondary} disabled={saving} onClick={() => inputRef.current?.click()}>{saving ? t('uploading') : t('addTab')}</button>
        {onRecording && <button type="button" className={ui.pillSecondary} disabled={saving} onClick={() => setOpen(true)}>{t('addRecording')}</button>}
        <input ref={inputRef} type="file" accept={VALID_FILE_TYPES} hidden
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void addScore(f); }} />
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {/* Over the whole page, wherever these buttons are */}
      {open && createPortal(
        <Modal title={t('addRecording')} subtitle={t('recordingHint')} onClose={() => setOpen(false)}>
          <ExerciseAudioField required file={audioFile} onFile={setAudioFile} youtube={youtube} onYoutube={setYoutube} start={start} onStart={setStart} />
          {linkError && <p className={styles.error} role="alert">{linkError}</p>}
          <ModalActions onClose={() => setOpen(false)} onSubmit={addRecording} uploading={linking} label={t('link')} />
        </Modal>, document.body)}
    </div>
  );
}
