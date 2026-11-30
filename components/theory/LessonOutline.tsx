"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import type { Lesson, Level } from '@/lib/theory/types';
import type { Progress } from '@/lib/theory/progress';
import { toRoman } from '@/lib/theory/roman';
import { lessonSections } from './LessonBlocks';
import styles from './LessonOutline.module.css';

/** The section being read: the last heading that has scrolled past the top band of the viewport. */
function useActiveSection(ids: string[]) {
    const [active, setActive] = useState<string | null>(ids[0] ?? null);

    useEffect(() => {
        let frame = 0;
        const update = () => {
            frame = 0;
            let current = ids[0] ?? null;
            for (const id of ids) {
                const el = document.getElementById(id);
                if (el && el.getBoundingClientRect().top <= 120) current = id;
            }
            // At the very bottom the last short section can never reach the band: mark it once the page ends.
            if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = ids[ids.length - 1] ?? current;
            setActive(current);
        };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        return () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
            if (frame) cancelAnimationFrame(frame);
        };
    }, [ids]);

    return active;
}

/** Side rail of a lesson on a wide screen: its sections, then the rest of the level with progress. */
export function LessonOutline({ level, lesson, progress }: { level: Level; lesson: Lesson; progress: Progress }) {
    const t = useTranslations('Theory');
    const sections = useMemo(() => lessonSections(lesson.blocks), [lesson]);
    const ids = useMemo(() => sections.map(s => s.id), [sections]);
    const active = useActiveSection(ids);
    const done = level.lessons.filter(l => progress[l.id]).length;

    return (
        <aside className={styles.rail}>
            {sections.length > 0 && (
                <nav className={styles.group} aria-label={t('inThisLesson')}>
                    <p className={styles.groupTitle}>{t('inThisLesson')}</p>
                    <ul className={styles.sections}>
                        {sections.map(s => (
                            <li key={s.id}>
                                <a href={`#${s.id}`} className={cx(styles.section, active === s.id && styles.sectionActive)}
                                    aria-current={active === s.id ? 'location' : undefined}>
                                    {s.text}
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}

            <nav className={styles.group} aria-label={level.title}>
                <p className={styles.groupTitle}>{t('levelLabel', { roman: toRoman(level.number) })} · {level.title}</p>
                <div className={styles.progressRow}>
                    <div className={styles.track}><div className={styles.fill} style={{ width: `${(done / level.lessons.length) * 100}%` }} /></div>
                    <span className={styles.progressText}>{t('lessonsCount', { done, total: level.lessons.length })}</span>
                </div>
                <ol className={styles.lessons}>
                    {level.lessons.map((l, i) => {
                        const current = l.id === lesson.id;
                        return (
                            <li key={l.id}>
                                <Link href={`/theory/${level.number}/${l.id}`} className={cx(styles.lesson, current && styles.lessonCurrent)}
                                    aria-current={current ? 'page' : undefined}>
                                    <span className={cx(styles.dot, progress[l.id] && styles.dotDone)} aria-hidden="true">
                                        {progress[l.id] ? '✓' : i + 1}
                                    </span>
                                    <span className={styles.lessonTitle}>{l.title}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ol>
            </nav>
        </aside>
    );
}
