"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import * as Tone from 'tone';
import { useAudioSynth } from '@/hooks/useAudioSynth';
import { getChordData } from '@/app/actions/chords';
import { SHARP_NOTES } from '@/lib/constants';
import { prettyNote, strumVoicing } from '@/lib/harmony';
import { positionNotes, sortPositions, toPositionData, type ChordPositionData } from '@/lib/chordVoicing';
import {
    EAR_LEVELS, EAR_MODES, INTERVAL_SEMITONES, degreeChords, keyName, midiToNote, newQuestion,
    qualityVoicing, recordAnswer, type EarMode, type EarQuestion, type IntervalDirection, type SessionStats,
} from '@/lib/earTraining';
import { MiniFretboard } from '@/components/player/MiniFretboard';
import { cx } from '@/lib/cx';
import styles from './EarTrainingPanel.module.css';

type Status = 'idle' | 'success' | 'error';

const DIRECTIONS: IntervalDirection[] = ['up', 'down', 'together'];
const CHORD_SYMBOL: Record<string, string> = {
    major: '', m: 'm', sus2: 'sus2', sus4: 'sus4', '5': '5', '7': '7', m7: 'm7', maj7: 'maj7',
    dim: 'dim', aug: 'aug', m7b5: 'm7♭5',
};
const BEST_KEY = 'ear-training-best';

// Best streak per mode, kept in this browser (a per-viewer convenience; the panel works without it).
const bestListeners = new Set<() => void>();
const subscribeBest = (listener: () => void) => { bestListeners.add(listener); return () => { bestListeners.delete(listener); }; };
const readBestRaw = () => { try { return window.localStorage.getItem(BEST_KEY) ?? '{}'; } catch { return '{}'; } };
const parseBest = (raw: string): Record<string, number> => { try { return JSON.parse(raw); } catch { return {}; } };
const writeBest = (best: Record<string, number>) => {
    try { window.localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch { /* storage unavailable */ }
    bestListeners.forEach(l => l());
};

export function EarTrainingPanel() {
    const t = useTranslations('EarTrainingPanel');
    const { playNotesAt, isLoaded } = useAudioSynth();

    const [mode, setMode] = useState<EarMode>('chords');
    const [levelIdx, setLevelIdx] = useState<Record<EarMode, number>>({ intervals: 0, chords: 0, degrees: 0 });
    const [direction, setDirection] = useState<IntervalDirection>('up');
    const level = EAR_LEVELS[mode][levelIdx[mode]];
    const statsKey = `${mode}-${level.id}`;

    const [question, setQuestion] = useState<EarQuestion>(() => newQuestion('chords', EAR_LEVELS.chords[0], null));
    const [status, setStatus] = useState<Status>('idle');
    const [chosen, setChosen] = useState<string | null>(null);
    const [hasPlayed, setHasPlayed] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);

    const [stats, setStats] = useState<Record<string, SessionStats>>({});
    const [confusions, setConfusions] = useState<Record<string, Record<string, number>>>({});
    const [streak, setStreak] = useState(0);
    const bestRaw = useSyncExternalStore(subscribeBest, readBestRaw, () => '{}');
    const best = useMemo(() => parseBest(bestRaw), [bestRaw]);

    // ── Sound ────────────────────────────────────────────────
    const voicingCache = useRef(new Map<string, ChordPositionData | null>());
    const [diagram, setDiagram] = useState<ChordPositionData | null>(null);
    const playingTimer = useRef<number | null>(null);

    const chordVoicing = useCallback(async (rootPc: number, quality: string) => {
        const key = `${rootPc}|${quality}`;
        if (!voicingCache.current.has(key)) {
            try {
                const data = await getChordData(SHARP_NOTES[rootPc], quality);
                voicingCache.current.set(key, data?.positions?.length ? toPositionData(sortPositions(data.positions)[0]) : null);
            } catch {
                voicingCache.current.set(key, null);
            }
        }
        return voicingCache.current.get(key) ?? null;
    }, []);

    /** Plays one option of the current question (the answer, or another one to compare). */
    const playOption = useCallback(async (q: EarQuestion, option: string, withContext = false) => {
        await Tone.start();
        const start = Tone.now() + 0.05;
        let length = 1.4;

        if (q.mode === 'intervals') {
            const low = q.base;
            const high = low + (INTERVAL_SEMITONES[option] ?? 0);
            const [a, b] = direction === 'down' ? [high, low] : [low, high];
            if (direction === 'together') {
                playNotesAt([midiToNote(low), midiToNote(high)], start, { strum: 0, duration: 1.6, velocity: 0.8 });
            } else {
                playNotesAt([midiToNote(a)], start, { duration: 1.1, velocity: 0.85 });
                playNotesAt([midiToNote(b)], start + 0.75, { duration: 1.3, velocity: 0.85 });
                length = 2;
            }
        } else if (q.mode === 'chords') {
            const voicing = await chordVoicing(q.base, option);
            const notes = voicing ? positionNotes(voicing) : qualityVoicing(q.base, option);
            playNotesAt(notes, Tone.now() + 0.05, { strum: 0.035, duration: 2.2 });
            if (option === q.answer) setDiagram(voicing);
        } else {
            const chords = degreeChords(q.base);
            let at = start;
            if (withContext) {
                // I – IV – V – I sets the key before the chord to recognise.
                [0, 3, 4, 0].forEach(d => {
                    playNotesAt(strumVoicing(chords[d]), at, { strum: 0.02, duration: 0.6, velocity: 0.6 });
                    at += 0.6;
                });
                at += 0.6;
            }
            const target = chords[Number(option)];
            if (target) playNotesAt(strumVoicing(target), at, { strum: 0.03, duration: 2 });
            length = at - start + 1.6;
        }

        setIsPlaying(true);
        if (playingTimer.current) window.clearTimeout(playingTimer.current);
        playingTimer.current = window.setTimeout(() => setIsPlaying(false), length * 1000);
    }, [direction, playNotesAt, chordVoicing]);

    useEffect(() => () => { if (playingTimer.current) window.clearTimeout(playingTimer.current); }, []);

    // ── Flow ─────────────────────────────────────────────────
    const listen = useCallback((withContext = true) => {
        playOption(question, question.answer, withContext);
        setHasPlayed(true);
    }, [playOption, question]);

    const resetTo = (nextMode: EarMode, nextLevelIdx: number) => {
        setQuestion(newQuestion(nextMode, EAR_LEVELS[nextMode][nextLevelIdx], null));
        setStatus('idle');
        setChosen(null);
        setHasPlayed(false);
        setDiagram(null);
        setStreak(0);
    };

    const chooseMode = (m: EarMode) => { setMode(m); resetTo(m, levelIdx[m]); };
    const chooseLevel = (idx: number) => { setLevelIdx(prev => ({ ...prev, [mode]: idx })); resetTo(mode, idx); };

    /** Next question, played straight away (the click that asks for it unlocks audio). */
    const next = useCallback(() => {
        const q = newQuestion(mode, level, question);
        setQuestion(q);
        setStatus('idle');
        setChosen(null);
        setDiagram(null);
        setHasPlayed(true);
        playOption(q, q.answer, true);
    }, [mode, level, question, playOption]);

    const answer = useCallback((option: string) => {
        if (!hasPlayed) return;
        if (status !== 'idle') {
            // After answering, options are for comparing by ear.
            playOption(question, option, false);
            return;
        }
        const ok = option === question.answer;
        setChosen(option);
        setStatus(ok ? 'success' : 'error');
        setStats(prev => ({ ...prev, [statsKey]: recordAnswer(prev[statsKey] ?? {}, question.answer, ok) }));
        if (ok) {
            const s = streak + 1;
            setStreak(s);
            if (s > (best[mode] ?? 0)) writeBest({ ...best, [mode]: s });
        } else {
            setStreak(0);
            setConfusions(prev => {
                const forLevel = { ...(prev[statsKey] ?? {}) };
                const pair = `${question.answer}>${option}`;
                forLevel[pair] = (forLevel[pair] ?? 0) + 1;
                return { ...prev, [statsKey]: forLevel };
            });
        }
        // Chords show their diagram on reveal; make sure it's loaded even if never played.
        if (question.mode === 'chords' && !diagram) {
            chordVoicing(question.base, question.answer).then(setDiagram);
        }
    }, [hasPlayed, status, question, statsKey, streak, best, mode, playOption, chordVoicing, diagram]);

    // Keyboard: space repeats, digits answer, Enter moves on.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
            if (e.key === ' ') { e.preventDefault(); listen(mode === 'degrees'); }
            else if (e.key === 'Enter' && status !== 'idle') { e.preventDefault(); next(); }
            else if (/^[1-9]$/.test(e.key)) {
                const opt = level.options[Number(e.key) - 1];
                if (opt !== undefined) answer(opt);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [listen, next, answer, level, status, mode]);

    // ── Labels ───────────────────────────────────────────────
    const keyChords = useMemo(() => (question.mode === 'degrees' ? degreeChords(question.base) : []), [question]);
    const labelOf = (option: string) => {
        if (mode === 'intervals') return t(`intervals.${option}`);
        if (mode === 'chords') return t(`chords.${option}`);
        return keyChords[Number(option)]?.roman ?? option;
    };

    const levelStats = stats[statsKey] ?? {};
    const totals = Object.values(levelStats).reduce((acc, s) => ({ asked: acc.asked + s.asked, correct: acc.correct + s.correct }), { asked: 0, correct: 0 });
    const topConfusion = Object.entries(confusions[statsKey] ?? {}).sort((a, b) => b[1] - a[1])[0];

    const reveal = (() => {
        if (status === 'idle') return null;
        if (question.mode === 'intervals') {
            const semis = INTERVAL_SEMITONES[question.answer];
            const [a, b] = direction === 'down'
                ? [question.base + semis, question.base] : [question.base, question.base + semis];
            return (
                <div className={styles.revealBody}>
                    <span className={styles.revealName}>{t(`intervals.${question.answer}`)}</span>
                    <span className={styles.revealMeta}>
                        {prettyNote(midiToNote(a))} {direction === 'together' ? '+' : '→'} {prettyNote(midiToNote(b))} · {t('semitones', { count: semis })}
                    </span>
                </div>
            );
        }
        if (question.mode === 'chords') {
            const root = prettyNote(SHARP_NOTES[question.base]);
            return (
                <div className={styles.revealBody}>
                    <span className={styles.revealName}>{root}{CHORD_SYMBOL[question.answer] ?? ''}</span>
                    <span className={styles.revealMeta}>{t(`chords.${question.answer}`)}</span>
                    {diagram && (
                        <div className={styles.revealDiagram}>
                            <MiniFretboard positionData={diagram} rootNote={SHARP_NOTES[question.base]} chordDisplayMode="fingers" />
                        </div>
                    )}
                </div>
            );
        }
        const target = keyChords[Number(question.answer)];
        return (
            <div className={styles.revealBody}>
                <span className={styles.revealName}>{target ? prettyNote(target.name) : ''}</span>
                <span className={styles.revealMeta}>{t('inKey', { key: keyName(question.base) })}</span>
                <ol className={styles.keyStrip}>
                    {keyChords.map(c => (
                        <li key={c.degree} className={cx(styles.keyStripItem, String(c.degree) === question.answer && styles.keyStripItemActive)}>
                            <span className={styles.keyStripRoman}>{c.roman}</span>
                            <span className={styles.keyStripName}>{prettyNote(c.name)}</span>
                        </li>
                    ))}
                </ol>
            </div>
        );
    })();

    const statusText = !hasPlayed
        ? t('tapToListen')
        : status === 'idle' ? t('whatDidYouHear')
        : status === 'success' ? t('correct')
        : t('incorrect', { answer: labelOf(question.answer) });

    return (
        <section className={styles.panel}>
            <header className={styles.header}>
                <div className={styles.headerTop}>
                    <h3 className={styles.title}>{t('title')}</h3>
                    <div className={styles.tabs} role="tablist" aria-label={t('title')}>
                        {EAR_MODES.map(m => (
                            <button key={m} role="tab" aria-selected={mode === m} onClick={() => chooseMode(m)}
                                className={cx(styles.tab, mode === m && styles.tabActive)}>
                                {t(`modes.${m}`)}
                            </button>
                        ))}
                    </div>
                </div>
                <p className={styles.description}>{t(`modeDescriptions.${mode}`)}</p>

                <div className={styles.controls}>
                    <div className={styles.group}>
                        <span className={styles.groupLabel} id="ear-level">{t('levelLabel')}</span>
                        <div className={styles.chips} role="radiogroup" aria-labelledby="ear-level">
                            {EAR_LEVELS[mode].map((l, idx) => (
                                <button key={l.id} role="radio" aria-checked={levelIdx[mode] === idx} onClick={() => chooseLevel(idx)}
                                    className={cx(styles.chip, levelIdx[mode] === idx && styles.chipActive)}>
                                    {t('level', { n: l.id })}
                                </button>
                            ))}
                        </div>
                        <span className={styles.hint}>{t(`levels.${mode}.${level.id}`)}</span>
                    </div>

                    {mode === 'intervals' && (
                        <div className={styles.group}>
                            <span className={styles.groupLabel} id="ear-direction">{t('directionLabel')}</span>
                            <div className={styles.segmented} role="radiogroup" aria-labelledby="ear-direction">
                                {DIRECTIONS.map(d => (
                                    <button key={d} role="radio" aria-checked={direction === d} onClick={() => setDirection(d)}
                                        className={cx(styles.segment, direction === d && styles.segmentActive)}>
                                        {t(`directions.${d}`)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <dl className={styles.stats}>
                        <div className={styles.stat}>
                            <dt className={styles.groupLabel}>{t('accuracy')}</dt>
                            <dd className={styles.statValue}>
                                {totals.asked > 0 ? `${Math.round((totals.correct / totals.asked) * 100)}%` : '—'}
                                <span className={styles.statDetail}>{t('answered', { correct: totals.correct, total: totals.asked })}</span>
                            </dd>
                        </div>
                        <div className={styles.stat}>
                            <dt className={styles.groupLabel}>{t('streak')}</dt>
                            <dd className={styles.statValue}>
                                {streak}
                                {(best[mode] ?? 0) > 0 && <span className={styles.statDetail}>{t('best', { count: best[mode] })}</span>}
                            </dd>
                        </div>
                    </dl>
                </div>
            </header>

            <div className={styles.body}>
                {/* Left: listen and see what it was */}
                <div className={styles.listen}>
                    <div className={styles.playRow}>
                        <button
                            onClick={() => listen(mode === 'degrees')}
                            disabled={!isLoaded}
                            className={cx(styles.playButton, isPlaying && styles.playButtonActive)}
                            aria-label={hasPlayed ? t('replay') : t('listen')}
                        >
                            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" />
                            </svg>
                        </button>
                        <div className={styles.playText}>
                            <span className={cx(styles.status, status === 'success' && styles.statusOk, status === 'error' && styles.statusBad)}>
                                {isLoaded ? statusText : t('loadingSounds')}
                            </span>
                            {mode === 'degrees' && hasPlayed && (
                                <button onClick={() => listen(false)} className={styles.linkButton}>{t('replayChordOnly')}</button>
                            )}
                        </div>
                    </div>

                    {reveal && <div className={styles.reveal}>{reveal}</div>}
                </div>

                {/* Right: the answers */}
                <div className={styles.answers}>
                    <div className={cx(styles.options, !hasPlayed && styles.optionsLocked)}>
                        {level.options.map((opt, idx) => {
                            const revealed = status !== 'idle';
                            const isAnswer = opt === question.answer;
                            const s = levelStats[opt];
                            return (
                                <button
                                    key={opt}
                                    onClick={() => answer(opt)}
                                    disabled={!hasPlayed}
                                    className={cx(
                                        styles.option,
                                        revealed && isAnswer && styles.optionCorrect,
                                        revealed && opt === chosen && !isAnswer && styles.optionWrong,
                                    )}
                                >
                                    <span className={styles.optionKey}>{idx + 1}</span>
                                    <span className={styles.optionLabel}>{labelOf(opt)}</span>
                                    {s && <span className={styles.optionScore}>{s.correct}/{s.asked}</span>}
                                </button>
                            );
                        })}
                    </div>

                    {status !== 'idle' && <p className={styles.hint}>{t('compareHint')}</p>}

                    {topConfusion && topConfusion[1] >= 2 && (() => {
                        const [ans, picked] = topConfusion[0].split('>');
                        return <p className={styles.confusion}>{t('confusion', { answer: labelOf(ans), chosen: labelOf(picked), count: topConfusion[1] })}</p>;
                    })()}

                    <div className={styles.actions}>
                        {status !== 'idle' && (
                            <button onClick={next} className={styles.nextButton}>{t('next')}</button>
                        )}
                        <span className={styles.shortcuts}>{t('shortcuts', { max: level.options.length })}</span>
                    </div>
                </div>
            </div>
        </section>
    );
}
