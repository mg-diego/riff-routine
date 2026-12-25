"use client";

// Exercise history charts. They share the period and the time axis, one measure per chart
// (tempo, accuracy, minutes), so they read as small multiples instead of a dual-axis chart.

import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
    Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { DayPoint, TempoMetric, WeekPoint } from '@/lib/exerciseHistory';
import styles from './History.module.css';

const AXIS = { stroke: 'var(--faint)', fontSize: 11, tickLine: false } as const;
const GRID = <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />;

function useFormatters() {
    const locale = useLocale();
    return {
        tick: (t: number) => new Date(t).toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
        long: (t: number) => new Date(t).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
        num: (v: number, metric: TempoMetric) => v.toLocaleString(locale, { maximumFractionDigits: metric === 'nps' ? 1 : 0 }),
    };
}

/** The tooltip box: a title and label/value rows (values in text ink, never the series colour). */
function TooltipBox({ title, rows }: { title: string; rows: [string, ReactNode][] }) {
    return (
        <div className={styles.tooltip}>
            <p className={styles.tooltipTitle}>{title}</p>
            {rows.map(([label, value]) => (
                <div key={label} className={styles.tooltipRow}><span>{label}</span><strong>{value}</strong></div>
            ))}
        </div>
    );
}

interface TooltipArgs<T> { active?: boolean; payload?: readonly { payload?: T }[] }

// ── Tempo ────────────────────────────────────────────────────────────────

interface TempoRow { t: number; value: number; best: number | null; clean: number | null; minutes: number }

export function TempoChart({ points, domain, metric, target, cleanRuns, hint, plain }: {
    /** Every practised day (the record is carried from before the period). */
    points: DayPoint[];
    domain: [number, number];
    metric: TempoMetric;
    /** The BPM goal (BPM metric only). */
    target: number | null;
    /** Day → top clean goal run (BPM metric only). */
    cleanRuns: Map<number, number>;
    /** A line under the title. */
    hint?: ReactNode;
    /** Only the chart: the page around it already says what it is. */
    plain?: boolean;
}) {
    const t = useTranslations('ExerciseHistoryPage');
    const f = useFormatters();
    const unit = t(`units.${metric}`);

    const data: TempoRow[] = points
        .filter((p): p is DayPoint & { value: number } => p.value !== null && p.t >= domain[0] && p.t <= domain[1])
        .map(p => ({ t: p.t, value: p.value, best: p.best, clean: cleanRuns.get(p.t) ?? null, minutes: Math.round(p.minutes) }));
    const hasClean = data.some(d => d.clean !== null);
    const showTarget = metric === 'bpm' && !!target;

    const values = data.flatMap(d => [d.value, d.best ?? d.value, d.clean ?? d.value]).concat(showTarget ? [target!] : []);
    // Round bounds on a tidy step, so the ticks land on round tempos.
    const step = metric === 'nps' ? 1 : 10;
    const yMin = values.length ? Math.max(0, Math.floor((Math.min(...values) - step / 2) / step) * step) : 0;
    const yMax = values.length ? Math.ceil((Math.max(...values) + step / 2) / step) * step : step * 10;
    const tickStep = (yMax - yMin) / step > 8 ? step * Math.ceil((yMax - yMin) / step / 6) : step;
    const yTicks = Array.from({ length: Math.floor((yMax - yMin) / tickStep) + 1 }, (_, i) => yMin + i * tickStep);

    const renderTooltip = ({ active, payload }: TooltipArgs<TempoRow>) => {
        const row = active ? payload?.[0]?.payload : undefined;
        if (!row) return null;
        const rows: [string, ReactNode][] = [[t('chart.day'), `${f.num(row.value, metric)} ${unit}`]];
        if (row.best !== null) rows.push([t('chart.record'), `${f.num(row.best, metric)} ${unit}`]);
        if (row.clean !== null) rows.push([t('chart.cleanRun'), `${row.clean} BPM`]);
        rows.push([t('chart.minutes'), row.minutes]);
        return <TooltipBox title={f.long(row.t)} rows={rows} />;
    };

    return (
        <div className={plain ? undefined : styles.card}>
            {!plain && <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>{metric === 'nps' ? t('chart.speedTitle') : t('chart.tempoTitle')}</h2>
                <span className={styles.legend}>
                    <span className={styles.legendItem}><span className={styles.swatchLine} />{t('chart.day')}</span>
                    <span className={styles.legendItem}><span className={styles.swatchStep} />{t('chart.record')}</span>
                    {showTarget && <span className={styles.legendItem}><span className={styles.swatchGoal} />{t('chart.target')}</span>}
                    {hasClean && <span className={styles.legendItem}><span className={styles.swatchRing} />{t('chart.cleanRun')}</span>}
                </span>
            </div>}
            {hint && <p className={styles.cardHint}>{hint}</p>}
            {metric === 'nps' && <p className={styles.cardHint}>{t('chart.speedHint')}</p>}

            {data.length ? (
                <div className={styles.chart}>
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: -8 }}>
                            {GRID}
                            <XAxis dataKey="t" type="number" scale="time" domain={domain} tickFormatter={f.tick} minTickGap={32} tickMargin={8} {...AXIS} />
                            <YAxis domain={[yMin, yMax]} ticks={yTicks} allowDecimals={false} axisLine={false} width={44} {...AXIS} />
                            <Tooltip content={renderTooltip} cursor={{ stroke: 'var(--line-strong)' }} isAnimationActive={false} />
                            {showTarget && (
                                <ReferenceLine y={target!} stroke="var(--muted)" strokeDasharray="5 5" strokeWidth={1.5} ifOverflow="extendDomain" />
                            )}
                            <Line type="stepAfter" dataKey="best" stroke="var(--faint)" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} />
                            <Line type="monotone" dataKey="value" stroke="var(--gold)" strokeWidth={2}
                                dot={data.length <= 60 ? { r: 3, fill: 'var(--surface)', stroke: 'var(--gold)', strokeWidth: 2 } : false}
                                activeDot={{ r: 5, fill: 'var(--gold)', stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false} />
                            {hasClean && (
                                <Line dataKey="clean" stroke="none" connectNulls={false} isAnimationActive={false} activeDot={false}
                                    dot={{ r: 4, fill: 'var(--surface)', stroke: 'var(--text)', strokeWidth: 1.5 }} />
                            )}
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            ) : (
                <p className={styles.chartEmpty}>{t('chart.noTempo')}</p>
            )}
        </div>
    );
}

// ── Accuracy ─────────────────────────────────────────────────────────────

interface AccuracyRow { t: number; pct: number; passes: number }

export function AccuracyChart({ days, domain }: { days: AccuracyRow[]; domain: [number, number] }) {
    const t = useTranslations('ExerciseHistoryPage');
    const f = useFormatters();
    const data = days.filter(d => d.t >= domain[0] && d.t <= domain[1]);

    const renderTooltip = ({ active, payload }: TooltipArgs<AccuracyRow>) => {
        const row = active ? payload?.[0]?.payload : undefined;
        if (!row) return null;
        return <TooltipBox title={f.long(row.t)} rows={[[t('chart.accuracy'), `${row.pct} %`], [t('chart.passesLabel'), row.passes]]} />;
    };

    return (
        <div className={styles.card}>
            <h2 className={styles.cardTitle}>{t('chart.accuracyTitle')}</h2>
            <p className={styles.cardHint}>{t('chart.accuracyHint')}</p>
            {data.length ? (
                <div className={styles.chartSmall}>
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
                            {GRID}
                            <XAxis dataKey="t" type="number" scale="time" domain={domain} tickFormatter={f.tick} minTickGap={32} tickMargin={8} {...AXIS} />
                            <YAxis domain={[0, 100]} ticks={[0, 50, 100]} unit=" %" axisLine={false} width={56} {...AXIS} />
                            <Tooltip content={renderTooltip} cursor={{ stroke: 'var(--line-strong)' }} isAnimationActive={false} />
                            <Line type="monotone" dataKey="pct" stroke="var(--gold)" strokeWidth={2}
                                dot={data.length <= 60 ? { r: 3, fill: 'var(--surface)', stroke: 'var(--gold)', strokeWidth: 2 } : false}
                                activeDot={{ r: 5, fill: 'var(--gold)', stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false} />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            ) : (
                <p className={styles.chartEmpty}>{t('chart.noPasses')}</p>
            )}
        </div>
    );
}

// ── Minutes per week ─────────────────────────────────────────────────────

export function WeeklyMinutesChart({ weeks }: { weeks: WeekPoint[] }) {
    const t = useTranslations('ExerciseHistoryPage');
    const f = useFormatters();
    const total = weeks.reduce((a, w) => a + w.minutes, 0);

    const renderTooltip = ({ active, payload }: TooltipArgs<WeekPoint>) => {
        const row = active ? payload?.[0]?.payload : undefined;
        if (!row) return null;
        return <TooltipBox title={t('chart.weekOf', { date: f.tick(row.t) })} rows={[[t('chart.minutes'), row.minutes]]} />;
    };

    return (
        <div className={styles.card}>
            <h2 className={styles.cardTitle}>{t('chart.minutesTitle')}</h2>
            {total > 0 ? (
                <div className={styles.chartSmall}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={weeks} margin={{ top: 8, right: 12, bottom: 4, left: -8 }} barCategoryGap={2}>
                            {GRID}
                            <XAxis dataKey="t" tickFormatter={f.tick} minTickGap={32} tickMargin={8} {...AXIS} />
                            <YAxis allowDecimals={false} axisLine={false} width={44} {...AXIS} />
                            <Tooltip content={renderTooltip} cursor={{ fill: 'var(--surface2)' }} isAnimationActive={false} />
                            <Bar dataKey="minutes" fill="var(--gold)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            ) : (
                <p className={styles.chartEmpty}>{t('chart.noMinutes')}</p>
            )}
        </div>
    );
}
