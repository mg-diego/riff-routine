"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import type { Block } from '@/lib/theory/types';
import { playRhythm } from '@/lib/theory/audio';
import { Rich } from './Rich';
import styles from './theory.module.css';

type RhythmBlock = Extract<Block, { type: 'rhythm' }>;

type Value = 'w' | 'h' | 'q' | 'e' | 's' | 'te';
interface Event {
    value: Value;
    dotted: boolean;
    rest: boolean;
    /** Tied to the next event (the next one doesn't sound again). */
    tie: boolean;
    /** Start and length in quarter notes. */
    at: number;
    length: number;
    bar: number;
}

const BASE: Record<Value, number> = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, te: 1 / 3 };
const TIME: Record<NonNullable<RhythmBlock['time']>, { bar: number; beat: number; top: string; bottom: string }> = {
    '4/4': { bar: 4, beat: 1, top: '4', bottom: '4' },
    '3/4': { bar: 3, beat: 1, top: '3', bottom: '4' },
    '2/4': { bar: 2, beat: 1, top: '2', bottom: '4' },
    '6/8': { bar: 3, beat: 1.5, top: '6', bottom: '8' },
};
type TimeSig = (typeof TIME)[keyof typeof TIME];
const REST_GLYPH: Record<Value, string> = { w: '𝄻', h: '𝄼', q: '𝄽', e: '𝄾', s: '𝄿', te: '𝄾' };
const MUSIC_FONT = "'Segoe UI Symbol', 'Noto Music', 'Apple Symbols', serif";

/** Parses the token string ("q e. s | h_ q r q") into timed events. */
export function parseRhythm(notes: string): Event[] {
    const events: Event[] = [];
    let at = 0;
    let bar = 0;
    for (const raw of notes.trim().split(/\s+/)) {
        if (raw === '|') { bar++; continue; }
        const m = /^(r)?(w|h|q|te|e|s)(\.)?(_)?$/.exec(raw);
        if (!m) continue;
        const value = m[2] as Value;
        const length = BASE[value] * (m[3] ? 1.5 : 1);
        events.push({ value, dotted: !!m[3], rest: !!m[1], tie: !!m[4], at, length, bar });
        at += length;
    }
    return events;
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** Counting syllable for an onset: beat number, "y" (the "and"), "e"/"a" for 16ths; 6/8 counts eighths. */
function countLabel(pos: number, time: RhythmBlock['time']): string {
    if (time === '6/8') {
        const eighth = pos / 0.5;
        return near(eighth, Math.round(eighth)) ? String(Math.round(eighth) + 1) : '·';
    }
    const beat = Math.floor(pos + 1e-6);
    const frac = pos - beat;
    if (near(frac, 0)) return String(beat + 1);
    if (near(frac, 0.5)) return 'y';
    if (near(frac, 0.25)) return 'e';
    if (near(frac, 0.75)) return 'a';
    return '·';
}

const Q_W = 64; // horizontal space per quarter note
const LEFT = 42;
const BAR_GAP = 16;
const LINE_Y = 52;
const STEM = 30;
/** Bars per line: long rhythms wrap so they stay readable on a phone. */
const BARS_PER_LINE = 2;

interface LineProps {
    events: Event[];
    /** Start of the line in quarters. */
    from: number;
    bars: number;
    ts: TimeSig;
    time: RhythmBlock['time'];
    count: boolean;
    showTime: boolean;
    last: boolean;
    label: string;
}

/** One line of notation (up to BARS_PER_LINE bars). */
function RhythmLine({ events, from, bars, ts, time, count, showTime, last, label }: LineProps) {
    const rel = (at: number) => at - from;
    const xOf = (at: number) => LEFT + rel(at) * Q_W + Math.floor(rel(at) / ts.bar + 1e-6) * BAR_GAP + 12;
    // Every line is as wide as a full one, so all lines scale the same on small screens
    const width = LEFT + BARS_PER_LINE * ts.bar * Q_W + BARS_PER_LINE * BAR_GAP + 24;
    const height = LINE_Y + (count ? 36 : 18);
    const stemTop = LINE_Y - STEM;
    const lineEnd = LEFT + bars * ts.bar * Q_W + bars * BAR_GAP;

    // Beam groups: consecutive sounding 8ths/16ths/triplets inside the same beat
    const beamable = (e: Event) => !e.rest && (e.value === 'e' || e.value === 's' || e.value === 'te');
    const groups: Event[][] = [];
    let current: Event[] = [];
    let currentBeat = -1;
    events.forEach(e => {
        const beatIdx = Math.floor(e.at / ts.beat + 1e-6);
        if (beamable(e) && (current.length === 0 || beatIdx === currentBeat)) {
            current.push(e);
        } else {
            if (current.length) groups.push(current);
            current = beamable(e) ? [e] : [];
        }
        currentBeat = beatIdx;
    });
    if (current.length) groups.push(current);
    const beamed = new Set(groups.filter(g => g.length > 1).flat());

    return (
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label}
            style={{ color: 'var(--text)', maxWidth: '100%', height: 'auto', display: 'block' }}>
            <line x1={8} x2={lineEnd + 10} y1={LINE_Y} y2={LINE_Y} stroke="var(--line-strong)" strokeWidth={1.2} />
            {showTime && (
                <>
                    <text x={22} y={LINE_Y - 3} textAnchor="middle" fontSize={15} fontWeight={700} fill="currentColor">{ts.top}</text>
                    <text x={22} y={LINE_Y + 14} textAnchor="middle" fontSize={15} fontWeight={700} fill="currentColor">{ts.bottom}</text>
                </>
            )}
            {Array.from({ length: bars }).map((_, b) => {
                const x = LEFT + (b + 1) * ts.bar * Q_W + b * BAR_GAP + BAR_GAP / 2 + 4;
                return <line key={`b${b}`} x1={x} x2={x} y1={LINE_Y - 16} y2={LINE_Y + 16} stroke="currentColor" strokeWidth={last && b === bars - 1 ? 2.4 : 1} />;
            })}

            {events.map((e, i) => {
                const x = xOf(e.at);
                if (e.rest) {
                    return <text key={i} x={x} y={LINE_Y + 8} textAnchor="middle" fontSize={28} fontFamily={MUSIC_FONT} fill="currentColor">{REST_GLYPH[e.value]}</text>;
                }
                const hollow = e.value === 'w' || e.value === 'h';
                const flags = beamed.has(e) ? 0 : e.value === 's' ? 2 : e.value === 'e' || e.value === 'te' ? 1 : 0;
                const tieTo = e.tie ? (events[i + 1] ? xOf(events[i + 1].at) - 2 : lineEnd) : null;
                return (
                    <g key={i}>
                        <ellipse cx={x} cy={LINE_Y} rx={6} ry={4.3} transform={`rotate(-20 ${x} ${LINE_Y})`}
                            fill={hollow ? 'none' : 'currentColor'} stroke="currentColor" strokeWidth={hollow ? 1.6 : 1} />
                        {e.value !== 'w' && <line x1={x + 5.4} x2={x + 5.4} y1={LINE_Y - 1.5} y2={stemTop} stroke="currentColor" strokeWidth={1.3} />}
                        {Array.from({ length: flags }).map((_, f) => (
                            <path key={f} d={`M ${x + 5.4} ${stemTop + f * 6} q 9 6 6 16`} fill="none" stroke="currentColor" strokeWidth={1.6} />
                        ))}
                        {e.dotted && <circle cx={x + 11} cy={LINE_Y - 2} r={1.8} fill="currentColor" />}
                        {tieTo !== null && (
                            <path d={`M ${x + 2} ${LINE_Y + 7} Q ${(x + tieTo) / 2} ${LINE_Y + 17} ${tieTo} ${LINE_Y + 7}`} fill="none" stroke="currentColor" strokeWidth={1.2} />
                        )}
                    </g>
                );
            })}

            {groups.filter(g => g.length > 1).map((g, gi) => {
                const x1 = xOf(g[0].at) + 5.4;
                const x2 = xOf(g[g.length - 1].at) + 5.4;
                return (
                    <g key={`g${gi}`}>
                        <rect x={x1} y={stemTop} width={x2 - x1} height={4} fill="currentColor" />
                        {g.map((e, k) => {
                            if (e.value !== 's') return null;
                            const sx = xOf(e.at) + 5.4;
                            if (g[k + 1]?.value === 's') return <rect key={k} x={sx} y={stemTop + 6} width={xOf(g[k + 1].at) + 5.4 - sx} height={4} fill="currentColor" />;
                            if (g[k - 1]?.value === 's') return null;
                            return <rect key={k} x={k === g.length - 1 ? sx - 9 : sx} y={stemTop + 6} width={9} height={4} fill="currentColor" />;
                        })}
                        {g[0].value === 'te' && <text x={(x1 + x2) / 2} y={stemTop - 5} textAnchor="middle" fontSize={11} fontStyle="italic" fill="currentColor">3</text>}
                    </g>
                );
            })}

            {count && events.map((e, i) => (
                <text key={`c${i}`} x={xOf(e.at)} y={LINE_Y + 30} textAnchor="middle" fontSize={11} fill={e.rest ? 'var(--faint)' : 'var(--muted)'}>
                    {countLabel(e.at - e.bar * ts.bar, time)}
                </text>
            ))}
        </svg>
    );
}

/** Rhythm notation (beams, ties, triplets, rests, counting), wrapped every two bars and playable with a click. */
export function Rhythm({ notes, time = '4/4', bpm = 80, count = true, swing, caption }: RhythmBlock) {
    const t = useTranslations('Theory');
    const [playing, setPlaying] = useState(false);
    const ts = TIME[time];
    const events = parseRhythm(notes);
    const total = events.reduce((s, e) => s + e.length, 0);
    const bars = Math.max(1, Math.ceil(total / ts.bar - 1e-6));
    const lines = Array.from({ length: Math.ceil(bars / BARS_PER_LINE) }, (_, l) => {
        const first = l * BARS_PER_LINE;
        const n = Math.min(BARS_PER_LINE, bars - first);
        return { first, n, events: events.filter(e => e.bar >= first && e.bar < first + n) };
    });

    const play = () => {
        // Sounding onsets; tied notes extend the previous one; swing delays off-beat 8ths
        const onsets: { at: number; length: number }[] = [];
        events.forEach((e, i) => {
            if (e.rest) return;
            if (i > 0 && events[i - 1].tie && !events[i - 1].rest) { onsets[onsets.length - 1].length += e.length; return; }
            const off = swing && e.value === 'e' && near(e.at % 1, 0.5) ? 1 / 6 : 0;
            onsets.push({ at: e.at + off, length: e.length });
        });
        setPlaying(true);
        const secs = playRhythm(onsets, total, ts.bar, ts.beat, bpm);
        window.setTimeout(() => setPlaying(false), secs * 1000);
    };

    return (
        <figure className={styles.figure}>
            <div className={styles.staffWrap}>
                {lines.map((line, l) => (
                    <RhythmLine key={l} events={line.events} from={line.first * ts.bar} bars={line.n} ts={ts} time={time} count={count}
                        showTime={l === 0} last={l === lines.length - 1} label={notes} />
                ))}
            </div>
            <figcaption className={styles.caption}>
                <button type="button" className={cx(styles.play, playing && styles.playing)} onClick={play} disabled={playing}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg>
                    {t('listen')}
                </button>
                <span>{t('rhythm.countIn', { bpm })}</span>
                {caption && <Rich text={caption} />}
            </figcaption>
        </figure>
    );
}
