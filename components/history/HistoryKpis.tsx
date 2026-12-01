"use client";

import { useLocale, useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { formatKpiTime } from '@/lib/utils';
import {
    bestValue, currentValue, daysSince, goalEta, weeklyTrend, type DayPoint, type HistoryLog, type TempoMetric,
} from '@/lib/exerciseHistory';
import styles from './History.module.css';

/** The speed tool's best evaluated clean pass, in notes per second. */
export interface BestClean { nps: number; bpm: number; perBeat: number }

interface Props {
    logs: HistoryLog[];
    points: DayPoint[];
    /** Null: the exercise is practised without a tempo (minutes only). */
    metric: TempoMetric | null;
    target: number | null;
    bestClean: BestClean | null;
    /** Label of a notes-per-beat value ("Sixteenth notes"). */
    subLabel: (perBeat: number) => string;
}

export function HistoryKpis({ logs, points, metric, target, bestClean, subLabel }: Props) {
    const t = useTranslations('ExerciseHistoryPage');
    const locale = useLocale();
    const num = (v: number) => v.toLocaleString(locale, { maximumFractionDigits: metric === 'nps' ? 1 : 0 });
    const unit = metric ? t(`units.${metric}`) : '';

    const totalSeconds = logs.reduce((a, l) => a + (l.duration_seconds ?? 0), 0);
    const lastAt = logs.reduce<string | null>((a, l) => (!a || l.created_at > a ? l.created_at : a), null);
    const since = lastAt ? daysSince(lastAt) : null;
    const lastLabel = since === null ? '—' : since === 0 ? t('kpi.today') : since === 1 ? t('kpi.yesterday') : t('kpi.daysAgo', { count: since });

    const current = metric ? currentValue(points) : null;
    const best = metric ? bestValue(points) : null;
    const trend = metric ? weeklyTrend(points) : null;
    const goal = metric === 'bpm' ? target : null;
    const eta = goalEta(current, trend, goal);
    const goalPct = goal && current !== null ? Math.min(100, Math.round((current / goal) * 100)) : null;

    const lastKpi = (
        <div className={styles.kpi}>
            <span className={styles.kpiLabel}>{t('kpi.last')}</span>
            <p className={styles.kpiValue}>{lastLabel}</p>
            {lastAt && <p className={styles.kpiSub}>{new Date(lastAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}</p>}
        </div>
    );
    const timeKpi = (
        <div className={styles.kpi}>
            <span className={styles.kpiLabel}>{t('kpi.time')}</span>
            <p className={styles.kpiValue}>{formatKpiTime(totalSeconds, t('table.min'))}</p>
            <p className={styles.kpiSub}>
                {t('kpi.logs', { count: logs.length })}
                {logs.length > 0 && <> · {t('kpi.avgLog', { minutes: Math.round(totalSeconds / 60 / logs.length) })}</>}
            </p>
        </div>
    );

    if (!metric) return <div className={styles.kpis}>{timeKpi}{lastKpi}</div>;

    return (
        <div className={styles.kpis}>
            <div className={styles.kpi} title={t('kpi.currentHint')}>
                <span className={styles.kpiLabel}>{t('kpi.current')}</span>
                <p className={cx(styles.kpiValue, styles.kpiValueData)}>
                    {current !== null ? num(current) : '—'}<span className={styles.kpiUnit}>{unit}</span>
                </p>
                <p className={styles.kpiSub}>{best !== null ? t('kpi.record', { value: `${num(best)} ${unit}` }) : t('kpi.noTempo')}</p>
            </div>

            {metric === 'bpm' ? (
                <div className={styles.kpi}>
                    <span className={styles.kpiLabel}>{t('kpi.goal')}</span>
                    {goal ? (<>
                        <p className={styles.kpiValue}>{goalPct ?? 0}%<span className={styles.kpiUnit}>{t('kpi.ofTarget', { target: goal })}</span></p>
                        <div className={styles.progress}><div className={styles.progressFill} style={{ width: `${goalPct ?? 0}%` }} /></div>
                    </>) : (
                        <p className={styles.kpiSub}>{t('kpi.noGoal')}</p>
                    )}
                </div>
            ) : (
                <div className={styles.kpi} title={t('kpi.bestCleanHint')}>
                    <span className={styles.kpiLabel}>{t('kpi.bestClean')}</span>
                    {bestClean ? (<>
                        <p className={cx(styles.kpiValue, styles.kpiValueData)}>{num(bestClean.nps)}<span className={styles.kpiUnit}>{unit}</span></p>
                        <p className={styles.kpiSub}>{t('kpi.bestCleanDetail', { bpm: bestClean.bpm, sub: subLabel(bestClean.perBeat) })}</p>
                    </>) : (
                        <p className={styles.kpiSub}>{t('kpi.bestCleanNone')}</p>
                    )}
                </div>
            )}

            <div className={styles.kpi} title={t('kpi.trendHint')}>
                <span className={styles.kpiLabel}>{t('kpi.trend')}</span>
                <p className={styles.kpiValue}>
                    {trend !== null ? `${trend > 0 ? '+' : ''}${trend.toLocaleString(locale, { maximumFractionDigits: 1 })}` : '—'}
                    {trend !== null && <span className={styles.kpiUnit}>{t('kpi.perWeek', { unit })}</span>}
                </p>
                <p className={styles.kpiSub}>
                    {trend === null ? t('kpi.trendNone')
                        : eta === 'reached' ? t('kpi.etaReached')
                        : eta ? t('kpi.eta', { date: eta.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) })
                        : goal ? t('kpi.etaNone') : t('kpi.trendWindow')}
                </p>
            </div>

            {lastKpi}
            {timeKpi}
        </div>
    );
}
