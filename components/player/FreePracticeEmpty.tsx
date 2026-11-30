"use client";

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import styles from './FreePracticeEmpty.module.css';

/** File types alphaTab can open from disk. */
export const SCORE_ACCEPT = '.gp,.gpx,.gp5,.gp4,.gp3';

interface FreePracticeEmptyProps {
    onFileLoaded: (file: File) => void;
}

const SHORTCUTS = [
    { key: 'library', href: '/library', icon: <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /> },
    { key: 'routines', href: '/routines', icon: <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></> },
    { key: 'training', href: '/training', icon: <><circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" /></> },
] as const;

/** Free practice with nothing open yet: a large drop target plus ways into the rest of the app. */
export function FreePracticeEmpty({ onFileLoaded }: FreePracticeEmptyProps) {
    const t = useTranslations('FreePracticeEmpty');
    const inputRef = useRef<HTMLInputElement>(null);
    const [isDragOver, setIsDragOver] = useState(false);

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onFileLoaded(file);
    };

    return (
        <div className={styles.root}>
            <div
                className={`${styles.drop} ${isDragOver ? styles.dragover : ''}`}
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={(e) => {
                    // Ignore leaves into child elements
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragOver(false);
                }}
                onDrop={handleDrop}
            >
                <div className={styles.icon} aria-hidden="true">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <path d="M10 18.5V12l5-1v6" />
                        <circle cx="8.6" cy="18.5" r="1.4" />
                        <circle cx="13.6" cy="17" r="1.4" />
                    </svg>
                </div>

                <h2 className={styles.heading}>{isDragOver ? t('dropNow') : t('title')}</h2>
                <p className={styles.text}>{t('description')}</p>

                <button type="button" className={styles.primary} onClick={() => inputRef.current?.click()}>
                    {t('chooseFile')}
                </button>
                <input
                    ref={inputRef}
                    type="file"
                    accept={SCORE_ACCEPT}
                    className={styles.hiddenInput}
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onFileLoaded(file);
                        e.target.value = '';
                    }}
                />

                <span className={styles.formats}>{t('formats')}</span>
            </div>

            <div className={styles.alt}>
                <span className={styles.eyebrow}>{t('orStart')}</span>
                <ul className={styles.list}>
                    {SHORTCUTS.map(({ key, href, icon }) => (
                        <li key={key}>
                            <Link href={href} className={styles.row}>
                                <span className={styles.rowIcon} aria-hidden="true">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                        {icon}
                                    </svg>
                                </span>
                                <span className={styles.rowText}>
                                    <span className={styles.rowTitle}>{t(`shortcuts.${key}.title`)}</span>
                                    <span className={styles.rowDesc}>{t(`shortcuts.${key}.description`)}</span>
                                </span>
                                <svg className={styles.chevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
