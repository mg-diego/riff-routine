"use client";

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { isMissingTableError } from '@/lib/dbErrors';
import { cx } from '@/lib/cx';
import { Exercise } from '@/lib/types';
import {
    daysSince, DEFAULT_ROTATION_DURATION, fetchRotation, removeFromRotation, ROTATION_DURATIONS, rotationPracticeUrl,
    type RotationEntry,
} from '@/lib/rotation';
import { RotationPickerModal } from './RotationPickerModal';
import styles from './RotationTab.module.css';

const DURATION_KEY = 'riff-routine:rotation-duration';
/** From this many days without practice an item reads as "getting rusty". */
const STALE_DAYS = 14;

function loadDuration(): number {
    try {
        const v = Number(window.localStorage.getItem(DURATION_KEY));
        return ROTATION_DURATIONS.includes(v) ? v : DEFAULT_ROTATION_DURATION;
    } catch {
        return DEFAULT_ROTATION_DURATION;
    }
}

export function RotationTab() {
    const t = useTranslations('Rotation');
    const { formatExercise } = useTranslatedExercise();

    const [entries, setEntries] = useState<RotationEntry[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [showPicker, setShowPicker] = useState(false);
    const [removing, setRemoving] = useState<string | null>(null);
    // The tab only mounts after a click, so reading storage here never runs on the server.
    const [duration, setDuration] = useState<number>(loadDuration);

    const load = useCallback(async () => {
        try {
            setEntries(await fetchRotation());
            setError(null);
        } catch (e) {
            setEntries([]);
            setError(isMissingTableError(e) ? t('errors.missingTable') : t('errors.load'));
        }
    }, [t]);

    useEffect(() => { void load(); }, [load]);

    const pickDuration = (secs: number) => {
        setDuration(secs);
        try { window.localStorage.setItem(DURATION_KEY, String(secs)); } catch { /* per-browser convenience only */ }
    };

    const titleOf = (e: RotationEntry) =>
        e.exercise ? formatExercise(e.exercise as Exercise).title : t('list.deletedExercise');

    const practice = (e: RotationEntry) => {
        emitAppEvent(APP_EVENTS.PLAY_EXERCISE);
        window.location.href = rotationPracticeUrl(e.exercise_id, duration);
    };

    const remove = async (e: RotationEntry) => {
        setRemoving(e.id);
        try {
            await removeFromRotation(e.id);
            setEntries(prev => prev?.filter(x => x.id !== e.id) ?? null);
        } catch {
            setError(t('errors.remove'));
        } finally {
            setRemoving(null);
        }
    };

    const minutes = Math.round(duration / 60);
    const next = entries?.[0];

    const lastPlayed = (e: RotationEntry) => {
        if (!e.last_practiced_at) return { label: t('list.never'), stale: true };
        const days = daysSince(e.last_practiced_at);
        return { label: t('list.daysAgo', { count: days }), stale: days >= STALE_DAYS };
    };

    return (
        <div className={styles.root}>
            <div className={styles.toolbar}>
                <p className={styles.intro}>{t('list.intro')}</p>
                <div className={styles.toolbarActions}>
                    <div className={styles.segmented} role="radiogroup" aria-label={t('list.sessionLength')}>
                        {ROTATION_DURATIONS.map(s => (
                            <button key={s} type="button" role="radio" aria-checked={duration === s}
                                className={cx(styles.seg, duration === s && styles.segOn)} onClick={() => pickDuration(s)}>
                                {t('list.minutes', { count: Math.round(s / 60) })}
                            </button>
                        ))}
                    </div>
                    <button type="button" className={styles.secondaryBtn} onClick={() => setShowPicker(true)}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                        {t('list.add')}
                    </button>
                </div>
            </div>

            {error && <div className={`alert-error ${styles.error}`}>{error}</div>}

            {entries === null ? (
                <div className="loader-container"><span className="loader" /></div>
            ) : entries.length === 0 ? (
                <div className="empty-state">
                    <p className={styles.emptyTitle}>{t('list.emptyTitle')}</p>
                    <p className={styles.emptyText}>{t('list.emptyText')}</p>
                    <button type="button" className={styles.primaryBtn} onClick={() => setShowPicker(true)}>{t('list.addFirst')}</button>
                </div>
            ) : (<>
                {next && (
                    <div className={styles.next}>
                        <div className={styles.nextInfo}>
                            <span className={styles.kicker}>{t('list.nextUp')}</span>
                            <span className={styles.nextTitle}>{titleOf(next)}</span>
                            <span className={styles.meta}>{lastPlayed(next).label}</span>
                        </div>
                        <button type="button" className={styles.primaryBtn} onClick={() => practice(next)}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z" /></svg>
                            {t('list.practiceFor', { count: minutes })}
                        </button>
                    </div>
                )}

                <div className={styles.list}>
                    {entries.map(e => {
                        const played = lastPlayed(e);
                        return (
                            <div key={e.id} className={styles.item}>
                                <div className={styles.main}>
                                    <div className={styles.title}>{titleOf(e)}</div>
                                    {e.exercise?.technique && <div className={styles.meta}>{e.exercise.technique}</div>}
                                </div>
                                <div className={styles.when}>
                                    <span className={cx(styles.whenLabel, played.stale && styles.stale)}>{played.label}</span>
                                    {e.last_bpm ? <span className={styles.meta}>{t('list.lastBpm', { bpm: e.last_bpm })}</span> : null}
                                </div>
                                <div className={styles.actions}>
                                    <button type="button" className={styles.playBtn} onClick={() => practice(e)}>
                                        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z" /></svg>
                                        {t('list.minutes', { count: minutes })}
                                    </button>
                                    <button type="button" className={styles.removeBtn} onClick={() => remove(e)}
                                        disabled={removing === e.id} title={t('list.remove')} aria-label={t('list.remove')}>
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </>)}

            {showPicker && (
                <RotationPickerModal
                    excludeExerciseIds={entries?.map(e => e.exercise_id) ?? []}
                    onClose={() => setShowPicker(false)}
                    onAdded={() => { setShowPicker(false); void load(); }}
                />
            )}
        </div>
    );
}
