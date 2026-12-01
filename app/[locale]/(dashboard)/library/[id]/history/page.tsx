"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { cx } from '@/lib/cx';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { fetchExerciseForUser } from '@/lib/library';
import { isTempoTool } from '@/lib/practiceModes';
import { isMissingColumnError, isMissingTableError } from '@/lib/dbErrors';
import { fetchPasses, playedBpm, type PassRow } from '@/lib/passHistory';
import { insertPracticeLog, updatePracticeLog } from '@/lib/practiceLogs';
import { findSubdivision } from '@/lib/speedLicks';
import {
    HISTORY_RANGES, dailyAccuracy, dailyCleanRuns, dailyPoints, notesPerSecond, rangeStart, startOfDay, weeklyMinutes,
    type HistoryLog, type HistoryRange, type TempoMetric,
} from '@/lib/exerciseHistory';
import type { Exercise, PracticeLogDetail } from '@/lib/types';
import { PassHistoryPanel } from '@/components/stats/PassHistoryPanel';
import { ConsistencyHeatmap } from '@/components/stats/ConsistencyHeatmap';
import { DeleteConfirmModal } from '@/components/ui/DeleteConfirmModal';
import { HistoryKpis, type BestClean } from '@/components/history/HistoryKpis';
import { AccuracyChart, TempoChart, WeeklyMinutesChart } from '@/components/history/HistoryCharts';
import { LogDayList, type LogOrigin } from '@/components/history/LogDayList';
import { LogFormModal, type LogDetailKind, type LogFormValues } from '@/components/history/LogFormModal';
import { ImportHistoryPanel, type ImportedLog } from '@/components/history/ImportHistoryPanel';
import styles from './page.module.css';
import hs from '@/components/history/History.module.css';
import ui from '@/components/ui/ui.module.css';

type Tab = 'stats' | 'history' | 'passes';

const LOG_COLUMNS = 'id, created_at, bpm_used, duration_seconds, session_id';
const DETAIL_COLUMNS = ', per_beat, rhythm_level';
const DAY_MS = 86_400_000;

/** Ids in chunks, so an `in (...)` filter never makes the request URL too long. */
const chunks = <T,>(items: T[], size = 150) =>
    Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

/** Where each session's logs came from: the routine it ran, or a single practice. */
async function fetchOrigins(sessionIds: string[]): Promise<Map<string, LogOrigin>> {
    const origins = new Map<string, LogOrigin>();
    if (!sessionIds.length) return origins;
    const sessions: { id: string; routine_id: string | null }[] = [];
    for (const ids of chunks(sessionIds)) {
        const { data } = await supabase.from('practice_sessions').select('id, routine_id').in('id', ids);
        sessions.push(...(data ?? []));
    }
    const routineIds = [...new Set(sessions.map(s => s.routine_id).filter((id): id is string => !!id))];
    const names = new Map<string, string>();
    for (const ids of chunks(routineIds)) {
        const { data } = await supabase.from('routines').select('id, title').in('id', ids);
        (data ?? []).forEach(r => names.set(r.id, r.title));
    }
    sessions.forEach(s => {
        const name = s.routine_id ? names.get(s.routine_id) : undefined;
        origins.set(s.id, name ? { kind: 'routine', name } : { kind: 'single' });
    });
    return origins;
}

/** Clean and failed runs of this exercise's tempo goals (empty before that migration). */
async function fetchGoalRuns(exerciseId: string): Promise<{ created_at: string; bpm: number; clean: boolean }[]> {
    const { data: goals, error } = await supabase.from('tempo_goals').select('id').eq('exercise_id', exerciseId);
    if (error || !goals?.length) return [];
    const { data: runs } = await supabase.from('tempo_goal_runs')
        .select('created_at, bpm, clean').in('goal_id', goals.map(g => g.id));
    return runs ?? [];
}

export default function ExerciseHistoryPage() {
    const params = useParams();
    const router = useRouter();
    const locale = useLocale();
    const t = useTranslations('ExerciseHistoryPage');
    const ts = useTranslations('SpeedPanel');
    const { formatExercise } = useTranslatedExercise();
    const exerciseId = params.id as string;

    const [exercise, setExercise] = useState<Exercise | null>(null);
    const [logs, setLogs] = useState<HistoryLog[]>([]);
    const [origins, setOrigins] = useState<Map<string, LogOrigin>>(new Map());
    const [passes, setPasses] = useState<PassRow[]>([]);
    const [goalRuns, setGoalRuns] = useState<{ created_at: string; bpm: number; clean: boolean }[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [tab, setTab] = useState<Tab>('stats');
    const [range, setRange] = useState<HistoryRange>('90d');
    const [showImport, setShowImport] = useState(false);
    const [form, setForm] = useState<{ log?: HistoryLog } | null>(null);
    const [toDelete, setToDelete] = useState<HistoryLog | null>(null);
    const [deleting, setDeleting] = useState(false);

    const loadLogs = useCallback(async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error(t('errors.auth'));
        const query = (columns: string) => supabase.from('practice_logs').select(columns)
            .eq('exercise_id', exerciseId).eq('user_id', user.id).order('created_at', { ascending: false });
        let { data, error: logsError } = await query(LOG_COLUMNS + DETAIL_COLUMNS);
        // Before the practice-log detail migration: the same logs without per_beat / rhythm_level.
        if (logsError && isMissingColumnError(logsError)) ({ data, error: logsError } = await query(LOG_COLUMNS));
        if (logsError) throw logsError;
        const rows = (data ?? []) as unknown as HistoryLog[];
        setLogs(rows);
        const sessionIds = [...new Set(rows.map(l => l.session_id).filter((id): id is string => !!id))];
        setOrigins(await fetchOrigins(sessionIds));
    }, [exerciseId, t]);

    useEffect(() => {
        if (!exerciseId) return;
        let alive = true;
        (async () => {
            try {
                setLoading(true);
                setError(null);
                // Own exercise, saved catalog score (with the user's goal) or a catalog row/tool.
                const ex = await fetchExerciseForUser(exerciseId);
                if (!ex) throw new Error(t('errors.loadFailed'));
                if (!alive) return;
                setExercise(ex);
                await loadLogs();
                const [passRows, runs] = await Promise.all([
                    fetchPasses(exerciseId).catch(err => { if (isMissingTableError(err)) return []; throw err; }),
                    fetchGoalRuns(exerciseId),
                ]);
                if (!alive) return;
                setPasses(passRows);
                setGoalRuns(runs);
            } catch (err) {
                if (alive) setError((err as { message?: string })?.message ?? String(err));
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
        // formatExercise is recreated every render; loading once per exercise is enough.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [exerciseId]);

    // ── What this exercise measures ──────────────────────────────────────────
    const slug = exercise?.slug ?? null;
    const isTool = exercise?.kind === 'tool';
    const tempoTool = isTool && isTempoTool(slug);
    const hasBpmField = exercise?.has_bpm !== false || tempoTool;
    const hasTempoLogs = logs.some(l => (l.bpm_used ?? 0) > 0);
    const metric: TempoMetric | null = !hasBpmField && !hasTempoLogs ? null : slug === 'speed' ? 'nps' : 'bpm';
    const detailKind: LogDetailKind = slug === 'speed' ? 'speed' : slug === 'rhythm' ? 'rhythm' : null;
    const target = metric === 'bpm' ? exercise?.bpm_goal ?? null : null;
    const subLabel = useCallback((perBeat: number) => ts(`sub.${findSubdivision(perBeat).key}`), [ts]);

    // ── Curves for the chosen period ─────────────────────────────────────────
    const now = Date.now();
    const points = useMemo(() => dailyPoints(logs, metric ?? 'bpm'), [logs, metric]);
    const domain = useMemo<[number, number]>(() => {
        const end = startOfDay(now);
        const start = rangeStart(range, now) ?? (points[0]?.t ?? end - 29 * DAY_MS);
        return [Math.min(start, end - 6 * DAY_MS), end];
        // `now` moves every render; the day is what matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [range, points]);
    const weeks = useMemo(() => weeklyMinutes(logs, domain[0], now), [logs, domain, now]);
    const accuracyDays = useMemo(() => dailyAccuracy(passes), [passes]);
    const cleanRuns = useMemo(() => (metric === 'bpm' ? dailyCleanRuns(goalRuns) : new Map<number, number>()), [goalRuns, metric]);
    const bestClean = useMemo<BestClean | null>(() => {
        if (metric !== 'nps') return null;
        let best: BestClean | null = null;
        for (const p of passes) {
            const bpm = playedBpm(p);
            if (!p.clean || p.source !== 'pattern' || !p.per_beat || bpm === null) continue;
            const nps = notesPerSecond(bpm, p.per_beat);
            if (!best || nps > best.nps) best = { nps, bpm, perBeat: p.per_beat };
        }
        return best;
    }, [passes, metric]);

    // ── Writes ───────────────────────────────────────────────────────────────
    const submitForm = async (values: LogFormValues) => {
        const fields = { created_at: values.createdAt, bpm_used: values.bpm, duration_seconds: values.durationSeconds };
        // Editing: a log left without a tempo drops the detail that described it.
        const cleared: PracticeLogDetail | null = detailKind === 'speed' ? { per_beat: null }
            : detailKind === 'rhythm' ? { rhythm_level: null } : null;
        if (form?.log) {
            await updatePracticeLog(form.log.id, fields, values.detail ?? cleared);
        } else {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error(t('errors.auth'));
            await insertPracticeLog({ ...fields, user_id: user.id, exercise_id: exerciseId }, values.detail);
        }
        setForm(null);
        await loadLogs();
    };

    const importLogs = async (rows: ImportedLog[]) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error(t('errors.auth'));
        const { error: insertError } = await supabase.from('practice_logs').insert(rows.map(r => ({
            user_id: user.id, exercise_id: exerciseId, bpm_used: r.bpm, duration_seconds: r.durationSeconds, created_at: r.createdAt,
        })));
        if (insertError) throw insertError;
        setShowImport(false);
        await loadLogs();
    };

    const confirmDelete = async () => {
        if (!toDelete) return;
        setDeleting(true);
        try {
            const { error: deleteError } = await supabase.from('practice_logs').delete().eq('id', toDelete.id);
            if (deleteError) throw deleteError;
            setLogs(prev => prev.filter(l => l.id !== toDelete.id));
        } catch (err) {
            setError(`${t('errors.deleteFailed')} ${(err as { message?: string })?.message ?? String(err)}`);
        } finally {
            setDeleting(false);
            setToDelete(null);
        }
    };

    if (loading) return <div className="loader-container"><span className="loader" /></div>;

    const title = exercise ? formatExercise(exercise).title : '';
    const fmtDateTime = (iso: string) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    const tabButton = (value: Tab, label: string, icon: React.ReactNode) => (
        <button type="button" role="tab" aria-selected={tab === value}
            className={cx(styles.tab, tab === value && styles.tabActive)} onClick={() => setTab(value)}>
            {icon}{label}
        </button>
    );

    return (
        <div className={styles.page}>
            <button onClick={() => router.back()} className={ui.backLink}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
                </svg>
                {t('back')}
            </button>

            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{t('performanceIn')} {title}</h1>
                    <p className={styles.subtitle}>{t('kpi.logs', { count: logs.length })}</p>
                </div>
                <div className={styles.headerActions}>
                    <button type="button" className={styles.primaryButton} onClick={() => setForm({})}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        {t('buttons.addLog')}
                    </button>
                    {!showImport && (
                        <button type="button" className={styles.secondaryButton} onClick={() => setShowImport(true)}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                            {t('buttons.importHistory')}
                        </button>
                    )}
                </div>
            </header>

            {error && <div className={cx('alert-error', styles.block)}>{error}</div>}

            {showImport && (
                <div className={styles.block}>
                    <ImportHistoryPanel hasBpm={hasBpmField}onImport={importLogs} onClose={() => setShowImport(false)} />
                </div>
            )}

            <div className={styles.tabs} role="tablist">
                {tabButton('stats', t('buttons.stats'),
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg>)}
                {tabButton('history', t('buttons.detailedHistory'),
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>)}
                {tabButton('passes', t('buttons.passes'),
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></svg>)}
            </div>

            {tab === 'passes' ? (
                <PassHistoryPanel exerciseId={exerciseId} />
            ) : logs.length === 0 ? (
                <div className="empty-state">
                    <div className={styles.emptyIcon}>
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></svg>
                    </div>
                    <p className={styles.emptyTitle}>{t('noData.title')}</p>
                    <p className={styles.emptyText}>{tempoTool ? t('noData.toolDescription') : t('noData.description')}</p>
                </div>
            ) : tab === 'stats' ? (
                <div className={hs.stack}>
                    <HistoryKpis logs={logs} points={points} metric={metric} target={target} bestClean={bestClean} subLabel={subLabel} />

                    <div className={hs.filters}>
                        <div className={hs.segmented} role="group" aria-label={t('range.label')}>
                            {HISTORY_RANGES.map(r => (
                                <button key={r} type="button" aria-pressed={range === r}
                                    className={cx(hs.segment, range === r && hs.segmentActive)} onClick={() => setRange(r)}>
                                    {t(`range.${r}`)}
                                </button>
                            ))}
                        </div>
                        {tempoTool && !hasTempoLogs && <span className={hs.cardHint}>{t('chart.toolNoTempoYet')}</span>}
                    </div>

                    {metric && <TempoChart points={points} domain={domain} metric={metric} target={target} cleanRuns={cleanRuns} />}

                    <div className={hs.columns}>
                        {passes.length > 0 && <AccuracyChart days={accuracyDays} domain={domain} />}
                        <WeeklyMinutesChart weeks={weeks} />
                    </div>

                    <ConsistencyHeatmap logs={logs} title={t('heatmapTitle')} />
                </div>
            ) : (
                <LogDayList logs={logs} origins={origins} showTempo={hasBpmField || hasTempoLogs} subLabel={subLabel}
                    onEdit={log => setForm({ log })} onDelete={setToDelete} />
            )}

            {form && (
                <LogFormModal
                    initial={form.log}
                    hasBpm={hasBpmField}
                    bpmRequired={hasBpmField && !isTool}
                    detailKind={detailKind}
                    onSubmit={submitForm}
                    onClose={() => setForm(null)}
                />
            )}

            {toDelete && (
                <DeleteConfirmModal
                    title={t('deleteTitle')}
                    itemName={fmtDateTime(toDelete.created_at)}
                    warningMessage={t('deleteWarning')}
                    isDeleting={deleting}
                    onConfirm={() => void confirmDelete()}
                    onCancel={() => setToDelete(null)}
                />
            )}
        </div>
    );
}
