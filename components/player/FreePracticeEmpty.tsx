"use client";

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useRecentPractice } from '@/hooks/useRecentPractice';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { practiceHref } from '@/lib/library';
import { cx } from '@/lib/cx';
import { ExerciseThumb } from '@/components/library/ExerciseThumb';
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

/** "3 days ago" in the page's language, without extra strings. */
function useTimeAgo() {
    const locale = useLocale();
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    return (iso: string) => {
        const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
        if (mins < 60) return rtf.format(-Math.max(1, mins), 'minute');
        const hours = Math.round(mins / 60);
        if (hours < 24) return rtf.format(-hours, 'hour');
        const days = Math.round(hours / 24);
        if (days < 30) return rtf.format(-days, 'day');
        return rtf.format(-Math.round(days / 30), 'month');
    };
}

const Chevron = () => (
    <svg className={styles.chevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="9 18 15 12 9 6" />
    </svg>
);

/** A few bars of tablature drawn in line art: the hero's decoration, never read by screen readers. */
function TabSketch() {
    const strings = [0, 1, 2, 3, 4, 5];
    const y = (s: number) => 24 + s * 22;
    // [x, string, fret]
    const notes: [number, number, string][] = [
        [60, 3, '5'], [100, 3, '7'], [140, 2, '5'], [180, 2, '7'],
        [240, 1, '5'], [280, 1, '8'], [320, 0, '5'], [360, 1, '8'],
        [420, 2, '7'], [460, 2, '5'], [500, 3, '7'], [540, 3, '5'],
        [600, 4, '7'], [600, 3, '7'], [640, 5, '5'], [680, 4, '7'],
    ];
    return (
        <svg className={styles.sketch} viewBox="0 0 720 158" preserveAspectRatio="xMinYMid meet" aria-hidden="true" focusable="false">
            <g className={styles.sketchLines}>
                {strings.map(s => <line key={s} x1="0" x2="720" y1={y(s)} y2={y(s)} />)}
                {[0, 210, 390, 570, 719].map(x => <line key={x} x1={x} x2={x} y1={y(0)} y2={y(5)} />)}
            </g>
            <text className={styles.sketchClef} x="14" y={y(2) + 8}>T</text>
            <text className={styles.sketchClef} x="14" y={y(3) + 8}>A</text>
            <text className={styles.sketchClef} x="14" y={y(4) + 8}>B</text>
            {notes.map(([x, s, fret], i) => (
                <g key={i}>
                    <rect className={styles.sketchGap} x={x - 8} y={y(s) - 9} width="16" height="18" />
                    <text className={styles.sketchFret} x={x} y={y(s) + 5}>{fret}</text>
                </g>
            ))}
            {/* The playhead, mid-riff */}
            <line className={styles.sketchCursor} x1="300" x2="300" y1={y(0) - 10} y2={y(5) + 10} />
        </svg>
    );
}

/** Free practice with nothing open: open a score, or pick up where you left off. */
export function FreePracticeEmpty({ onFileLoaded }: FreePracticeEmptyProps) {
    const t = useTranslations('FreePracticeEmpty');
    const inputRef = useRef<HTMLInputElement>(null);
    const [isDragOver, setIsDragOver] = useState(false);
    const { exercises, routines, loading } = useRecentPractice();
    const { describe } = useTaxonomy();
    const timeAgo = useTimeAgo();

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onFileLoaded(file);
    };

    const hasRecent = exercises.length > 0;
    // Shortcuts already covered by a list above them are left out.
    const shortcuts = SHORTCUTS.filter(s => !(s.key === 'routines' && routines.length > 0));

    return (
        // The whole screen takes a dropped file, not just the hero.
        <div
            className={styles.root}
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={(e) => {
                // Ignore leaves into child elements
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragOver(false);
            }}
            onDrop={handleDrop}
        >
            <section className={cx(styles.drop, isDragOver && styles.dragover)}>
                <div className={styles.dropBody}>
                    <div className={styles.icon} aria-hidden="true">
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <path d="M10 18.5V12l5-1v6" />
                            <circle cx="8.6" cy="18.5" r="1.4" />
                            <circle cx="13.6" cy="17" r="1.4" />
                        </svg>
                    </div>

                    <h2 className={styles.heading}>{isDragOver ? t('dropNow') : t('title')}</h2>
                    <p className={styles.text}>{t('description')}</p>

                    <div className={styles.actions}>
                        <button type="button" className={styles.primary} onClick={() => inputRef.current?.click()}>
                            {t('chooseFile')}
                        </button>
                        <span className={styles.formats}>{t('formats')}</span>
                    </div>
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
                </div>

                <TabSketch />
            </section>

            <div className={cx(styles.below, loading && styles.belowLoading)}>
                {hasRecent && (
                    <section className={styles.group}>
                        <h3 className={styles.eyebrow}>{t('recent.title')}</h3>
                        <ul className={styles.list}>
                            {exercises.map(({ exercise, lastBpm, lastAt }) => {
                                const d = describe(exercise);
                                const goal = exercise.bpm_goal;
                                const pct = lastBpm && goal ? Math.min(100, Math.round((lastBpm / goal) * 100)) : null;
                                return (
                                    <li key={exercise.id}>
                                        <Link href={practiceHref(exercise)} className={styles.row}>
                                            <ExerciseThumb area={d.area} coverUrl={exercise.cover_url} label={d.areaLabel} />
                                            <span className={styles.rowText}>
                                                <span className={styles.rowTitle}>{exercise.title}</span>
                                                <span className={styles.rowDesc}>
                                                    {d.areaLabel} · {timeAgo(lastAt)}
                                                </span>
                                            </span>
                                            {pct !== null && (
                                                <span className={styles.tempo} title={t('recent.tempoTitle', { bpm: lastBpm!, goal: goal! })}>
                                                    <span className={styles.tempoValue}>{lastBpm}<span className={styles.tempoGoal}> / {goal} BPM</span></span>
                                                    <span className={styles.tempoTrack}><span className={styles.tempoFill} style={{ width: `${pct}%` }} /></span>
                                                </span>
                                            )}
                                            <Chevron />
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}

                <div className={cx(styles.side, !hasRecent && styles.sideWide)}>
                    {routines.length > 0 && (
                        <section className={styles.group}>
                            <div className={styles.groupHead}>
                                <h3 className={styles.eyebrow}>{t('routines.title')}</h3>
                                <Link href="/routines" className={styles.seeAll}>{t('routines.all')}</Link>
                            </div>
                            <ul className={styles.list}>
                                {routines.map(r => (
                                    <li key={r.id}>
                                        <Link href={`/practice?routine=${r.id}`} className={styles.row}>
                                            <span className={cx(styles.rowIcon, styles.playIcon)} aria-hidden="true">
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12-7.5z" /></svg>
                                            </span>
                                            <span className={styles.rowText}>
                                                <span className={styles.rowTitle}>{r.title}</span>
                                                <span className={styles.rowDesc}>
                                                    {t('routines.count', { count: r.exerciseCount })}
                                                    {r.lastAt && <> · {timeAgo(r.lastAt)}</>}
                                                </span>
                                            </span>
                                            <Chevron />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    <section className={styles.group}>
                        <h3 className={styles.eyebrow}>{t('orStart')}</h3>
                        <ul className={cx(styles.list, !hasRecent && routines.length === 0 && styles.listRow)}>
                            {shortcuts.map(({ key, href, icon }) => (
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
                                        <Chevron />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>
            </div>
        </div>
    );
}
