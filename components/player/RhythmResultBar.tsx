"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { HelpLink } from '@/components/ui/HelpLink';
import type { RhythmRun, RhythmSource } from '@/hooks/useRhythmEval';
import { SCORE_OFFSET_MAX_MS, SCORE_OFFSET_STEP } from '@/hooks/useLineInput';
import { STRICTNESS, STRICTNESS_LEVELS, toleranceFor, type NoteResult, type RhythmResult, type Strictness } from '@/lib/rhythm';
import { midiNoteName } from '@/lib/noteNames';
import { BAR_PCT, weakSections, type BarLevel, type BarStat } from '@/lib/scoreRhythm';
import { noteTip, signedMs, spreadText } from './rhythmTips';
import { beatProfile, positionLeans, type BeatProfile } from '@/lib/rhythmInsights';
import { coachTips, type CoachTip } from '@/lib/coach';
import type { PassComparison } from '@/lib/passHistory';
import type { PassStatus } from '@/hooks/usePassHistory';
import { formatTakeTime } from '@/lib/take';
import styles from './RhythmResultBar.module.css';

/** Below this average lean the player is "on the click". */
const CENTERED_MS = 5;
/** From this average lean on, "off time" reads as "late/early" rather than "uneven". */
const FOCUS_LEAN_MS = 10;
/** Below this %, the result may be the input's fault rather than the playing: offer the help article. */
const LOW_PCT = 40;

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
/** Share on time of a beat position → the bar colours (same thresholds as the bars). */
const slotLevel = (pct: number): BarLevel => (pct >= BAR_PCT.fair ? 'good' : pct >= BAR_PCT.weak ? 'fair' : 'weak');
const PCT_CLASS: Record<BarLevel, string> = { good: styles.pctGood, fair: styles.pctFair, weak: styles.pctWeak };

/**
 * The pass folded onto one beat: a column per position inside the beat, its
 * average offset as a bar (up = early, down = late) over the margin band, a
 * whisker for how steady it is, and its share on time underneath. A lean that
 * repeats every beat (a sweep's turnaround) reads at a glance.
 */
function BeatProfileChart({ profile, title, hint, earlyLabel, lateLabel, slotLabel, slotTip }: {
    profile: BeatProfile; title: string; hint: string; earlyLabel: string; lateLabel: string;
    slotLabel: (n: number) => string; slotTip: (s: BeatProfile['slots'][number]) => string;
}) {
    const used = profile.slots.filter(s => s.n > 0);
    const tolMax = Math.max(...used.map(s => s.toleranceMs), 1);
    const reach = Math.max(...used.map(s => Math.abs(s.meanMs) + s.spreadMs), tolMax);
    const range = Math.max(tolMax * 1.6, reach * 1.1);
    const y = (ms: number) => 50 + (clampNum(ms, -range, range) / range) * 50;
    return (
        <div className={styles.profile}>
            <span className={styles.mapHead}>
                <span className={styles.mapTitle}>{title}</span>
                <span>{hint}</span>
            </span>
            <div className={styles.profileChart} role="img" aria-label={title}>
                <span className={styles.profileAxis} aria-hidden="true">
                    <span>{earlyLabel}</span>
                    <span>{lateLabel}</span>
                </span>
                <div className={styles.profileCols}>
                    {profile.slots.map(s => (
                        <div key={s.position} className={cx(styles.pcol, !s.n && styles.pcolEmpty)} title={slotTip(s)}>
                            <div className={styles.pplot}>
                                <span className={styles.pcenter} />
                                {s.n > 0 && <>
                                    <span className={styles.pband} style={{ top: `${y(-s.toleranceMs)}%`, bottom: `${100 - y(s.toleranceMs)}%` }} />
                                    <span className={cx(styles.pbar, s.pattern && styles.pbarHot)}
                                        style={{ top: `${Math.min(50, y(s.meanMs))}%`, bottom: `${100 - Math.max(50, y(s.meanMs))}%` }} />
                                    <span className={styles.pwhisker} style={{ top: `${y(s.meanMs - s.spreadMs)}%`, bottom: `${100 - y(s.meanMs + s.spreadMs)}%` }} />
                                    <span className={cx(styles.pdot, s.pattern && styles.pdotHot)} style={{ top: `${y(s.meanMs)}%` }} />
                                </>}
                            </div>
                            <span className={cx(styles.plabel, s.pattern && styles.plabelHot)}>{slotLabel(s.position)}</span>
                            {s.n > 0
                                ? <span className={cx(styles.ppct, PCT_CLASS[slotLevel(s.onTimePct)])}>{s.onTimePct} %</span>
                                : <span className={styles.ppct}>–</span>}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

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
function OffsetStrip({ result, label, earlyLabel, lateLabel, bandLabel, barsLabel, tip, bars, onPlayAt, playTip }: {
    result: RhythmResult; label: string; earlyLabel: string; lateLabel: string; bandLabel: string; barsLabel: string; tip: Tip; bars?: StripBars;
    /** A recorded take: clicking a mark plays it from just before (the Listen button is the keyboard path). */
    onPlayAt?: (time: number) => void; playTip?: string;
}) {
    const withPlay = (text: string) => (onPlayAt && playTip ? `${text} · ${playTip}` : text);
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
                    <span key={i} title={withPlay(tip(e.note))} onClick={onPlayAt && (() => onPlayAt(e.time))}
                        className={cx(styles.dot, e.note.status === 'missed' ? styles.dotMissed
                            : e.note.status === 'wrong' ? styles.dotWrong : e.note.status !== 'hit' && styles.dotOut,
                            onPlayAt && styles.playable)}
                        style={{ left: `${x(i)}%`, top: `${e.note.offsetMs === null ? 50 : y(units(e.note))}%` }} />
                ) : (
                    <span key={i} title={withPlay(tip(null))} onClick={onPlayAt && (() => onPlayAt(e.time))}
                        className={cx(styles.cross, onPlayAt && styles.playable)} style={{ left: `${x(i)}%` }} />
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
    /** How strict the scoring is; changing it re-scores the pass shown. */
    onStrictness?: (s: Strictness) => void;
    /** Guitar Pro runs: how far the note check got (0–1) while it runs. */
    analysisProgress?: number | null;
    /** Earlier passes of this exercise at the same tempo (saved history), to put this one in context. */
    comparison?: PassComparison | null;
    /** Whether the pass went to the history (a partial one doesn't), and taking it out again. */
    saveStatus?: PassStatus;
    onDiscard?: () => void;
    /** Metronome runs: the recorded take, to hear the pass back against the click. */
    take?: {
        playing: boolean;
        /** Seconds into the take, and its length. */
        position: number;
        duration: number;
        withClick: boolean;
        onToggle: () => void;
        onToggleClick: () => void;
        /** Play from just before this moment of the pass (AudioContext time). */
        onPlayAt: (time: number) => void;
    };
    /** Guitar Pro runs: the pass bar by bar; weak sections can be selected on the score. */
    bars?: {
        stats: BarStat[]; barOf: (n: NoteResult) => number | undefined; onSelect: (from: number, to: number) => void;
        /** String each single note is played on, for the coach's string-change rule. */
        stringOf?: (n: NoteResult) => number | null | undefined;
    };
    /** Development only: save the pass (audio and analysis) for scripts/analyzer-lab.mjs; resolves to where. */
    onExport?: () => Promise<string>;
}

/** Development only: saves the pass for scripts/analyzer-lab.mjs (no translations: never shown to users). */
function ExportPassButton({ onExport }: { onExport: () => Promise<string> }) {
    const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const [where, setWhere] = useState('');
    return (
        <button type="button" className={cx(styles.chip, state === 'saved' && styles.chipOn)} disabled={state === 'saving'}
            title={where || 'Dev: save this pass to .analyzer/takes/ for scripts/analyzer-lab.mjs'}
            onClick={() => { setState('saving'); onExport().then(w => { setWhere(w); setState('saved'); }, e => { console.warn('[export pass]', e); setState('error'); }); }}>
            {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved ✓' : state === 'error' ? 'Export failed' : 'Export pass'}
        </button>
    );
}

/** Weak sections listed under the result (worst first). */
const MAX_SECTIONS = 3;
/** Below this share of notes with a heard pitch, say the pitch was only partly checked. */
const PITCH_CHECKED_SHARE = 0.8;

export function RhythmResultBar({ run, onDismiss, onOpenSettings, sync, bars, analysisProgress, onStrictness, comparison, take, saveStatus = 'none', onDiscard, onExport }: RhythmResultBarProps) {
    const t = useTranslations('LineInput.result');
    const tl = useTranslations('LineInput');
    const tHelp = useTranslations('Help.links');
    const helpLink = (
        <HelpLink article="evaluation" section="mismatch" className={styles.helpLink} title={tHelp('notRightHint')}>
            {tHelp('notRight')}
        </HelpLink>
    );
    // The numbers behind the summary (strip, spread, legend, sync), folded away until asked for.
    const [open, setOpen] = useState(false);
    // Which part of the analysis is shown (kept between passes).
    const [tab, setTab] = useState<'tips' | 'beat' | 'bars' | 'notes'>('tips');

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

    if (run.kind === 'analysing') {
        return (
            <div className={cx(styles.bar, styles.slim)} role="status">
                <span className={styles.kicker}>{t('title')}</span>
                <span className={cx(styles.message, styles.analysing)}>
                    {t('analysingPass')}{analysisProgress != null && analysisProgress > 0 && ` ${Math.round(analysisProgress * 100)} %`}
                </span>
                {close}
            </div>
        );
    }

    if (run.kind !== 'result') {
        return (
            <div className={cx(styles.bar, styles.slim)} role="status">
                <span className={styles.kicker}>{t('title')}</span>
                <span className={styles.message}>{run.kind === 'uncalibrated' ? t('uncalibrated') : t('tooFew')}</span>
                <button type="button" className={styles.secondary} onClick={onOpenSettings}>
                    {run.kind === 'uncalibrated' ? t('calibrateNow') : t('openSettings')}
                </button>
                {run.kind !== 'uncalibrated' && helpLink}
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

    // The pass folded onto one beat, and the positions that stand out in it.
    const profile = beatProfile(r.notes);
    const leans = positionLeans(r.notes);
    const profileChart = profile && (
        <BeatProfileChart profile={profile} title={t('profileTitle')}
            hint={[
                t('profileHint', { beats: profile.beats, perBeat: profile.perBeat }),
                profile.skipped > 0 && t('profileSkipped', { count: profile.skipped }),
            ].filter(Boolean).join(' · ')}
            earlyLabel={t('early')} lateLabel={t('late')} slotLabel={n => t('slotN', { n })}
            slotTip={s => (s.n ? t('slotTip', { n: s.position, ms: signedMs(s.meanMs), spread: s.spreadMs, pct: s.onTimePct }) : t('slotEmpty', { n: s.position }))} />
    );

    // The one thing to work on: the biggest kind of fault (or a clean pass).
    // The coach: plain-language tips from rules that can always be checked, most important first.
    const cleanPct = STRICTNESS[run.strictness].cleanPct;
    const tips = coachTips({ result: r, stringOf: bars?.stringOf, weakest: sections[0] ?? null, cleanPct });
    const dirWord = (d: 'late' | 'early') => t(d === 'late' ? 'patternLate' : 'patternEarly');
    const where = (from: number, to: number) => (from === to ? t('weakBar', { bar: from + 1 }) : t('weakBars', { from: from + 1, to: to + 1 }));
    const tipText = (tip: CoachTip): string => {
        switch (tip.id) {
            case 'drift': return t(tip.dir === 'late' ? 'coachDriftLate' : 'coachDriftEarly', { from: signedMs(tip.fromMs), to: signedMs(tip.toMs) });
            case 'pattern': return tip.position2
                ? t('coachPatternTwo', { n: tip.position, dir: dirWord(tip.dir), ms: signedMs(tip.ms), m: tip.position2, dir2: dirWord(tip.dir2!), ms2: signedMs(tip.ms2!) })
                : t('coachPatternOne', { n: tip.position, dir: dirWord(tip.dir), ms: signedMs(tip.ms) });
            case 'strings': return t('coachStrings', { a: tip.crossPct, b: tip.samePct });
            case 'fast': return t('coachFast', { a: tip.fastPct, b: tip.restPct });
            case 'section': return t('coachSection', { where: where(tip.from, tip.to), pct: tip.pct });
            case 'wrongPitch': return tip.heard !== null
                ? t('coachWrongPitch', { note: midiNoteName(tip.note, names), heard: midiNoteName(tip.heard, names) })
                : t('coachWrongPitchUnknown', { note: midiNoteName(tip.note, names) });
            case 'extras': return t('coachExtras', { count: tip.count });
            case 'lean': return t(tip.dir === 'late' ? 'coachLate' : 'coachEarly', { ms: signedMs(tip.ms) });
            case 'uneven': return t('coachUneven', { ms: tip.ms });
            case 'missed': return t('coachMissed', { count: tip.count });
            case 'steady': return t('coachSteady', { ms: tip.ms });
            case 'tempoUp': return t('coachTempoUp');
            case 'tempoDown': return t('coachTempoDown');
        }
    };
    const clean = r.pct >= cleanPct;
    const scope = run.scope;
    const partial = !scope.complete;
    const lead = !clean && tips.length && tips[0].id !== 'tempoUp' && tips[0].id !== 'tempoDown' ? tips[0] : null;
    // A clean pass already says "go up 5 BPM" in its headline.
    const allTips = clean ? tips.filter(tp => tp.id !== 'tempoUp') : tips;

    const focus = lead ? tipText(lead) : (() => {
        // Clean, but over a bar or two: no "go up 5 BPM" until the whole thing is played.
        if (clean && partial) return t(scope.bars ? 'focusCleanPartialScore' : 'focusCleanPartial');
        if (clean) return t('focusCleanUp');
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
            default: {
                // A lean that repeats at the same place in every beat says more than an average.
                if (leans.length) {
                    const part = (l: (typeof leans)[number]) => ({ n: l.position, dir: t(l.meanMs > 0 ? 'patternLate' : 'patternEarly'), ms: signedMs(l.meanMs) });
                    return leans.length > 1
                        ? t('focusPatternTwo', { ...part(leans[0]), m: leans[1].position, dir2: part(leans[1]).dir, ms2: part(leans[1]).ms })
                        : t('focusPatternOne', part(leans[0]));
                }
                if (Math.abs(r.meanOffsetMs) >= FOCUS_LEAN_MS) {
                    return r.meanOffsetMs > 0 ? t('focusLate', { ms: r.meanOffsetMs }) : t('focusEarly', { ms: -r.meanOffsetMs });
                }
                return t('focusUneven', { ms: r.spreadMs });
            }
        }
    })();

    // How strict the scoring is: a setting, so it lives with the analysis rather than on the result.
    const strictnessControl = onStrictness && (() => {
        const level = STRICTNESS[run.strictness];
        const hint = tl('strictHint', {
            fast: Math.round(toleranceFor(level, 0.125)), slow: Math.round(toleranceFor(level, 1)), pct: level.cleanPct,
        });
        return (
            <span className={styles.strictness} title={hint}>
                <span className={styles.syncLabel}>{tl('strictness')}</span>
                <span className={styles.syncSeg} role="radiogroup" aria-label={tl('strictness')}>
                    {STRICTNESS_LEVELS.map(s => (
                        <button key={s} type="button" role="radio" aria-checked={run.strictness === s}
                            className={cx(styles.chip, run.strictness === s && styles.chipOn)} onClick={() => onStrictness(s)}>
                            {tl(`strict.${s}`)}
                        </button>
                    ))}
                </span>
            </span>
        );
    })();

    // Folded: just the difference with the last pass next to the %; the sentence in the analysis.
    const compare = comparison && comparison.lastPct !== null ? {
        delta: Math.round(r.pct) - comparison.lastPct,
        detail: [
            t('compareLast', { bpm: comparison.bpm, pct: comparison.lastPct }),
            comparison.count > 1 && t('compareBest', { pct: comparison.bestPct ?? 0 }),
        ].filter(Boolean).join(' · '),
    } : null;

    return (
        <div className={styles.bar} role="status">
            <div className={styles.top}>
                <div className={styles.score}>
                    <span className={styles.kicker}>
                        {t('title')} · {sourceLabel(run.source)}
                        {scope.bars?.section && ` · ${scope.bars.name ?? where(scope.bars.from, scope.bars.to)}`}
                    </span>
                    <span className={styles.pctRow}>
                        <strong className={cx(styles.pct, partial && styles.pctPartial)}>{r.pct} %</strong>
                        {compare && (
                            <span className={styles.compare} title={compare.detail} aria-label={compare.detail}>
                                {compare.delta === 0 ? '=' : <span className={styles.compareDelta}>{compare.delta > 0 ? `+${compare.delta}` : compare.delta}</span>}
                            </span>
                        )}
                    </span>
                    {saveStatus === 'partial' && (
                        <span className={cx(styles.saveLine, styles.savePartial)}
                            title={t(scope.bars ? 'partialHintScore' : 'partialHint', { min: scope.beats?.min ?? 0 })}>
                            {scope.bars
                                ? t('partialBars', { played: scope.bars.played, total: scope.bars.total })
                                : t('partialBeats', { played: scope.beats?.played ?? 0, min: scope.beats?.min ?? 0 })}
                        </span>
                    )}
                    {saveStatus === 'saved' && (
                        <span className={styles.saveLine}>
                            {t('saved')}
                            {onDiscard && (
                                <button type="button" className={styles.discard} onClick={onDiscard} title={t('discardHint')}>
                                    {t('discard')}
                                </button>
                            )}
                        </span>
                    )}
                    {saveStatus === 'discarded' && <span className={styles.saveLine}>{t('discarded')}</span>}
                </div>

                <div className={cx(styles.focusRow, styles.focusInline)}>
                    <span className={styles.focus}>{focus}</span>
                    {!run.analysing && r.pct < LOW_PCT && helpLink}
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
                    {bars && bars.stats.length > 1 && goodBars > 0 && goodBars < bars.stats.length && (
                        <span className={styles.barsGood}>{t('barsGood', { count: goodBars, total: bars.stats.length })}</span>
                    )}
                </div>

                {take && (
                    <span className={styles.listen}>
                        <button type="button" className={styles.secondary} onClick={take.onToggle} aria-pressed={take.playing}
                            title={t('listenHint')}>
                            {take.playing ? (
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>
                            ) : (
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
                            )}
                            {take.playing ? t('listenStop') : t('listen')}
                            <span className={styles.listenTime}>
                                {take.playing ? `${formatTakeTime(take.position)} / ${formatTakeTime(take.duration)}` : formatTakeTime(take.duration)}
                            </span>
                        </button>
                        <button type="button" className={cx(styles.chip, take.withClick && styles.chipOn)} aria-pressed={take.withClick}
                            title={t('listenClickHint')} onClick={take.onToggleClick}>
                            {t('listenClick')}
                        </button>
                    </span>
                )}
                {onExport && <ExportPassButton key={run.id} onExport={onExport} />}

                <button type="button" className={styles.detailsBtn} aria-expanded={open} onClick={() => setOpen(o => !o)}>
                    {open ? t('detailsHide') : t('details')}
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
                        className={cx(styles.chev, open && styles.chevOpen)} aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
                </button>
                {close}
            </div>

            {open && (() => {
                // The analysis, one view at a time: the coach's tips, the beat, bar by bar, note by note.
                const tabs: { id: typeof tab; label: string; hot?: boolean }[] = [];
                // Only when there's more than the headline already says.
                if (allTips.length > (lead ? 1 : 0)) tabs.push({ id: 'tips', label: t('tabTips') });
                if (profile) tabs.push({ id: 'beat', label: t('tabBeat'), hot: leans.length > 0 });
                if (bars && bars.stats.length > 0) tabs.push({ id: 'bars', label: t('tabBars') });
                tabs.push({ id: 'notes', label: t('tabNotes') });
                const shown = tabs.some(x => x.id === tab) ? tab : tabs[0].id;
                return (
                <div className={styles.details}>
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
                        {compare && <span className={styles.compareLine}>{compare.detail}</span>}
                    </div>
                    <div className={styles.detailsHead}>
                    <span className={styles.tabs} role="tablist">
                        {tabs.map(x => (
                            <button key={x.id} type="button" role="tab" aria-selected={shown === x.id}
                                className={cx(styles.tab, shown === x.id && styles.tabOn)} onClick={() => setTab(x.id)}>
                                {x.label}{x.hot && <span className={styles.tabDot} aria-hidden="true" />}
                            </button>
                        ))}
                    </span>
                    {strictnessControl}
                    </div>
                    {shown === 'tips' && (
                        <ol className={styles.coach}>
                            {allTips.map(tip => <li key={tip.id}>{tipText(tip)}</li>)}
                        </ol>
                    )}
                    {shown === 'beat' && profileChart}
                    {shown === 'bars' && bars && bars.stats.length > 0 && (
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
                    {shown === 'notes' && (<>
                    <OffsetStrip result={r} label={t('chartLabel')} earlyLabel={t('early')} lateLabel={t('late')} barsLabel={t('stripBars')}
                        bandLabel={bandLabel} tip={tip} bars={stripBars} onPlayAt={take?.onPlayAt} playTip={t('tipListen')} />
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
                    </>)}
                    <div className={styles.detailsFoot}>{helpLink}</div>
                </div>
                );
            })()}
        </div>
    );
}
