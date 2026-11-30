"use client";

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SCORE_ACCEPT } from './FreePracticeEmpty';
import styles from './DropZone.module.css';

interface DropZoneProps {
  fileName: string | null;
  onFileLoaded: (file: File) => void;
}

/** Compact chip in the player header: shows the open file; drop or click to swap it. */
export function DropZone({ fileName, onFileLoaded }: DropZoneProps) {
  const t = useTranslations('DropZone');
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) onFileLoaded(file);
  };

  return (
    <>
      <button
        type="button"
        className={`${styles['dz-container']} ${isDragOver ? styles.dragover : ''}`}
        onClick={() => inputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        title={fileName ?? undefined}
      >
        <svg className={styles.icon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
        <span className={styles['dz-filename']}>{fileName ?? t('dragFileHere')}</span>
        <span className={styles['dz-sub']}>{fileName ? t('dragToReplace') : t('supportedFormats')}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={SCORE_ACCEPT}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFileLoaded(file);
          e.target.value = '';
        }}
      />
    </>
  );
}
