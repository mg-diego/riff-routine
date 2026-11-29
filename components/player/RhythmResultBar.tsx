"use client";

import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import type { RhythmRun, RhythmSource } from '@/hooks/useRhythmEval';
import { SCORE_OFFSET_MAX_MS, SCORE_OFFSET_STEP } from '@/hooks/useLineInput';
import type { NoteResult, RhythmResult } from '@/lib/rhythm';
import { weakSections, type BarLevel, type BarStat } from '@/lib/scoreRhythm';
import styles from './RhythmResultBar.module.css';

/** Below this average lean the player is "on the click". */
const CENTERED_MS = 5;

type Tip = (n: NoteResult | null) => string;

/** Score runs: which bar each note is in, and how each bar went. */
interface StripBars {
    barOf: (n: NoteResult) => number | undefined;
    level: Map<number, BarLevel>;
}

const LEVEL_CLASS: Record<BarLevel, string> = { good: styles.barGood, fair: styles.barFair, weak: styles.barWeak };

/**
 * Every note and extra attack in the order they were played. Height is the
 * offset in tolerances (each note's own), so a dot is inside the band exactly
 * when it was on time: early above, late below. Missed notes are rings and
 * extra attacks crosses on the line; the dashed line is the average lean.
 * Score runs also show the bar lines, each bar tinted by how it went.
 */
function OffsetStrip({ result, label, earlyLabel, lateLabel, bandLabel, tip, bars }: {
    result: RhythmResult; label: string; earlyLabel: string; lateLabel: string; bandLabel: string; tip: Tip; bars?: StripBars;
}) {
    const events: { time: number; note: NoteResult | null }[] = [
        ...result.notes.map(note => ({ time: note.time, note })),
        ...result.extras.map(time => ({ time, note: null })),
    ].sort((a, b) => a.time - b.time);

    const units = (n: NoteResult) => (n.offsetMs ?? 0) / n.toleranceMs;
    const matched = result.notes.filter(n => n.offsetMs !== null);
    const worst = matched.reduce((m, n) => Math.max(m, Math.abs(units(n))), 0);
    const range = clampNum(worst * 1.15, 2.5, 5);
    const y = (u: number) => 50 + (clampNum(u, -range, range) / range) * 50;
    const bandPct = 50 / range;
    const mean = matched.length ? matched.reduce((s, n) => s + units(n), 0) / matched.length : 0;
    const last = Math.max(1, events.length - 1);
    const x = (i: number) => (events.length === 1 ? 50 : (i / last) * 100);
    const segments = bars ? barSegments(events.map(e => (e.note ? bars.barOf(e.note) : undefined))) : [];
    // A bar spans from halfway to the event before it to halfway to the one after.
    const edge = (i: number) => (i <= 0 ? 0 : i >= events.length ? 100 : (x(i - 1) + x(i)) / 2);

    return (
        <div className={styles.chart} role="img" aria-label={label}>
            <span className={styles.axis} aria-hidden="true">
                <span>{earlyLabel}</span>
                <span className={styles.axisBand}>{bandLabel}</span>
                <span>{lateLabel}</span>
            </span>
            <span className={styles.strip}>
                <span className={styles.band} style={{ top: `${50 - bandPct}%`, bottom: `${50 - bandPct}%` }} />
                {bars && segments.map(seg => {
                    const level = bars.level.get(seg.bar);
                    return level && (
                        <span key={`w${seg.from}`} className={cx(styles.barSpan, LEVEL_CLASS[level])}
                            style={{ left: `${edge(seg.from)}%`, width: `${edge(seg.to + 1) - edge(seg.from)}%` }} />
                    );
                })}
                {segments.slice(1).map(seg => (
                    <span key={`b${seg.from}`} className={styles.barLine} style={{ left: `${edge(seg.from)}%` }} />
                ))}
                <span className={styles.center} />
                {Math.abs(result.meanOffsetMs) >= CENTERED_MS && (
                    <span className={styles.mean} style={{ top: `${y(mean)}%` }} />
                )}
                {events.map((e, i) => (e.note ? (
                    <span key={i} title={tip(e.note)}
                        className={cx(styles.dot, e.note.status === 'missed' ? styles.dotMissed : e.note.status !== 'hit' && styles.dotOut)}
                        style={{ left: `${x(i)}%`, top: `${e.note.offsetMs === null ? 50 : y(units(e.note))}%` }} />
                ) : (
                    <span key={i} title={tip(null)} className={styles.cross} style={{ left: `${x(i)}%` }} />
                )))}
            </span>
        </div>
    );
}

const clampNum = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Runs of events in the same bar (an extra attack goes with the note before it). */
function barSegments(barOfEvent: (number | undefined)[]): { bar: number; from: number; to: number }[] {
    const out: { bar: number; from: number; to: number }[] = [];
    let current = barOfEvent.find(b => b !== undefined);
    if (current === undefined) return out;
    barOfEvent.forEach((b, i) => {
        if (b !== undefined) current = b;
        const seg = out[out.length - 1];
        if (seg && seg.bar === current) seg.to = i;
        else out.push({ bar: current!, from: i, to: i });
    });
    return out;
}

interface RhythmResultBarProps {
    run: RhythmRun;
    onDismiss: () => void;
    onOpenSettings: () => void;
    /** Guitar Pro runs: the sync applied, fit to the pass (auto) or manual, adjustable here (the run is re-scored at once). */
    sync?: { ms: number; auto: boolean; onChange: (ms: number) => void; onAuto: (on: boolean) => void };
    /** Guitar Pro runs: the pass bar by bar; weak sections can be selected on the score. */
    bars?: { stats: BarStat[]; barOf: (n: NoteResult) => number | undefined; onSelect: (from: number, to: number) => void };
}

/** Weak sections listed under the result (worst first). */
const MAX_SECTIONS = 3;

export function RhythmResultBar({ run, onDismiss, onOpenSettings, sync, bars }: RhythmResultBarProps) {
    const t = useTranslations('LineInput.result');
    const tl = useTranslations('LineInput');

    const sourceLabel = (s: RhythmSource) => {
        switch (s.kind) {
            case 'pattern': return t('source.pattern', { count: s.perBeat });
            case 'score': return s.trackName ? t('source.scoreTrack', { track: s.trackName }) : t('source.score');
            default: return t('source.grid');
        }
    };

    const close = (
        <button type="button" className={styles.close} onClick={onDismiss} aria-label={t('dismiss')} title={t('dismiss')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
        </button>
    );

    if (run.kind !== 'result') {
        return (
            <div className={cx(styles.bar, styles.slim)} role="status">
                <span className={styles.kicker}>{t('title')}</span>
                <span className={styles.message}>{run.kind === 'uncalibrated' ? t('uncalibrated') : t('tooFew')}</span>
                <button type="button" className={styles.secondary} onClick={onOpenSettings}>
                    {run.kind === 'uncalibrated' ? t('calibrateNow') : t('openSettings')}
                </button>
                {close}
            </div>
        );
    }

    const r = run.result;
    const isScore = run.source.kind === 'score';
    const lean = Math.abs(r.meanOffsetMs) < CENTERED_MS ? (isScore ? t('tendencyOnScore') : t('tendencyOn'))
        : r.meanOffsetMs > 0 ? t('tendencyLate', { ms: r.meanOffsetMs }) : t('tendencyEarly', { ms: -r.meanOffsetMs });

    const signed = (ms: number) => `${ms > 0 ? '+' : ms < 0 ? '−' : '±'}${Math.abs(Math.round(ms))} ms`;
    const tip: Tip = n => {
        if (!n) return t('tipExtra');
        if (n.offsetMs === null) return t('tipMissed');
        const what = t(n.status === 'hit' ? 'tipHit' : n.status === 'early' ? 'tipEarly' : 'tipLate', { ms: signed(n.offsetMs) });
        return n.required ? what : `${what} · ${t('tipOptional')}`;
    };
    // What the extra attacks take off the score (pct is hit / (notes + extra)).
    const extraCost = Math.round((r.hit / r.notes.length) * 100) - r.pct;
    // Fast passages narrow the tolerance of their notes: show the range used.
    const tols = r.notes.map(n => Math.round(n.toleranceMs));
    const tolMin = Math.min(...tols);
    const tolMax = Math.max(...tols);
    const bandLabel = tolMin === tolMax ? `±${tolMax} ms` : `±${tolMin}–${tolMax} ms`;
    const sections = bars ? weakSections(bars.stats) : [];
    const stripBars = bars && { barOf: bars.barOf, level: new Map(bars.stats.map(b => [b.bar, b.level])) };
    const goodBars = bars ? bars.stats.filter(b => b.level === 'good').length : 0;

    return (
        <div className={styles.bar} role="status">
            <div className={styles.info}>
                <span className={styles.kicker}>{t('title')} · {sourceLabel(run.source)}</span>
                <span className={styles.headline}>
                    <strong className={styles.pct}>{r.pct} %</strong>
                    <span className={styles.muted}> {t('inTolerance', { count: r.hit, total: r.notes.length, ms: r.toleranceMs })}</span>
                </span>
            </div>

            <OffsetStrip result={r} label={t('chartLabel')} earlyLabel={t('early')} lateLabel={t('late')}
                bandLabel={bandLabel} tip={tip} bars={stripBars} />

            {close}

            <div className={styles.foot}>
                <span className={styles.stats}>
                    <span>{lean}</span>
                    <span className={styles.sep}>·</span>
                    <span>{t('spread', { ms: r.spreadMs })}</span>
                    {r.missed > 0 && (<>
                        <span className={styles.sep}>·</span>
                        <span>{t('missed', { count: r.missed })}</span>
                    </>)}
                    {r.extra > 0 && (<>
                        <span className={styles.sep}>·</span>
                        <span>{t('extraCost', { count: r.extra, pct: extraCost })}</span>
                    </>)}
                    {r.doubles > 0 && (<>
                        <span className={styles.sep}>·</span>
                        <span className={styles.faint} title={t('doublesHint')}>{t('doubles', { count: r.doubles })}</span>
                    </>)}
                </span>
                {bars && bars.stats.length > 1 && goodBars > 0 && (
                    <span className={styles.barsGood}>{t('barsGood', { count: goodBars, total: bars.stats.length })}</span>
                )}
                {bars && sections.length > 0 && (
                    <span className={styles.sections}>
                        <span className={styles.syncLabel}>{t('weakLabel')}</span>
                        {sections.slice(0, MAX_SECTIONS).map(sec => (
                            <button key={sec.from} type="button" className={styles.section} title={t('weakHint')}
                                onClick={() => bars.onSelect(sec.from, sec.to)}>
                                {sec.from === sec.to ? t('weakBar', { bar: sec.from + 1 }) : t('weakBars', { from: sec.from + 1, to: sec.to + 1 })}
                                <span className={styles.sectionPct}>{sec.pct} %</span>
                            </button>
                        ))}
                        {sections.length > MAX_SECTIONS && (
                            <span className={styles.syncLabel}>{t('weakMore', { count: sections.length - MAX_SECTIONS })}</span>
                        )}
                    </span>
                )}
                {isScore && (
                    <span className={styles.legend}>
                        {t('scoreLegend')}
                        <span className={styles.legendItem}><span className={styles.lg} aria-hidden="true" />{t('legendHit')}</span>
                        <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgEarly)} aria-hidden="true" />{t('legendEarly')}</span>
                        <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgLate)} aria-hidden="true" />{t('legendLate')}</span>
                        <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgMissed)} aria-hidden="true" />{t('legendMissed')}</span>
                        <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgExtra)} aria-hidden="true" />{t('legendExtra')}</span>
                    </span>
                )}
                {sync && (
                    <span className={styles.sync}
                        title={sync.auto ? t('syncAutoHint') : t('syncHint')}>
                        <span className={styles.syncLabel}>{t('sync')}</span>
                        <button type="button" className={cx(styles.chip, sync.auto && styles.chipOn)} aria-pressed={sync.auto}
                            onClick={() => sync.onAuto(!sync.auto)}>{t('syncAuto')}</button>
                        <button type="button" className={styles.step} aria-label={tl('scoreOffsetLess')}
                            disabled={sync.ms <= -SCORE_OFFSET_MAX_MS}
                            onClick={() => sync.onChange(sync.ms - SCORE_OFFSET_STEP)}>−</button>
                        <span className={styles.syncValue}>{sync.ms === 0 ? '0 ms' : signed(sync.ms)}</span>
                        <button type="button" className={styles.step} aria-label={tl('scoreOffsetMore')}
                            disabled={sync.ms >= SCORE_OFFSET_MAX_MS}
                            onClick={() => sync.onChange(sync.ms + SCORE_OFFSET_STEP)}>+</button>
                    </span>
                )}
            </div>
        </div>
    );
}
