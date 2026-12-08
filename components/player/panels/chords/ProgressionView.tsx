"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { useTranslations } from 'next-intl';
import * as Tone from 'tone';
import { MiniFretboard } from '@/components/player/MiniFretboard';
import { ChordPositionsModal } from '@/components/player/ChordPositionsModal';
import { useChordDiagrams } from '@/hooks/useChordDiagrams';
import type { useAudioSynth } from '@/hooks/useAudioSynth';
import { fretsKey, positionNotes } from '@/lib/chordVoicing';
import { notePc } from '@/lib/composition';
import { SHARP_NOTES } from '@/lib/constants';
import { analyzeProgression, bestPath, describeChange, heldNotes, rankPositions, type ProgressionChord } from '@/lib/voiceLeading';
import { cx } from '@/lib/cx';
import styles from './ProgressionView.module.css';

const STORAGE_KEY = 'riffroutine:chord-progression:v1';
const MAX_CHORDS = 8;
/** Seconds each chord rings when listening to the loop. */
const LISTEN_STEP = 1.6;

/** A chord of the wheel: how the database names it, how the panel spells it, and the shape the player chose. */
interface Item {
    id: string;
    root: string;
    suffix: string;
    name: string;
    /** fretsKey of a position the player moved this chord to; the others adapt to it. */
    pin?: string;
}

function readStored(): Item[] {
    try {
        const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(raw)
            ? raw.filter(i => i && typeof i.root === 'string' && typeof i.suffix === 'string' && typeof i.name === 'string').slice(0, MAX_CHORDS)
            : [];
    } catch {
        return [];
    }
}

const newId = () => Math.random().toString(36).slice(2, 10);

type NewChord = Pick<Item, 'root' | 'suffix' | 'name'>;

/** What the panel's text box uses to add a typed wheel ("C Am F G") in one go. */
export interface ProgressionHandle {
    add: (chords: NewChord[]) => void;
}

interface ProgressionViewProps {
    /** The chord the picker shows, ready to add; null while it loads or if no position exists. */
    pick: NewChord | null;
    audio: ReturnType<typeof useAudioSynth>;
    ref?: Ref<ProgressionHandle>;
}

/**
 * The chord dictionary's progression mode: the player lists a wheel of chords and gets a position
 * for each one that chains well with its neighbours (lib/voiceLeading). Any chord can be moved to
 * another position; the rest of the wheel adapts around it.
 */
export function ProgressionView({ pick, audio, ref }: ProgressionViewProps) {
    const t = useTranslations('ChordsPanel.progression');
    const diagrams = useChordDiagrams();
    const { playRealSound, playNotesAt } = audio;

    const [items, setItems] = useState<Item[]>(() => (typeof window === 'undefined' ? [] : readStored()));
    const [openAll, setOpenAll] = useState<number | null>(null);
    const [playing, setPlaying] = useState<number | null>(null);
    const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

    useEffect(() => {
        try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* storage unavailable */ }
    }, [items]);

    const { ensure, get } = diagrams;
    useEffect(() => { ensure(items); }, [items, ensure]);

    useEffect(() => () => timers.current.forEach(clearTimeout), []);

    // ── The path ──
    const positions = items.map(item => get(item));
    const loading = positions.some(p => p === undefined);

    const chords: ProgressionChord[] = useMemo(
        () => items.map((item, i) => ({ rootPc: notePc(item.root), positions: positions[i] ?? [] })),
        // positions come from the diagram cache: `get` changes when it fills.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [items, get],
    );

    const { path, ranks, pins } = useMemo(() => {
        const prog = analyzeProgression(chords);
        const pins: Record<number, number> = {};
        items.forEach((item, i) => {
            if (!item.pin) return;
            const at = chords[i].positions.findIndex(p => fretsKey(p) === item.pin);
            if (at !== -1) pins[i] = at;
        });
        return {
            path: bestPath(chords, prog, pins),
            ranks: items.map((_, i) => rankPositions(prog, i, pins)),
            pins,
        };
    }, [chords, items]);

    const shapeAt = (i: number) => (path[i] >= 0 ? chords[i].positions[path[i]] : undefined);
    /** Chords that have a shape, in order: the change into each comes from the previous one of these. */
    const playable = items.map((_, i) => i).filter(i => shapeAt(i));
    const previousOf = (i: number) => {
        const k = playable.indexOf(i);
        return k === -1 || playable.length < 2 ? null : playable[(k - 1 + playable.length) % playable.length];
    };

    // ── Editing ──
    const addChords = (chords: NewChord[]) =>
        setItems(prev => [...prev, ...chords.map(c => ({ id: newId(), ...c }))].slice(0, MAX_CHORDS));
    useImperativeHandle(ref, () => ({ add: addChords }), []);
    const add = () => {
        if (pick && items.length < MAX_CHORDS) addChords([pick]);
    };
    const remove = (id: string) => setItems(prev => prev.filter(item => item.id !== id));
    const pinTo = (i: number, position: number) => {
        const shape = chords[i].positions[position];
        if (!shape) return;
        setItems(prev => prev.map((item, j) => (j === i ? { ...item, pin: fretsKey(shape) } : item)));
    };
    const step = (i: number, dir: 1 | -1) => {
        const order = ranks[i];
        const at = order.indexOf(path[i]);
        const next = order[at + dir];
        if (next !== undefined) pinTo(i, next);
    };
    const resetPath = () => setItems(prev => prev.map(item => ({ ...item, pin: undefined })));
    const clear = () => setItems([]);

    /** Strums the wheel once and comes back to the first chord, so the closing change is heard too. */
    const listen = async () => {
        if (!playable.length) return;
        timers.current.forEach(clearTimeout);
        timers.current = [];
        await Tone.start();
        const start = Tone.now() + 0.05;
        const order = playable.length > 1 ? [...playable, playable[0]] : playable;
        order.forEach((i, k) => {
            playNotesAt(positionNotes(shapeAt(i)!), start + k * LISTEN_STEP, { strum: 0.02, duration: LISTEN_STEP + 0.4, velocity: 0.8 });
            timers.current.push(setTimeout(() => setPlaying(i), k * LISTEN_STEP * 1000));
        });
        timers.current.push(setTimeout(() => setPlaying(null), order.length * LISTEN_STEP * 1000));
    };

    const changeText = (i: number) => {
        const prev = previousOf(i);
        const from = prev === null ? undefined : shapeAt(prev);
        const to = shapeAt(i);
        if (prev === null || !from || !to) return null;
        const { held, slid, shift } = describeChange(from, to);
        const parts: string[] = [];
        if (shift >= 3) parts.push(t('jump', { count: shift }));
        if (held) parts.push(t('held', { count: held }));
        if (slid) parts.push(t('slid', { count: slid }));
        if (!parts.length) parts.push(t('allNew'));
        return `${t('from', { chord: items[prev].name })} · ${parts.join(' · ')}`;
    };

    const full = items.length >= MAX_CHORDS;
    const anyPinned = Object.keys(pins).length > 0;
    const modalItem = openAll !== null ? items[openAll] : null;
    const modalPositions = openAll !== null ? chords[openAll]?.positions : undefined;

    return (
        <div className={styles.wrap}>
            <div className={styles.addRow}>
                <button type="button" className={styles.addButton} onClick={add} disabled={!pick || full}>
                    {pick ? t('add', { chord: pick.name }) : t('addUnavailable')}
                </button>
                <span className={styles.count}>{t('count', { count: items.length, max: MAX_CHORDS })}</span>
            </div>

            {items.length === 0 ? (
                <p className={styles.empty}>{t('empty')}</p>
            ) : (
                <>
                    <div className={styles.toolbar}>
                        <button type="button" className={styles.action} onClick={listen} disabled={loading || !playable.length || playing !== null}>
                            {playing === null ? t('listen') : t('listening')}
                        </button>
                        {anyPinned && (
                            <button type="button" className={styles.action} onClick={resetPath} title={t('resetHint')}>
                                {t('reset')}
                            </button>
                        )}
                        <button type="button" className={cx(styles.action, styles.actionQuiet)} onClick={clear}>
                            {t('clear')}
                        </button>
                    </div>

                    <ol className={styles.cards}>
                        {items.map((item, i) => {
                            const shape = shapeAt(i);
                            const list = positions[i];
                            const order = ranks[i] ?? [];
                            const at = order.indexOf(path[i]);
                            const prev = previousOf(i);
                            const prevShape = prev === null ? undefined : shapeAt(prev);
                            const rootSharp = SHARP_NOTES[notePc(item.root)] ?? 'C';
                            return (
                                <li key={item.id} className={cx(styles.card, playing === i && styles.cardPlaying)}>
                                    <div className={styles.cardHead}>
                                        <span className={styles.cardName}>{item.name}</span>
                                        {pins[i] !== undefined && <span className={styles.pinned} title={t('pinnedHint')}>{t('pinned')}</span>}
                                        <button type="button" className={styles.remove} onClick={() => remove(item.id)} aria-label={t('remove', { chord: item.name })} title={t('remove', { chord: item.name })}>
                                            ×
                                        </button>
                                    </div>

                                    {list === undefined ? (
                                        <p className={styles.cardNote}>{t('loading')}</p>
                                    ) : !shape ? (
                                        <p className={styles.cardNote}>{t('noShapes')}</p>
                                    ) : (
                                        <>
                                            <p className={styles.change}>{changeText(i) ?? ' '}</p>
                                            <MiniFretboard
                                                positionData={shape}
                                                rootNote={rootSharp}
                                                ringed={prevShape ? heldNotes(prevShape, shape) : undefined}
                                                playRealSound={playRealSound}
                                            />
                                            <div className={styles.cardNav}>
                                                <button type="button" className={styles.arrow} onClick={() => step(i, -1)} disabled={at <= 0} aria-label={t('prevOption')}>
                                                    &#10094;
                                                </button>
                                                <span className={styles.option}>{t('option', { current: at + 1, total: order.length })}</span>
                                                <button type="button" className={styles.arrow} onClick={() => step(i, 1)} disabled={at === -1 || at >= order.length - 1} aria-label={t('nextOption')}>
                                                    &#10095;
                                                </button>
                                                <button type="button" className={styles.all} onClick={() => setOpenAll(i)}>
                                                    {t('all')}
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                </>
            )}

            {modalItem && modalPositions && modalPositions.length > 0 && openAll !== null && (
                <ChordPositionsModal
                    name={modalItem.name}
                    rootNote={SHARP_NOTES[notePc(modalItem.root)] ?? 'C'}
                    positions={modalPositions}
                    selected={Math.max(0, path[openAll])}
                    onSelect={index => { pinTo(openAll, index); setOpenAll(null); }}
                    pickFor="progression"
                    playRealSound={playRealSound}
                    onClose={() => setOpenAll(null)}
                />
            )}
        </div>
    );
}
