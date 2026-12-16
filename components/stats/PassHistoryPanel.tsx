"use client";

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { isMissingTableError } from '@/lib/dbErrors';
import {
    deletePass, fetchPasses, isWholePass, passDays, playedBpm, recentAccuracy, stubbornBars, tempoLadder, type PassRow,
} from '@/lib/passHistory';
import { TablePagination } from '@/components/ui/TablePagination';
import { DeleteConfirmModal } from '@/components/ui/DeleteConfirmModal';
import styles from './PassHistoryPanel.module.css';

const PAGE_SIZE = 10;

/**
 * Exercise history → "Accuracy": every evaluated pass (rhythm_passes): accuracy day by
 * day next to the tempo, tempo by tempo, the bars that keep failing and the passes.
 * The day-by-day chart, the best and the ladder use whole passes (a section played on its
 * own is in the list and the bars, not in the exercise's accuracy).
 */
export function PassHistoryPanel({ exerciseId }: { exerciseId: string }) {
    const t = useTranslations('PassHistory');
    const tr = useTranslations('LineInput');
    const locale = useLocale();
    const [passes, setPasses] = useState<PassRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [missing, setMissing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [toDelete, setToDelete] = useState<PassRow | null>(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        let alive = true;
        fetchPasses(exerciseId)
            .then(rows => { if (alive) setPasses(rows); })
            .catch(err => {
                if (!alive) return;
                if (isMissingTableError(err)) setMissing(true);
                else setError(err instanceof Error ? err.message : String(err));
            })
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, [exerciseId]);

    // Whole passes when there are any (an exercise practised only in sections still shows them).
    const whole = useMemo(() => {
        const w = passes.filter(isWholePass);
        return w.length ? w : passes;
    }, [passes]);
    const days = useMemo(() => passDays(whole), [whole]);
    const ladder = useMemo(() => tempoLadder(whole), [whole]);
    const stubborn = useMemo(() => stubbornBars(passes), [passes]);

    const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
    // A local YYYY-MM-DD day, at noon so no time zone moves it.
    const fmtDay = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00`).toLocaleDateString(locale, opts);
    const fmtDateTime = (iso: string) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

    const sourceLabel = (p: PassRow) => {
        const source = p.source === 'pattern' ? t('source.pattern', { count: p.per_beat ?? 0 })
            : p.source === 'score' ? t('source.score') : t('source.grid');
        if (p.bar_from == null || p.bar_to == null) return source;
        if (p.section_name) return t('source.named', { source, name: p.section_name });
        return p.bar_from === p.bar_to
            ? t('source.sectionOne', { source, bar: p.bar_from + 1 })
            : t('source.section', { source, from: p.bar_from + 1, to: p.bar_to + 1 });
    };
    const tempoLabel = (p: PassRow) => {
        const bpm = playedBpm(p);
        if (bpm === null) return t('tempoTrainer', { bpm: p.bpm });
        return p.speed_pct !== 100 ? t('tempoSpeed', { bpm, base: p.bpm, pct: p.speed_pct }) : t('tempo', { bpm });
    };

    const remove = async (id: string) => {
        setDeleting(true);
        try {
            await deletePass(id);
            setPasses(prev => prev.filter(p => p.id !== id));
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        } finally {
            setDeleting(false);
            setToDelete(null);
        }
    };

    if (loading) return <div className="loader-container"><span className="loader" /></div>;
    if (missing) return <div className={styles.notice}>{t('missingMigration')}</div>;

    if (!passes.length) {
        return (
            <div className="empty-state">
                <p className={styles.emptyTitle}>{t('empty.title')}</p>
                <p className={styles.emptyText}>{t('empty.description')}</p>
            </div>
        );
    }

    const best = Math.max(...whole.map(p => p.pct));
    const recent = recentAccuracy(whole) ?? 0;
    const clean = passes.filter(p => p.clean).length;
    const chartData = days.map((d, i) => ({
        i, form: d.form, best: d.best, bpm: d.bpm, passes: d.passes,
        date: fmtDay(d.day, { weekday: 'short', day: 'numeric', month: 'short' }), label: fmtDay(d.day, { day: 'numeric', month: 'short' }),
    }));
    const totalPages = Math.ceil(passes.length / PAGE_SIZE);
    const pageRows = passes.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    return (
        <div className={styles.stack}>
            {error && <div className="alert-error">{error}</div>}

            <div className={styles.kpis}>
                <div className={styles.kpi}><span className={styles.kpiLabel}>{t('kpi.passes')}</span><p className={styles.kpiValue}>{passes.length}</p></div>
                <div className={styles.kpi}><span className={styles.kpiLabel}>{t('kpi.best')}</span><p className={styles.kpiValue}>{best} %</p></div>
                <div className={styles.kpi} title={t('kpi.recentHint')}><span className={styles.kpiLabel}>{t('kpi.recent')}</span><p className={styles.kpiValue}>{recent} %</p></div>
                <div className={styles.kpi}><span className={styles.kpiLabel}>{t('kpi.clean')}</span><p className={styles.kpiValue}>{clean}</p></div>
            </div>

            <div className={styles.card}>
                <div className={styles.cardHead}>
                    <h2 className={styles.cardTitle}>{t('chart.title')}</h2>
                    <span className={styles.legend}>
                        <span className={styles.legendItem}><span className={styles.swatchGold} />{t('chart.form')}</span>
                        <span className={styles.legendItem}><span className={styles.swatchGoldFaint} />{t('chart.best')}</span>
                        <span className={styles.legendItem}><span className={styles.swatchMuted} />{t('chart.tempo')}</span>
                    </span>
                </div>
                <p className={styles.cardHint}>{t('chart.hint')}</p>
                <div className={styles.chart}>
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: -8 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                            <XAxis dataKey="i" tickFormatter={i => chartData[i]?.label ?? ''} stroke="var(--muted)" fontSize={11} tickMargin={8} minTickGap={24} />
                            <YAxis yAxisId="pct" domain={[0, 100]} stroke="var(--muted)" fontSize={11} axisLine={false} tickLine={false} unit=" %" width={52} />
                            <YAxis yAxisId="bpm" orientation="right" domain={['dataMin - 10', 'dataMax + 10']} stroke="var(--faint)" fontSize={11} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
                            <Tooltip
                                labelFormatter={i => {
                                    const d = chartData[Number(i)];
                                    return d ? `${d.date} · ${t('chart.passes', { count: d.passes })}` : '';
                                }}
                                formatter={(value, name) => (name === 'form' ? [`${value} %`, t('chart.form')]
                                    : name === 'best' ? [`${value} %`, t('chart.best')]
                                    : [`${value} BPM`, t('chart.tempo')])}
                                contentStyle={{ background: 'var(--surface2)', border: '1px solid var(--line-strong)', borderRadius: 8, color: 'var(--text)' }}
                            />
                            <Line yAxisId="bpm" type="stepAfter" dataKey="bpm" stroke="var(--faint)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} connectNulls isAnimationActive={false} />
                            <Line yAxisId="pct" type="monotone" dataKey="best" stroke="var(--gold)" strokeOpacity={0.4} strokeWidth={1.5}
                                dot={{ fill: 'var(--gold)', fillOpacity: 0.4, stroke: 'none', r: 2.5 }} activeDot={{ r: 4, fill: 'var(--gold)' }} isAnimationActive={false} />
                            <Line yAxisId="pct" type="monotone" dataKey="form" stroke="var(--gold)" strokeWidth={2.5}
                                dot={{ fill: 'var(--surface)', stroke: 'var(--gold)', strokeWidth: 2, r: 3 }} activeDot={{ r: 5, fill: 'var(--gold)' }} isAnimationActive={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className={styles.columns}>
                {ladder.length > 0 && (
                    <div className={styles.card}>
                        <h2 className={styles.cardTitle}>{t('ladder.title')}</h2>
                        <p className={styles.cardHint}>{t('ladder.hint')}</p>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>{t('ladder.bpm')}</th><th>{t('ladder.passes')}</th><th>{t('ladder.best')}</th>
                                    <th>{t('ladder.recent')}</th><th>{t('ladder.last')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ladder.map(s => (
                                    <tr key={s.bpm}>
                                        <td className={styles.num}>{s.bpm}</td>
                                        <td className={styles.num}>{s.passes}{s.clean > 0 && <span className={styles.dim}> · {t('ladder.cleanCount', { count: s.clean })}</span>}</td>
                                        <td className={styles.num}>{s.best} %</td>
                                        <td className={styles.num}><span className={styles.bar}><span className={styles.barFill} style={{ width: `${s.recent}%` }} /></span>{s.recent} %</td>
                                        <td className={styles.dim}>{fmtDate(s.lastAt)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className={styles.card}>
                    <h2 className={styles.cardTitle}>{t('bars.title')}</h2>
                    {stubborn.length ? (<>
                        <p className={styles.cardHint}>{t('bars.hint')}</p>
                        <ul className={styles.barList}>
                            {stubborn.slice(0, 8).map(b => (
                                <li key={b.bar} className={styles.barItem}>
                                    <span className={styles.barName}>{t('bars.bar', { n: b.bar + 1 })}</span>
                                    <span className={styles.barPct}>{t('bars.avg', { pct: b.avgPct })}</span>
                                    <span className={styles.dim}>{t('bars.weakIn', { weak: b.weakIn, played: b.playedIn })}</span>
                                </li>
                            ))}
                        </ul>
                    </>) : (
                        <p className={styles.cardHint}>
                            {passes.some(p => p.source === 'score') ? t('bars.none') : t('bars.noScore')}
                        </p>
                    )}
                </div>
            </div>

            <div className={styles.card}>
                <h2 className={styles.cardTitle}>{t('list.title')}</h2>
                <div className={styles.tableWrap}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>{t('list.date')}</th><th>{t('list.tempo')}</th><th>{t('list.against')}</th>
                                <th>{t('list.strictness')}</th><th>{t('list.pct')}</th><th>{t('list.detail')}</th><th aria-label={t('list.actions')} />
                            </tr>
                        </thead>
                        <tbody>
                            {pageRows.map(p => (
                                <tr key={p.id}>
                                    <td className={styles.dim}>{fmtDateTime(p.created_at)}</td>
                                    <td>{tempoLabel(p)}</td>
                                    <td>{sourceLabel(p)}</td>
                                    <td>{tr(`strict.${p.strictness}`)}</td>
                                    <td className={styles.num}>
                                        <strong className={styles.pct}>{p.pct} %</strong>
                                        {p.clean && <span className={styles.cleanTag}>{t('list.clean')}</span>}
                                    </td>
                                    <td className={styles.dim}>
                                        {t('list.detailText', { hit: p.hit, off: p.early + p.late, missed: p.missed, wrong: p.wrong, extra: p.extra })}
                                    </td>
                                    <td>
                                        <button type="button" className={styles.delete} onClick={() => setToDelete(p)} aria-label={t('delete')} title={t('delete')}>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /></svg>
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {totalPages > 1 && (
                    <TablePagination currentPage={page} totalPages={totalPages} onPageChange={setPage}
                        labels={{ page: t('list.page'), of: t('list.of'), prev: t('list.prev'), next: t('list.next') }} />
                )}
            </div>

            {toDelete && (
                <DeleteConfirmModal
                    title={t('deleteTitle')}
                    itemName={`${fmtDateTime(toDelete.created_at)} · ${toDelete.pct} %`}
                    warningMessage={t('deleteWarning')}
                    isDeleting={deleting}
                    onConfirm={() => void remove(toDelete.id)}
                    onCancel={() => setToDelete(null)}
                />
            )}
        </div>
    );
}
