"use client";

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { LEVELS } from '@/lib/theory';
import { useTheoryProgress } from '@/lib/theory/progress';
import { toRoman } from '@/lib/theory/roman';
import styles from './page.module.css';

export default function TheoryMapPage() {
    const t = useTranslations('Theory');
    const locale = useLocale();
    const progress = useTheoryProgress();

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <h1 className="page-title">{t('title')}</h1>
                <p className="page-subtitle">{t('subtitle')}</p>
                {locale !== 'es' && <p className={styles.langNote}>{t('spanishOnly')}</p>}
            </header>

            <ol className={styles.path}>
                {LEVELS.map(level => {
                    const available = level.lessons.length > 0;
                    const done = level.lessons.filter(l => progress[l.id]).length;
                    const complete = available && done === level.lessons.length;
                    const next = level.lessons.find(l => !progress[l.id]) ?? level.lessons[0];
                    return (
                        <li key={level.number} className={cx(styles.level, !available && styles.levelLocked, complete && styles.levelDone)}>
                            <div className={styles.badge} aria-hidden="true">{toRoman(level.number)}</div>
                            <div className={styles.levelBody}>
                                <div className={styles.levelHead}>
                                    <div>
                                        <span className={styles.kicker}>{t('levelLabel', { roman: toRoman(level.number) })}</span>
                                        <h2 className={styles.levelTitle}>{level.title}</h2>
                                    </div>
                                    {available ? (
                                        <Link href={`/theory/${level.number}/${next.id}`} className={styles.levelCta}>
                                            {complete ? t('review') : done > 0 ? t('continue') : t('start')}
                                        </Link>
                                    ) : (
                                        <span className={styles.soon}>{t('upcoming')}</span>
                                    )}
                                </div>

                                {level.summary && <p className={styles.levelSummary}>{level.summary}</p>}

                                {available ? (
                                    <>
                                        <div className={styles.progressRow}>
                                            <div className={styles.track}><div className={styles.fill} style={{ width: `${(done / level.lessons.length) * 100}%` }} /></div>
                                            <span className={styles.progressText}>{t('lessonsCount', { done, total: level.lessons.length })}</span>
                                        </div>
                                        <ul className={styles.lessons}>
                                            {level.lessons.map((lesson, i) => (
                                                <li key={lesson.id}>
                                                    <Link href={`/theory/${level.number}/${lesson.id}`} className={styles.lesson}>
                                                        <span className={cx(styles.lessonDot, progress[lesson.id] && styles.lessonDotDone)} aria-hidden="true">
                                                            {progress[lesson.id] ? '✓' : i + 1}
                                                        </span>
                                                        <span className={styles.lessonTitle}>{lesson.title}</span>
                                                        <span className={styles.lessonMeta}>{t('minutes', { n: lesson.minutes })}</span>
                                                    </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                ) : level.topics.length > 0 && (
                                    <div className={styles.topics}>
                                        {level.topics.map(topic => <span key={topic} className={styles.topic}>{topic}</span>)}
                                    </div>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ol>

        </div>
    );
}
