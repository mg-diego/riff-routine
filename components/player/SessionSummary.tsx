"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { goalBpm } from '@/lib/bpmGoal';
import { supabase } from '@/lib/supabase';
import { formatClock } from '@/lib/utils';
import { MIN_DAY_SECONDS } from '@/lib/practiceDay';
import type { PracticeOrigin } from '@/lib/practiceOrigin';
import { cx } from '@/lib/cx';
import styles from './SessionSummary.module.css';

/** BPM added by "next time, try…": a step small enough to stay clean. */
const NEXT_STEP_BPM = 5;

export interface SessionSummaryData {
    sessionId: string;
    /** Seconds practised, as saved. */
    seconds: number;
    routineName: string | null;
    /** What could be practised; only what was saved in the session shows. */
    exercises: {
        id: string;
        title: string;
        /** Tools log a tempo of another kind (notes per beat, pattern level): not compared here. */
        isTool: boolean;
        /** The number kept on the routine item: only used without a goal in the library (lib/bpmGoal). */
        routineBpm: number | null;
    }[];
    origin: PracticeOrigin;
}

interface Row {
    id: string;
    title: string;
    seconds: number;
    bpm: number | null;
    previousBpm: number | null;
    goalBpm: number | null;
}

/** What was saved in the session, next to each exercise's previous tempo and its goal. */
async function loadRows({ sessionId, exercises }: SessionSummaryData): Promise<Row[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    const { data: logs, error } = await supabase.from('practice_logs')
        .select('exercise_id, bpm_used, duration_seconds').eq('session_id', sessionId).eq('user_id', user.id);
    if (error) throw error;
    const saved = new Map((logs ?? []).map(l => [l.exercise_id as string, l]));
    const ids = [...saved.keys()];
    if (!ids.length) return [];

    const [earlier, goals] = await Promise.all([
        supabase.from('practice_logs').select('exercise_id, bpm_used, session_id')
            .eq('user_id', user.id).in('exercise_id', ids).not('bpm_used', 'is', null)
            .order('created_at', { ascending: false }).limit(200),
        supabase.from('library_exercises').select('id, bpm_goal').in('id', ids),
    ]);
    const previous = new Map<string, number>();
    (earlier.data ?? []).forEach(l => {
        if (l.session_id !== sessionId && !previous.has(l.exercise_id)) previous.set(l.exercise_id, l.bpm_used);
    });
    const goalOf = new Map((goals.data ?? []).map(g => [g.id as string, g.bpm_goal as number | null]));

    return exercises.filter(ex => saved.has(ex.id)).map(ex => {
        const log = saved.get(ex.id)!;
        return {
            id: ex.id,
            title: ex.title,
            seconds: log.duration_seconds ?? 0,
            bpm: log.bpm_used ?? null,
            previousBpm: ex.isTool ? null : previous.get(ex.id) ?? null,
            goalBpm: ex.isTool ? null : goalBpm({ exercise: goalOf.get(ex.id), routine: ex.routineBpm }),
        };
    });
}

/**
 * After "Finish": how long it was, the tempo against last time and the goal, one thing to try next
 * and the way back to the screen the player was opened from. It takes the player's place.
 */
export function SessionSummary({ data, onKeepPractising }: { data: SessionSummaryData; onKeepPractising: () => void }) {
    const t = useTranslations('SessionSummary');
    const router = useRouter();
    const [rows, setRows] = useState<Row[]>([]);
    const [loading, setLoading] = useState(true);
    const headingRef = useRef<HTMLHeadingElement>(null);

    useEffect(() => { headingRef.current?.focus(); }, []);
    useEffect(() => {
        let alive = true;
        loadRows(data)
            // The session is already saved: without the comparison the time still shows.
            .catch(err => { console.error('Error loading the session summary:', err); return [] as Row[]; })
            .then(found => { if (alive) { setRows(found); setLoading(false); } });
        return () => { alive = false; };
    }, [data]);

    const single = data.routineName === null;
    const title = single ? data.exercises[0]?.title : data.routineName;

    const belowGoal = rows.find(r => r.bpm && r.goalBpm && r.bpm < r.goalBpm);
    const reached = rows.find(r => r.bpm && r.goalBpm && r.bpm >= r.goalBpm);
    const nextStep = belowGoal
        ? t('next.faster', { title: belowGoal.title, bpm: Math.min(belowGoal.goalBpm!, belowGoal.bpm! + NEXT_STEP_BPM) })
        : reached ? t('next.reached', { title: reached.title, bpm: reached.goalBpm! })
            : single && rows[0]?.bpm && !data.exercises[0]?.isTool ? t('next.setGoal')
                : null;

    return (
        <section className={styles.summary} aria-labelledby="session-summary-title">
            <header>
                <h2 id="session-summary-title" ref={headingRef} tabIndex={-1} className={styles.heading}>{t('title')}</h2>
                {title && <p className={styles.subtitle}>{title}</p>}
            </header>

            <p className={styles.time}>
                <span className={styles.timeValue}>{formatClock(data.seconds)}</span>
                <span className={styles.timeLabel}>{t('practised')}</span>
            </p>

            {loading ? <p className={styles.muted}>{t('loading')}</p> : rows.some(r => r.bpm || !single) && (
                <ul className={styles.rows}>
                    {rows.map(row => {
                        const diff = row.bpm && row.previousBpm ? row.bpm - row.previousBpm : null;
                        const pct = row.bpm && row.goalBpm ? Math.min(100, Math.round((row.bpm / row.goalBpm) * 100)) : null;
                        return (
                            <li key={row.id} className={styles.row}>
                                {!single && (
                                    <div className={styles.rowHead}>
                                        <span className={styles.rowTitle}>{row.title}</span>
                                        <span className={styles.rowTime}>{formatClock(row.seconds)}</span>
                                    </div>
                                )}
                                {row.bpm && (
                                    <p className={styles.tempo}>
                                        <strong className={styles.bpm}>{row.bpm} BPM</strong>
                                        {diff !== null && (
                                            <span className={cx(styles.muted, diff > 0 && styles.up)}>
                                                {diff === 0 ? t('tempo.same') : diff > 0 ? t('tempo.up', { diff }) : t('tempo.down', { diff: -diff })}
                                            </span>
                                        )}
                                    </p>
                                )}
                                {pct !== null && (
                                    <div className={styles.goal}>
                                        <div className={styles.track} aria-hidden><div className={styles.fill} style={{ width: `${pct}%` }} /></div>
                                        <span className={styles.muted}>{t('goal', { pct, bpm: row.goalBpm! })}</span>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            {nextStep && (
                <div className={styles.next}>
                    <p className={styles.nextLabel}>{t('next.label')}</p>
                    <p className={styles.nextText}>{nextStep}</p>
                </div>
            )}
            {data.seconds < MIN_DAY_SECONDS && (
                <p className={styles.muted}>{t('shortNote', { minutes: MIN_DAY_SECONDS / 60 })}</p>
            )}

            <div className={styles.actions}>
                <button type="button" className={styles.primary} onClick={() => router.push(data.origin.path)}>
                    {t(`back.${data.origin.name}`)}
                </button>
                <button type="button" className={styles.secondary} onClick={onKeepPractising}>{t('keepPractising')}</button>
            </div>
        </section>
    );
}
