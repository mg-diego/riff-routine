"use client";

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { EditButton } from '@/components/ui/EditButton';
import { DeleteButton } from '@/components/ui/DeleteButton';
import { TablePagination } from '@/components/ui/TablePagination';
import { cx } from '@/lib/cx';
import { formatClock } from '@/lib/utils';
import { groupByDay, notesPerSecond, type HistoryLog } from '@/lib/exerciseHistory';
import styles from './History.module.css';

const DAYS_PER_PAGE = 10;

/** Where a log came from: a routine (its name), a single practice, or typed in by hand. */
export type LogOrigin = { kind: 'routine'; name: string } | { kind: 'single' } | { kind: 'manual' };

interface Props {
    logs: HistoryLog[];
    origins: Map<string, LogOrigin>;
    showTempo: boolean;
    subLabel: (perBeat: number) => string;
    onEdit: (log: HistoryLog) => void;
    onDelete: (log: HistoryLog) => void;
}

export function LogDayList({ logs, origins, showTempo, subLabel, onEdit, onDelete }: Props) {
    const t = useTranslations('ExerciseHistoryPage');
    const locale = useLocale();
    const [newestFirst, setNewestFirst] = useState(true);
    const [page, setPage] = useState(1);

    const days = useMemo(() => {
        const sorted = [...logs].sort((a, b) => (newestFirst ? b.created_at.localeCompare(a.created_at) : a.created_at.localeCompare(b.created_at)));
        return groupByDay(sorted);
    }, [logs, newestFirst]);
    const totalPages = Math.max(1, Math.ceil(days.length / DAYS_PER_PAGE));
    const current = Math.min(page, totalPages);
    const pageDays = days.slice((current - 1) * DAYS_PER_PAGE, current * DAYS_PER_PAGE);

    const originLabel = (log: HistoryLog) => {
        if (!log.session_id) return t('list.manual');
        const o = origins.get(log.session_id);
        return o?.kind === 'routine' ? t('list.routine', { name: o.name }) : t('list.single');
    };

    const tempo = (log: HistoryLog) => {
        if (!log.bpm_used) return <span className={styles.logEmpty}>—</span>;
        const detail = log.per_beat
            ? `${subLabel(log.per_beat)} · ${notesPerSecond(log.bpm_used, log.per_beat).toLocaleString(locale)} ${t('units.nps')}`
            : log.rhythm_level ? t('list.level', { level: log.rhythm_level }) : null;
        return <>{log.bpm_used} BPM{detail && <span className={styles.logTempoDetail}>{detail}</span>}</>;
    };

    const sortButton = (value: boolean, label: string) => (
        <button type="button" className={cx(styles.segment, newestFirst === value && styles.segmentActive)}
            aria-pressed={newestFirst === value} onClick={() => { setNewestFirst(value); setPage(1); }}>
            {label}
        </button>
    );

    return (
        <div className={styles.listCard}>
            <div className={styles.listHead}>
                <h2 className={styles.cardTitle}>{t('list.title', { count: logs.length })}</h2>
                <div className={styles.segmented}>
                    {sortButton(true, t('list.newest'))}
                    {sortButton(false, t('list.oldest'))}
                </div>
            </div>

            {pageDays.map(day => (
                <section key={day.key} className={styles.day}>
                    <div className={styles.dayHead}>
                        <h3 className={styles.dayDate}>
                            {new Date(day.t).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                        </h3>
                        <span className={styles.dayTotal}>{t('list.dayTotal', { minutes: Math.round(day.minutes) })}</span>
                    </div>
                    {day.logs.map(log => (
                        <div key={log.id} className={styles.logRow}>
                            <span className={styles.logTime}>
                                {new Date(log.created_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span className={showTempo ? styles.logTempo : styles.logEmpty}>{showTempo ? tempo(log) : ''}</span>
                            <span className={styles.logDuration}>{formatClock(log.duration_seconds ?? 0)}</span>
                            <span className={styles.logOrigin} title={originLabel(log)}>{originLabel(log)}</span>
                            <span className={styles.logActions}>
                                <EditButton onClick={() => onEdit(log)} />
                                <DeleteButton onClick={() => onDelete(log)} />
                            </span>
                        </div>
                    ))}
                </section>
            ))}

            {totalPages > 1 && (
                <div className={styles.listFoot}>
                    <TablePagination
                        currentPage={current}
                        totalPages={totalPages}
                        onPageChange={setPage}
                        labels={{ page: t('table.page'), of: t('table.of'), prev: t('table.prev'), next: t('table.next') }}
                    />
                </div>
            )}
        </div>
    );
}
