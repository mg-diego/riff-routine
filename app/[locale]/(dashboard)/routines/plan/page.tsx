"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { AREAS, type Area } from '@/lib/taxonomy';
import {
    PLAN_MINUTES, alternativeFor, buildPlan, isMissingColumnError, itemFor, loadPlanCandidates,
    normalizePlanSettings, planMinutes, saveAsRoutine, savePlanRoutine, scoreAll,
    type PlanCandidate, type PlanItem, type PlanSettings, type ScoredCandidate,
} from '@/lib/autoPlan';
import { LEVEL_OPTIONS, fetchPracticeLevel, savePracticeLevel, withinLevel, type PracticeLevel } from '@/lib/playerLevel';
import { fetchPlanPrefs } from '@/lib/planPrefs';
import { writeTodayPlan } from '@/lib/todayPlan';
import { FREE_TIER_LIMITS, fetchSubscriptionTier, isFreeTier } from '@/lib/subscription';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { usePlanReasonText } from '@/hooks/usePlanReasonText';
import { AreaGlyph } from '@/components/library/AreaGlyph';
import { cx } from '@/lib/cx';
import ui from '@/components/ui/ui.module.css';
import styles from './page.module.css';

const STORAGE_KEY = 'riff-routine:auto-plan';
const ITEM_MIN = 2;
const ITEM_MAX = 60;

function loadSettings(): PlanSettings {
    try {
        return normalizePlanSettings(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null'));
    } catch {
        return normalizePlanSettings(null);
    }
}

/**
 * Automatic plan: pick the minutes (and optionally the areas) and get a session built from
 * the library and the training activities, each item with the reason it's there.
 * "Start" writes it into the single "Today's plan" routine and opens the player.
 */
export default function AutoPlanPage() {
    const router = useRouter();
    const locale = useLocale();
    const t = useTranslations('AutoPlan');
    const { areaLabel } = useTaxonomy();
    const { formatExercise } = useTranslatedExercise();
    const reasonText = usePlanReasonText();

    const [settings, setSettings] = useState<PlanSettings>(() => normalizePlanSettings(null));
    const [settingsLoaded, setSettingsLoaded] = useState(false);
    const [candidates, setCandidates] = useState<PlanCandidate[] | null>(null);
    /** null = never answered: no limit here. */
    const [level, setLevel] = useState<PracticeLevel | null>(null);
    const [scored, setScored] = useState<ScoredCandidate[]>([]);
    const [plan, setPlan] = useState<PlanItem[]>([]);
    const [skipped, setSkipped] = useState<Set<string>>(new Set());
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState<'start' | 'copy' | null>(null);
    const [copyName, setCopyName] = useState<string | null>(null);

    // Settings live in localStorage: read after mount (the page is rendered on the server first).
    useEffect(() => {
        setSettings(loadSettings());
        setSettingsLoaded(true);
    }, []);
    useEffect(() => {
        if (!settingsLoaded) return;
        try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* not persisted */ }
    }, [settings, settingsLoaded]);

    useEffect(() => {
        let alive = true;
        Promise.all([loadPlanCandidates(), supabase.auth.getUser().then(({ data: { user } }) => (user ? fetchPracticeLevel(user.id) : null))])
            .then(([rows, saved]) => { if (alive) { setLevel(saved); setCandidates(rows); } })
            .catch(err => { if (alive) { setError(err instanceof Error ? err.message : String(err)); setCandidates([]); } });
        return () => { alive = false; };
    }, []);

    const generate = useCallback((from: PlanCandidate[], s: PlanSettings, l: PracticeLevel | null) => {
        const next = scoreAll(withinLevel(from, l), s);
        setScored(next);
        setPlan(buildPlan(next, s));
        setSkipped(new Set());
    }, []);

    // A new plan whenever the data arrives or the settings change.
    useEffect(() => {
        if (candidates && settingsLoaded) generate(candidates, settings, level);
    }, [candidates, settings, level, settingsLoaded, generate]);

    const byId = useMemo(() => new Map((candidates ?? []).map(c => [c.exercise.id, c])), [candidates]);
    const total = planMinutes(plan);

    const patchSettings = (patch: Partial<PlanSettings>) => setSettings(prev => ({ ...prev, ...patch }));
    const toggleArea = (area: Area) => {
        const has = settings.areas.includes(area);
        if (has && settings.areas.length === 1) return; // at least one
        patchSettings({ areas: has ? settings.areas.filter(a => a !== area) : AREAS.filter(a => a === area || settings.areas.includes(a)) });
    };

    const setMinutes = (i: number, minutes: number) =>
        setPlan(prev => prev.map((p, j) => (j === i ? { ...p, minutes: Math.min(ITEM_MAX, Math.max(ITEM_MIN, minutes)) } : p)));
    const move = (i: number, delta: number) => setPlan(prev => {
        const j = i + delta;
        if (j < 0 || j >= prev.length) return prev;
        const next = [...prev];
        [next[i], next[j]] = [next[j], next[i]];
        return next;
    });
    const remove = (i: number) => setPlan(prev => prev.filter((_, j) => j !== i));
    const swap = (i: number) => {
        const item = plan[i];
        const alt = alternativeFor(item, plan, scored, skipped);
        if (!alt) return;
        setSkipped(prev => new Set(prev).add(item.exerciseId));
        setPlan(prev => prev.map((p, j) => (j === i ? itemFor(alt, p.minutes) : p)));
    };

    const today = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'short' });
    const describeError = (err: unknown) => (isMissingColumnError(err) ? t('errors.migration')
        : err instanceof Error ? err.message : String(err));

    const start = async () => {
        if (!plan.length) return;
        setSaving('start');
        setError(null);
        try {
            const id = await savePlanRoutine(plan, t('routineTitle'), t('routineDescription', { minutes: total, date: today }));
            // The adjusted plan is the day's from now on: the home and the routines page show this one.
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { userId, minutes, focus, level: saved } = await fetchPlanPrefs(user.id);
                writeTodayPlan({ userId, minutes, focus, level: level ?? saved, createdAt: new Date().toISOString(), plan });
            }
            router.push(`/practice?routine=${id}`);
        } catch (err) {
            setError(describeError(err));
            setSaving(null);
        }
    };

    const saveCopy = async () => {
        const name = copyName?.trim();
        if (!name || !plan.length) return;
        setSaving('copy');
        setError(null);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error(t('errors.auth'));
            if (isFreeTier(await fetchSubscriptionTier(user.id))) {
                // The plan routine doesn't count; every other routine does.
                const { data: rows, error: countError } = await supabase.from('routines').select('id, kind').eq('user_id', user.id);
                if (countError) throw countError;
                const own = (rows ?? []).filter(r => (r as { kind?: string }).kind !== 'plan').length;
                if (own >= FREE_TIER_LIMITS.routines) throw new Error(t('errors.limit', { count: FREE_TIER_LIMITS.routines }));
            }
            await saveAsRoutine(plan, name, t('copyDescription', { minutes: total }));
            emitAppEvent(APP_EVENTS.ROUTINE_CREATED);
            router.push('/routines');
        } catch (err) {
            setError(describeError(err));
            setSaving(null);
        }
    };

    const loading = candidates === null;

    return (
        <div className={styles.page}>
            <button onClick={() => router.push('/routines')} className={ui.backLink}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></svg>
                {t('back')}
            </button>

            <header className={styles.header}>
                <h1 className="page-title">{t('title')}</h1>
                <p className="page-subtitle">{t('subtitle')}</p>
            </header>

            <section className={styles.settings} aria-label={t('settingsLabel')}>
                <div className={styles.field}>
                    <span className={styles.fieldLabel}>{t('minutes')}</span>
                    <div className={styles.segmented} role="radiogroup" aria-label={t('minutes')}>
                        {PLAN_MINUTES.map(m => (
                            <button key={m} type="button" role="radio" aria-checked={settings.minutes === m}
                                className={cx(styles.seg, settings.minutes === m && styles.segOn)}
                                onClick={() => patchSettings({ minutes: m })}>
                                {t('minutesValue', { minutes: m })}
                            </button>
                        ))}
                    </div>
                </div>

                <div className={styles.field}>
                    <span className={styles.fieldLabel}>{t('level')}</span>
                    <div className={styles.segmented} role="radiogroup" aria-label={t('level')}>
                        {LEVEL_OPTIONS.map(l => (
                            <button key={l} type="button" role="radio" aria-checked={level === l}
                                className={cx(styles.seg, level === l && styles.segOn)}
                                onClick={() => { setLevel(l); void savePracticeLevel(l); }}>
                                {t(`levels.${l}`)}
                            </button>
                        ))}
                    </div>
                    <span className={styles.hint}>{t(level ? `levelHints.${level}` : 'levelHints.none')}</span>
                </div>

                <div className={styles.field}>
                    <span className={styles.fieldLabel}>{t('areas')}</span>
                    <div className={styles.chips}>
                        {AREAS.map(a => (
                            <button key={a} type="button" aria-pressed={settings.areas.includes(a)}
                                className={cx(styles.chip, settings.areas.includes(a) && styles.chipOn)}
                                onClick={() => toggleArea(a)}>
                                {areaLabel(a)}
                            </button>
                        ))}
                    </div>
                    <span className={styles.hint}>{settings.areas.length === AREAS.length ? t('areasAll') : t('areasSome')}</span>
                </div>

                <div className={styles.toggles}>
                    <label className={styles.toggle}>
                        <input type="checkbox" checked={settings.warmup} onChange={e => patchSettings({ warmup: e.target.checked })} />
                        {t('warmup')}
                    </label>
                    <label className={styles.toggle}>
                        <input type="checkbox" checked={settings.includeTools} onChange={e => patchSettings({ includeTools: e.target.checked })} />
                        {t('includeTools')}
                    </label>
                </div>
            </section>

            {error && <div className="alert-error">{error}</div>}

            {loading ? (
                <div className="loader-container"><span className="loader" /></div>
            ) : !candidates?.length ? (
                <div className="empty-state">
                    <p className={styles.emptyTitle}>{t('empty.title')}</p>
                    <p className={styles.emptyText}>{t('empty.description')}</p>
                    <button type="button" className={styles.secondary} onClick={() => router.push('/library')}>{t('empty.cta')}</button>
                </div>
            ) : (
                <section className={styles.planCard}>
                    <div className={styles.planHead}>
                        <div>
                            <h2 className={styles.planTitle}>{t('planTitle')}</h2>
                            <p className={styles.planMeta}>
                                {t('planMeta', { count: plan.length, minutes: total })}
                                {total !== settings.minutes && <span className={styles.dim}> · {t('planMetaTarget', { minutes: settings.minutes })}</span>}
                            </p>
                        </div>
                        <button type="button" className={styles.secondary} onClick={() => candidates && generate(candidates, settings, level)}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36" /><polyline points="21 3 21 9 15 9" /></svg>
                            {t('regenerate')}
                        </button>
                    </div>

                    {plan.length === 0 ? (
                        <p className={styles.emptyText}>{t('noMatch')}</p>
                    ) : (
                        <ol className={styles.items}>
                            {plan.map((item, i) => {
                                const c = byId.get(item.exerciseId);
                                if (!c) return null;
                                const title = formatExercise(c.exercise).title;
                                return (
                                    <li key={`${item.exerciseId}-${i}`} className={styles.item}>
                                        <span className={styles.index}>{i + 1}</span>
                                        <AreaGlyph area={c.area} label={areaLabel(c.area)} />
                                        <div className={styles.itemBody}>
                                            <span className={styles.itemTitle}>{title}</span>
                                            <span className={styles.itemMeta}>
                                                {areaLabel(c.area)}
                                                {item.targetBpm && <> · <span className={styles.bpm}>{t('bpm', { bpm: item.targetBpm })}</span></>}
                                            </span>
                                            {item.reasons.length > 0 && (
                                                <span className={styles.reasons}>{item.reasons.slice(0, 2).map(reasonText).join(' · ')}</span>
                                            )}
                                        </div>
                                        <div className={styles.stepper}>
                                            <button type="button" className={styles.step} aria-label={t('less')} disabled={item.minutes <= ITEM_MIN}
                                                onClick={() => setMinutes(i, item.minutes - 1)}>−</button>
                                            <span className={styles.stepValue}>{t('minutesShort', { minutes: item.minutes })}</span>
                                            <button type="button" className={styles.step} aria-label={t('more')} disabled={item.minutes >= ITEM_MAX}
                                                onClick={() => setMinutes(i, item.minutes + 1)}>+</button>
                                        </div>
                                        <div className={styles.actions}>
                                            <button type="button" className={styles.icon} onClick={() => move(i, -1)} disabled={i === 0} aria-label={t('moveUp')} title={t('moveUp')}>
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15" /></svg>
                                            </button>
                                            <button type="button" className={styles.icon} onClick={() => move(i, 1)} disabled={i === plan.length - 1} aria-label={t('moveDown')} title={t('moveDown')}>
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
                                            </button>
                                            <button type="button" className={styles.icon} onClick={() => swap(i)} aria-label={t('swap')} title={t('swap')}
                                                disabled={!alternativeFor(item, plan, scored, skipped)}>
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
                                            </button>
                                            <button type="button" className={styles.icon} onClick={() => remove(i)} aria-label={t('remove')} title={t('remove')}>
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    )}

                    <div className={styles.footer}>
                        {copyName === null ? (
                            <button type="button" className={styles.secondary} disabled={!plan.length || saving !== null}
                                onClick={() => setCopyName(t('copyDefault', { date: today }))}>
                                {t('saveCopy')}
                            </button>
                        ) : (
                            <form className={styles.copyForm} onSubmit={e => { e.preventDefault(); void saveCopy(); }}>
                                <input className={styles.input} value={copyName} onChange={e => setCopyName(e.target.value)}
                                    aria-label={t('copyName')} placeholder={t('copyName')} autoFocus maxLength={80} />
                                <button type="submit" className={styles.secondary} disabled={!copyName.trim() || saving !== null}>
                                    {saving === 'copy' ? t('saving') : t('copySave')}
                                </button>
                                <button type="button" className={styles.link} onClick={() => setCopyName(null)}>{t('cancel')}</button>
                            </form>
                        )}
                        <button type="button" className={styles.primary} disabled={!plan.length || saving !== null} onClick={() => void start()}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                            {saving === 'start' ? t('saving') : t('start')}
                        </button>
                    </div>
                    <p className={styles.hint}>{t('startHint')}</p>
                </section>
            )}
        </div>
    );
}
