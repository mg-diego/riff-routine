"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { getLesson } from '@/lib/theory';
import { markLessonComplete, useTheoryProgress } from '@/lib/theory/progress';
import { toRoman } from '@/lib/theory/roman';
import { LessonBlocks } from '@/components/theory/LessonBlocks';
import { LessonOutline } from '@/components/theory/LessonOutline';
import styles from './page.module.css';

export default function LessonPage() {
    const t = useTranslations('Theory');
    const params = useParams<{ level: string; lesson: string }>();
    const found = getLesson(Number(params.level), params.lesson);
    const progress = useTheoryProgress();
    const [ready, setReady] = useState(false);

    if (!found) {
        return (
            <div className={styles.page}>
                <p className={styles.notFound}>{t('notFound')}</p>
                <Link href="/theory" className={styles.back}>← {t('backToMap')}</Link>
            </div>
        );
    }

    const { level, lesson, index } = found;
    const prev = level.lessons[index - 1];
    const next = level.lessons[index + 1];
    const completed = !!progress[lesson.id];

    return (
        <div className={styles.layout}>
            <article className={styles.page}>
                <nav className={styles.crumbs} aria-label={t('breadcrumb')}>
                    <Link href="/theory">{t('title')}</Link>
                    <span aria-hidden="true">›</span>
                    <span>{t('levelLabel', { roman: toRoman(level.number) })} · {level.title}</span>
                </nav>

                <header className={styles.header}>
                    <span className={styles.kicker}>
                        {t('lessonOf', { n: index + 1, total: level.lessons.length })} · {t('minutes', { n: lesson.minutes })}
                    </span>
                    <h1 className={styles.title}>{lesson.title}</h1>
                    <p className={styles.summary}>{lesson.summary}</p>
                </header>

                {/* key: a new lesson starts with fresh answers */}
                <LessonBlocks key={lesson.id} blocks={lesson.blocks} onReadyChange={setReady} />

                <footer className={styles.footer}>
                    <div className={styles.completeRow}>
                        {completed ? (
                            <span className={styles.done}>✓ {t('completed')}</span>
                        ) : (
                            <>
                                <button type="button" className={styles.complete} disabled={!ready} onClick={() => markLessonComplete(lesson.id)}>
                                    {t('complete')}
                                </button>
                                {!ready && <span className={styles.hint}>{t('completeHint')}</span>}
                            </>
                        )}
                    </div>

                    <div className={styles.nav}>
                        {prev ? (
                            <Link href={`/theory/${level.number}/${prev.id}`} className={styles.navLink}>
                                <span className={styles.navLabel}>← {t('prev')}</span>
                                <span className={styles.navTitle}>{prev.title}</span>
                            </Link>
                        ) : <span />}
                        {next ? (
                            <Link href={`/theory/${level.number}/${next.id}`} className={`${styles.navLink} ${styles.navNext}`}>
                                <span className={styles.navLabel}>{t('next')} →</span>
                                <span className={styles.navTitle}>{next.title}</span>
                            </Link>
                        ) : (
                            <Link href="/theory" className={`${styles.navLink} ${styles.navNext}`}>
                                <span className={styles.navLabel}>{t('backToMap')} →</span>
                                <span className={styles.navTitle}>{t('levelLabel', { roman: toRoman(level.number) })}</span>
                            </Link>
                        )}
                    </div>

                </footer>
            </article>

            <LessonOutline level={level} lesson={lesson} progress={progress} />
        </div>
    );
}
