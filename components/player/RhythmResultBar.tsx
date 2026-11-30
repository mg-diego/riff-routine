"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import type { RhythmRun, RhythmSource } from '@/hooks/useRhythmEval';
import { SCORE_OFFSET_MAX_MS, SCORE_OFFSET_STEP } from '@/hooks/useLineInput';
import { STRICTNESS, type NoteResult, type RhythmResult } from '@/lib/rhythm';
import { weakSections, type BarLevel, type BarStat } from '@/lib/scoreRhythm';
import { noteTip, signedMs, spreadText } from './rhythmTips';
import styles from './RhythmResultBar.module.css';

/** Below this average lean the player is "on the click". */
const CENTERED_MS = 5;
/** From this average lean on, "off time" reads as "late/early" rather than "uneven". */
const FOCUS_LEAN_MS = 10;

type Tip = (n: NoteResult | null) => string;

/** Score runs: which bar each note is in, and how each bar went. */
interface StripBars {
    barOf: (n: NoteResult) => number | undefined;
    level: Map<number, BarLevel>;
}

const LEVEL_CLASS: Record<BarLevel, string> = { good: styles.barGood, fair: styles.barFair, weak: styles.barWeak };
const CELL_CLASS: Record<BarLevel, string> = { good: styles.cellGood, fair: styles.cellFair, weak: styles.cellWeak };

/** Least room per note in the strip: a long pass scrolls sideways instead of squeezing its dots together. */
const PX_PER_EVENT = 7;
/** Every bar is at least this many notes wide (a one-note pickup too), so every bar number fits. */
const BAR_MIN_SLOTS = 3;
/** Room between two bars (in notes), where the bar line goes. */
const BAR_GAP_SLOTS = 0.6;

/**
 * The whole pass bar by bar, in score order: one cell per bar coloured by how
 * it went (bars with nothing to play stay grey so the numbering has no gaps).
 * Wraps, so a whole song fits; a cell selects its bar on the score.
 */
function BarMap({ stats, onSelect, tipFor, title, legend }: {
    stats: BarStat[]; onSelect: (from: number, to: number) => void; tipFor: (b: BarStat) => string;
    title: string; legend: Record<BarLevel, string>;
}) {
    const byBar = new Map(stats.map(s => [s.bar, s]));
    const first = stats[0].bar;
    const last = stats[stats.length - 1].bar;
    const cells = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    return (
        <div className={styles.map}>
            <span className={styles.mapHead}>
                <span className={styles.mapTitle}>{title}</span>
                {(['good', 'fair', 'weak'] as const).map(l => (
                    <span key={l} className={styles.legendItem}><span className={cx(styles.cellSwatch, CELL_CLASS[l])} aria-hidden="true" />{legend[l]}</span>
                ))}
            </span>
            <span className={styles.cells}>
                {cells.map(b => {
                    const s = byBar.get(b);
                    return s ? (
                        <button key={b} type="button" className={cx(styles.cell, CELL_CLASS[s.level])} title={tipFor(s)} aria-label={tipFor(s)}
                            onClick={() => onSelect(b, b)}>{b + 1}</button>
                    ) : (
                        <span key={b} className={cx(styles.cell, styles.cellEmpty)} aria-hidden="true">{b + 1}</span>
                    );
                })}
            </span>
        </div>
    );
}

/**
 * Every note and extra attack in the order they were played. Height is the
 * offset in tolerances (each note's own), so a dot is inside the band exactly
 * when it was on time: early above, late below. Missed notes are rings and
 * extra attacks crosses on the line; the dashed line is the average lean.
 * Score runs also show the bar lines, each bar tinted by how it went.
 */
function OffsetStrip({ result, label, earlyLabel, lateLabel, bandLabel, barsLabel, tip, bars }: {
    result: RhythmResult; label: string; earlyLabel: string; lateLabel: string; bandLabel: string; barsLabel: string; tip: Tip; bars?: StripBars;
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
    const segments = bars ? barSegments(events.map(e => (e.note ? bars.barOf(e.note) : undefined))) : [];
    const layout = slotLayout(events.length, segments);
    const pct = (slot: number) => (slot / layout.total) * 100;
    const x = (i: number) => pct(layout.at[i]);

    return (
        <div className={cx(styles.chart, segments.length > 0 && styles.chartBars)} role="img" aria-label={label}>
            <span className={styles.axis} aria-hidden="true">
                {segments.length > 0 && <span className={styles.axisBars}>{barsLabel}</span>}
                <span>{earlyLabel}</span>
                <span className={styles.axisBand}>{bandLabel}</span>
                <span>{lateLabel}</span>
            </span>
            <span className={styles.stripScroll}>
            <span className={styles.stripInner} style={{ minWidth: layout.total * PX_PER_EVENT }}>
            {segments.length > 0 && (
                <span className={styles.barNums} aria-hidden="true">
                    {segments.map((seg, k) => (
                        <span key={`n${seg.from}`} className={styles.barNum} style={{ left: `${pct(layout.bars[k].start)}%` }}>{seg.bar + 1}</span>
                    ))}
                    {segments.slice(1).map((seg, k) => (
                        <span key={`l${seg.from}`} className={styles.barLine} style={{ left: `${pct(layout.bars[k + 1].line)}%` }} />
                    ))}
                </span>
            )}
            <span className={styles.strip}>
                <span className={styles.band} style={{ top: `${50 - bandPct}%`, bottom: `${50 - bandPct}%` }} />
                {bars && segments.map((seg, k) => {
                    const level = bars.level.get(seg.bar);
                    const b = layout.bars[k];
                    return level && (
                        <span key={`w${seg.from}`} className={cx(styles.barSpan, LEVEL_CLASS[level])}
                            style={{ left: `${pct(b.start)}%`, width: `${pct(b.end) - pct(b.start)}%` }} />
                    );
                })}
                {segments.slice(1).map((seg, k) => (
                    <span key={`b${seg.from}`} className={styles.barLine} style={{ left: `${pct(layout.bars[k + 1].line)}%` }} />
                ))}
                <span className={styles.center} />
                {Math.abs(result.meanOffsetMs) >= CENTERED_MS && (
                    <span className={styles.mean} style={{ top: `${y(mean)}%` }} />
                )}
                {events.map((e, i) => (e.note ? (
                    <span key={i} title={tip(e.note)}
                        className={cx(styles.dot, e.note.status === 'missed' ? styles.dotMissed
                            : e.note.status === 'wrong' ? styles.dotWrong : e.note.status !== 'hit' && styles.dotOut)}
                        style={{ left: `${x(i)}%`, top: `${e.note.offsetMs === null ? 50 : y(units(e.note))}%` }} />
                ) : (
                    <span key={i} title={tip(null)} className={styles.cross} style={{ left: `${x(i)}%` }} />
                )))}
            </span>
            </span>
            </span>
        </div>
    );
}

const clampNum = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Where each mark sits along the strip, in "slots" (one per mark): bars are
 * at least BAR_MIN_SLOTS wide (their marks centred) with BAR_GAP_SLOTS between
 * them for the bar line. Without bars, the marks just follow each other.
 */
function slotLayout(count: number, segments: { from: number; to: number }[]): {
    at: number[]; total: number; bars: { start: number; end: number; line: number }[];
} {
    const at: number[] = new Array(count);
    if (!segments.length) {
        for (let i = 0; i < count; i++) at[i] = i + 0.5;
        return { at, total: Math.max(1, count), bars: [] };
    }
    const bars: { start: number; end: number; line: number }[] = [];
    let cursor = 0;
    segments.forEach((seg, k) => {
        if (k > 0) cursor += BAR_GAP_SLOTS;
        const n = seg.to - seg.from + 1;
        const width = Math.max(n, BAR_MIN_SLOTS);
        const pad = (width - n) / 2;
        for (let i = 0; i < n; i++) at[seg.from + i] = cursor + pad + i + 0.5;
        bars.push({ start: cursor, end: cursor + width, line: cursor - BAR_GAP_SLOTS / 2 });
        cursor += width;
    });
    return { at, total: cursor, bars };
}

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
    /** Guitar Pro runs: how far the note check got (0–1) while it runs. */
    analysisProgress?: number | null;
    /** Guitar Pro runs: the pass bar by bar; weak sections can be selected on the score. */
    bars?: { stats: BarStat[]; barOf: (n: NoteResult) => number | undefined; onSelect: (from: number, to: number) => void };
}

/** Weak sections listed under the result (worst first). */
const MAX_SECTIONS = 3;
/** Below this share of notes with a heard pitch, say the pitch was only partly checked. */
const PITCH_CHECKED_SHARE = 0.8;

export function RhythmResultBar({ run, onDismiss, onOpenSettings, sync, bars, analysisProgress }: RhythmResultBarProps) {
    const t = useTranslations('LineInput.result');
    const tl = useTranslations('LineInput');
    // The numbers behind the summary (strip, spread, legend, sync), folded away until asked for.
    const [open, setOpen] = useState(false);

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

    const signed = signedMs;
    const names = t('noteNames').split(',');
    const tip: Tip = n => {
        if (!n) return t('tipExtra');
        if (n.offsetMs === null) return t('tipMissed');
        const what = noteTip(t, { status: n.status, offsetMs: n.offsetMs, toleranceMs: n.toleranceMs, pitch: n.pitch }, names);
        return n.required ? what : `${what} · ${t('tipOptional')}`;
    };
    // What the extra attacks take off the score (pct is hit / (notes + extra)).
    const extraCost = Math.round((r.hit / r.notes.length) * 100) - r.pct;
    // Fast passages narrow the tolerance of their notes: show the range used.
    const tols = r.notes.map(n => Math.round(n.toleranceMs));
    const tolMin = Math.min(...tols);
    const tolMax = Math.max(...tols);
    const bandLabel = tolMin === tolMax ? `±${tolMax} ms` : `±${tolMin}–${tolMax} ms`;
    const medianTol = [...tols].sort((a, b) => a - b)[Math.floor(tols.length / 2)];
    const sections = bars ? weakSections(bars.stats) : [];
    const stripBars = bars && { barOf: bars.barOf, level: new Map(bars.stats.map(b => [b.bar, b.level])) };
    const goodBars = bars ? bars.stats.filter(b => b.level === 'good').length : 0;

    // What happened to the notes: four groups that add up to all of them.
    const offTime = r.early + r.late;
    const groups = [
        { key: 'hit', count: r.hit, cls: styles.gHit, label: t('catHit', { count: r.hit }) },
        { key: 'off', count: offTime, cls: styles.gOff, label: t('catOff', { count: offTime }) },
        { key: 'wrong', count: r.wrong, cls: styles.gWrong, label: t('catWrong', { count: r.wrong }) },
        { key: 'missed', count: r.missed, cls: styles.gMissed, label: t('catMissed', { count: r.missed }) },
    ].filter(g => g.count > 0);

    // The one thing to work on: the biggest kind of fault (or a clean pass).
    const focus = (() => {
        if (r.pct >= STRICTNESS[run.strictness].cleanPct) return t('focusClean');
        const worst = [
            { kind: 'wrong', count: r.wrong },
            { kind: 'off', count: offTime },
            { kind: 'missed', count: r.missed },
            { kind: 'extra', count: r.extra },
        ].reduce((a, b) => (b.count > a.count ? b : a));
        switch (worst.kind) {
            case 'wrong': return t('focusWrong');
            case 'missed': return t(isScore ? 'focusMissedScore' : 'focusMissed');
            case 'extra': return t(isScore ? 'focusExtraScore' : 'focusExtra');
            default:
                if (Math.abs(r.meanOffsetMs) >= FOCUS_LEAN_MS) {
                    return r.meanOffsetMs > 0 ? t('focusLate', { ms: r.meanOffsetMs }) : t('focusEarly', { ms: -r.meanOffsetMs });
                }
                return t('focusUneven', { ms: r.spreadMs });
        }
    })();

    return (
        <div className={styles.bar} role="status">
            <div className={styles.top}>
                <div className={styles.score}>
                    <span className={styles.kicker}>{t('title')} · {sourceLabel(run.source)}</span>
                    <strong className={styles.pct}>{r.pct} %</strong>
                </div>

                <div className={styles.breakdown}>
                    <span className={styles.meter} role="img" aria-label={t('meterLabel', { count: r.hit, total: r.notes.length })}>
                        {groups.map(g => (
                            <span key={g.key} className={cx(styles.seg, g.cls)} style={{ flexGrow: g.count }} title={g.label} />
                        ))}
                    </span>
                    <span className={styles.counts}>
                        {groups.map(g => (
                            <span key={g.key} className={styles.count}><span className={cx(styles.swatch, g.cls)} aria-hidden="true" />{g.label}</span>
                        ))}
                        {r.extra > 0 && (
                            <span className={styles.count}><span className={cx(styles.lg, styles.lgExtra)} aria-hidden="true" />{t('catExtra', { count: r.extra })}</span>
                        )}
                    </span>
                </div>

                <button type="button" className={styles.detailsBtn} aria-expanded={open} onClick={() => setOpen(o => !o)}>
                    {open ? t('detailsHide') : t('details')}
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
                        className={cx(styles.chev, open && styles.chevOpen)} aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
                </button>
                {close}
            </div>

            <div className={styles.focusRow}>
                <span className={styles.focus}>{focus}</span>
                {run.analysing && (
                    <span className={styles.analysing}>
                        {t('analysingNotes')}{analysisProgress != null && analysisProgress > 0 && ` ${Math.round(analysisProgress * 100)} %`}
                    </span>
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
                {bars && bars.stats.length > 1 && goodBars > 0 && (
                    <span className={styles.barsGood}>{t('barsGood', { count: goodBars, total: bars.stats.length })}</span>
                )}
            </div>

            {open && (
                <div className={styles.details}>
                    {bars && bars.stats.length > 0 && (
                        <BarMap stats={bars.stats} onSelect={bars.onSelect} title={t('mapTitle')}
                            legend={{ good: t('mapGood'), fair: t('mapFair'), weak: t('mapWeak') }}
                            tipFor={b => [
                                t('barTip', { bar: b.bar + 1, pct: b.pct, hit: b.hit, notes: b.notes }),
                                b.wrong > 0 && t('barTipWrong', { count: b.wrong }),
                                b.extra > 0 && t('barTipExtra', { count: b.extra }),
                                b.plays > 1 && t('barTipPlays', { count: b.plays }),
                                t('barTipSelect'),
                            ].filter(Boolean).join(' · ')} />
                    )}
                    <OffsetStrip result={r} label={t('chartLabel')} earlyLabel={t('early')} lateLabel={t('late')} barsLabel={t('stripBars')}
                        bandLabel={bandLabel} tip={tip} bars={stripBars} />
                    <div className={styles.foot}>
                        <span className={styles.stats}>
                            <span>{lean}</span>
                            <span className={styles.sep}>·</span>
                            <span>{spreadText(t, r.spreadMs, medianTol)}</span>
                            {r.extra > 0 && (<>
                                <span className={styles.sep}>·</span>
                                <span>{t('extraCost', { count: r.extra, pct: extraCost })}</span>
                            </>)}
                            {r.transpose !== 0 && (<>
                                <span className={styles.sep}>·</span>
                                <span className={styles.faint} title={t('transposeHint')}>
                                    {t(r.transpose < 0 ? 'transposeDown' : 'transposeUp', { count: Math.abs(r.transpose) })}
                                </span>
                            </>)}
                            {r.pitchExpected > 0 && r.pitchChecked < r.pitchExpected * PITCH_CHECKED_SHARE && (<>
                                <span className={styles.sep}>·</span>
                                <span className={styles.faint} title={t('pitchPartialHint')}>
                                    {t('pitchPartial', { count: r.pitchChecked, total: r.pitchExpected })}
                                </span>
                            </>)}
                            {r.doubles > 0 && (<>
                                <span className={styles.sep}>·</span>
                                <span className={styles.faint} title={t('doublesHint')}>{t('doubles', { count: r.doubles })}</span>
                            </>)}
                        </span>
                        {isScore && (
                            <span className={styles.legend}>
                                {t('scoreLegend')}
                                <span className={styles.legendItem}><span className={styles.lg} aria-hidden="true" />{t('legendHit')}</span>
                                <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgEarly)} aria-hidden="true" />{t('legendEarly')}</span>
                                <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgLate)} aria-hidden="true" />{t('legendLate')}</span>
                                <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgWrong)} aria-hidden="true" />{t('legendWrong')}</span>
                                <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgMissed)} aria-hidden="true" />{t('legendMissed')}</span>
                                <span className={styles.legendItem}><span className={cx(styles.lg, styles.lgExtra)} aria-hidden="true" />{t('legendExtra')}</span>
                            </span>
                        )}
                        {sync && (
                            <span className={styles.sync}
                                title={sync.auto ? t('syncAutoHint') : t('syncHint')}>
                                <span className={styles.syncLabel}>{t('sync')}</span>
                                <span className={styles.syncSeg} role="radiogroup" aria-label={t('sync')}>
                                    <button type="button" role="radio" aria-checked={sync.auto} className={cx(styles.chip, sync.auto && styles.chipOn)}
                                        onClick={() => sync.onAuto(true)}>{t('syncAuto')}</button>
                                    <button type="button" role="radio" aria-checked={!sync.auto} className={cx(styles.chip, !sync.auto && styles.chipOn)}
                                        onClick={() => sync.onAuto(false)}>{t('syncManual')}</button>
                                </span>
                                {sync.auto ? (
                                    // What auto used on this pass, for reference.
                                    <span className={styles.syncLabel}>{sync.ms === 0 ? '0 ms' : signed(sync.ms)}</span>
                                ) : (<>
                                    <button type="button" className={styles.step} aria-label={tl('scoreOffsetLess')}
                                        disabled={sync.ms <= -SCORE_OFFSET_MAX_MS}
                                        onClick={() => sync.onChange(sync.ms - SCORE_OFFSET_STEP)}>−</button>
                                    <span className={styles.syncValue}>{sync.ms === 0 ? '0 ms' : signed(sync.ms)}</span>
                                    <button type="button" className={styles.step} aria-label={tl('scoreOffsetMore')}
                                        disabled={sync.ms >= SCORE_OFFSET_MAX_MS}
                                        onClick={() => sync.onChange(sync.ms + SCORE_OFFSET_STEP)}>+</button>
                                </>)}
                            </span>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
