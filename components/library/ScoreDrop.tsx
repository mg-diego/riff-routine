"use client";

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { VALID_FILE_TYPES } from '@/lib/constants';
import { cx } from '@/lib/cx';
import ui from '@/components/ui/ui.module.css';
import styles from './ScoreDrop.module.css';

/** The first step of a new exercise: drop the tab, or pick it. */
export function ScoreDrop({ onFile }: { onFile: (file: File) => void }) {
  const t = useTranslations('NewExercisePage.drop');
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div className={cx(styles.zone, over && styles.over)}
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={e => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}>
      <div className={styles.content}>
        <svg className={styles.icon} width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 16V4M7 9l5-5 5 5M4 15v5h16v-5" />
        </svg>
        <h2 className={styles.title}>{t('title')}</h2>
        <p className={styles.hint}>{t('hint')}</p>
        <button type="button" className={ui.pillPrimary} onClick={() => inputRef.current?.click()}>{t('pick')}</button>
        <input ref={inputRef} type="file" accept={VALID_FILE_TYPES} hidden
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
      </div>
    </div>
  );
}
