"use client";

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { getYoutubeId } from '@/lib/utils';
import styles from './ExerciseAudioField.module.css';

const ACCEPT = 'audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.flac,.opus';

interface Props {
    /** Recording already linked to the exercise (editing). */
    existing?: { name: string | null; source: 'file' | 'youtube' } | null;
    /** A new MP3 picked in this form. */
    file: File | null;
    onFile: (file: File | null) => void;
    /** A YouTube link typed in this form (instead of a file). */
    youtube: string;
    onYoutube: (value: string) => void;
    /** The linked recording is to be removed when saving. */
    removed?: boolean;
    onRemove?: (removed: boolean) => void;
    /** Seconds before bar 1 in the recording (text, so the field can be empty). */
    start: string;
    onStart: (value: string) => void;
    /** Where the recording is what they came to add: no "(optional)". */
    required?: boolean;
}

/**
 * Optional recording of the song (editor of an exercise): an MP3 (it stays in this browser) or a
 * YouTube video, to practise with next to the tab. Fine sync is set later, while practising.
 */
export function ExerciseAudioField({ existing, file, onFile, youtube, onYoutube, removed = false, onRemove, start, onStart, required = false }: Props) {
    const t = useTranslations('ExerciseAudioField');
    const inputRef = useRef<HTMLInputElement>(null);
    const [ytOpen, setYtOpen] = useState(false);
    const ytValid = !!getYoutubeId(youtube.trim());
    const existingName = existing && !removed
        ? (existing.source === 'youtube' ? `▶ ${existing.name ?? t('youtubeName')}` : `♪ ${existing.name ?? ''}`)
        : null;
    const shownName = file ? `♪ ${file.name}` : ytValid ? `▶ ${t('youtubeName')}` : existingName;
    const pickFile = () => inputRef.current?.click();
    const openYouTube = () => { setYtOpen(true); onFile(null); };
    const clear = () => { onFile(null); onYoutube(''); setYtOpen(false); onRemove?.(true); };

    return (
        <div className={styles.field}>
            <div className={styles.head}>
                {t('title')}
                {!required && <span className={styles.optional}>{t('optional')}</span>}
            </div>
            <input ref={inputRef} type="file" accept={ACCEPT} hidden
                onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) { onFile(f); onYoutube(''); setYtOpen(false); onRemove?.(false); }
                    e.target.value = '';
                }} />

            {shownName && !ytOpen ? (
                <div className={styles.row}>
                    <span className={styles.name} title={shownName}>{shownName}</span>
                    <button type="button" className={styles.btn} onClick={pickFile}>{t('change')}</button>
                    <button type="button" className={styles.btn} onClick={clear}>{t('remove')}</button>
                </div>
            ) : (
                <div className={styles.row}>
                    <button type="button" className={styles.btn} onClick={pickFile}>{t('add')}</button>
                    <button type="button" className={styles.btn} aria-pressed={ytOpen} onClick={openYouTube}>{t('addYouTube')}</button>
                </div>
            )}

            {ytOpen && (<>
                <input type="url" inputMode="url" className={styles.url} value={youtube} placeholder={t('youtubePlaceholder')}
                    aria-label={t('addYouTube')} onChange={e => { onYoutube(e.target.value); onRemove?.(false); }} />
                {youtube.trim() && !ytValid && <p className={styles.error}>{t('youtubeInvalid')}</p>}
            </>)}

            {(file || ytValid) && (
                <label className={styles.start}>
                    {t('start')}
                    <input type="number" min="0" step="0.1" inputMode="decimal" className={styles.startInput}
                        value={start} placeholder="0" onChange={e => onStart(e.target.value)} />
                    s
                </label>
            )}
            <p className={styles.hint}>{file || ytValid ? t('startHint') : t('hint')}</p>
        </div>
    );
}
