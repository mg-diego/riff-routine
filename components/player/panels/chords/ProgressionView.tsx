"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { useTranslations } from 'next-intl';
import * as Tone from 'tone';
import { Fretboard, shapeSounds } from '@/components/player/Fretboard';
import { ChordPositionsModal } from '@/components/player/ChordPositionsModal';
import { useChordDiagrams } from '@/hooks/useChordDiagrams';
import type { useAudioSynth } from '@/hooks/useAudioSynth';
import { fretsKey, playedPcs, positionNotes } from '@/lib/chordVoicing';
import { notePc } from '@/lib/composition';
import { chordNoteNames, chordTones, degreeLabels } from '@/lib/chordSymbols';
import { ChordTones } from './ChordTones';
import { SHARP_NOTES } from '@/lib/constants';
import { analyzeProgression, bestFollowing, bestPath, describeChange, handAt, heldNotes, rankPositions, type ProgressionChord } from '@/lib/voiceLeading';
import { cx } from '@/lib/cx';
import styles from './ProgressionView.module.css';

const STORAGE_KEY = 'riffroutine:chord-progression:v1';
/** Seconds each chord rings when listening to the loop. */
const LISTEN_STEP = 1.6;
/** Seconds before each change when the next chord shows as rings on the neck. */
const NEXT_LEAD = 0.55;

/** A chord of the wheel: how the database names it, how the panel spells it, and the shape the player chose. */
interface Item {
    id: string;
    root: string;
    suffix: string;
    name: string;
    /**
     * fretsKey of the position this chord stays at. Unset until the player first moves a chord:
     * from then on every chord stays put and only changes when moved or adapted on request.
     */
    pin?: string;
}

function readStored(): Item[] {
    try {
        const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(raw)
            ? raw.filter(i => i && typeof i.root === 'string' && typeof i.suffix === 'string' && typeof i.name === 'string')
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
    /** Fingers or note names on the neck, and the panel's control to switch them (shared with one-chord mode). */
    labelMode: 'fingers' | 'notes' | 'degrees';
    labelsToggle: ReactNode;
    /** Texts of the chord-notes row, from the panel's own messages. */
    tonesLabel: string;
    missingHint: string;
    /** Opens the improvisation tool over this wheel; unset where leaving the panel isn't allowed (a routine). */
    onImprovise?: (chords: { root: string; suffix: string }[]) => void;
    ref?: Ref<ProgressionHandle>;
}

/**
 * The chord dictionary's progression mode: the player lists a wheel of chords and gets a position
 * for each one that chains well with its neighbours (lib/voiceLeading). Any chord can be moved to
 * another position; the rest of the wheel adapts around it.
 */
export function ProgressionView({ pick, audio, labelMode, labelsToggle, tonesLabel, missingHint, onImprovise, ref }: ProgressionViewProps) {
    const t = useTranslations('ChordsPanel.progression');
    const diagrams = useChordDiagrams();
    const { playRealSound, playNotesAt } = audio;

    const [items, setItems] = useState<Item[]>(() => (typeof window === 'undefined' ? [] : readStored()));
    const [openAll, setOpenAll] = useState<number | null>(null);
    /** The chord on the neck when not listening (tap a chip or use ← →). */
    const [selected, setSelected] = useState(0);
    /** While listening: the chord sounding and, just before the change, the one coming. */
    const [playing, setPlaying] = useState<{ current: number; next: number | null } | null>(null);
    /** The chord the player moved last: adapting one by one keeps to its zone of the neck. */
    const [anchor, setAnchor] = useState<number | null>(null);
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

    const { prog, path, ranks, pins } = useMemo(() => {
        const prog = analyzeProgression(chords);
        const pins: Record<number, number> = {};
        items.forEach((item, i) => {
            if (!item.pin) return;
            const at = chords[i].positions.findIndex(p => fretsKey(p) === item.pin);
            if (at !== -1) pins[i] = at;
        });
        return {
            prog,
            path: bestPath(chords, prog, pins),
            ranks: items.map((_, i) => rankPositions(prog, i, pins)),
            pins,
        };
    }, [chords, items]);

    /**
     * The chords after `i` follow it one step at a time: each takes the easiest change from the one
     * before, staying near `i`'s fret, while every other chord stays where it is now.
     */
    const adaptedAfter = (i: number, free: number[]) => {
        const next = [...path];
        const hand = handAt(prog, i, path[i]) ?? undefined;
        free.forEach(j => {
            const fit = bestFollowing(prog, j, next, hand);
            if (fit >= 0) next[j] = fit;
        });
        return next;
    };

    const shapeAt = (i: number) => (path[i] >= 0 ? chords[i].positions[path[i]] : undefined);
    /** Chords that have a shape, in order: the change into each comes from the previous one of these. */
    const playable = items.map((_, i) => i).filter(i => shapeAt(i));
    const previousOf = (i: number) => {
        const k = playable.indexOf(i);
        return k === -1 || playable.length < 2 ? null : playable[(k - 1 + playable.length) % playable.length];
    };

    // ── Editing ──
    const addChords = (chords: NewChord[]) =>
        setItems(prev => [...prev, ...chords.map(c => ({ id: newId(), ...c }))]);
    useImperativeHandle(ref, () => ({ add: addChords }), []);
    const add = () => {
        if (pick) addChords([pick]);
    };
    const remove = (id: string) => {
        setItems(prev => prev.filter(item => item.id !== id));
        setAnchor(null);
    };
    /** Fixes every chord at the given positions: nothing moves again unless the player asks. */
    const freeze = (next: number[]) =>
        setItems(prev => prev.map((item, i) => {
            const shape = next[i] >= 0 ? chords[i]?.positions[next[i]] : undefined;
            return shape ? { ...item, pin: fretsKey(shape) } : item;
        }));
    /** Moves one chord; the others stay where they are. */
    const pinTo = (i: number, position: number) => {
        if (!chords[i].positions[position]) return;
        const next = [...path];
        next[i] = position;
        freeze(next);
        setAnchor(i);
    };
    /** Chords after `i` in the list (the wheel's start stays as it is). */
    const following = (i: number) => items.map((_, j) => j).filter(j => j > i);
    const step = (i: number, dir: 1 | -1) => {
        const order = ranks[i];
        const at = order.indexOf(path[i]);
        const next = order[at + dir];
        if (next !== undefined) pinTo(i, next);
    };
    const resetPath = () => {
        setItems(prev => prev.map(item => ({ ...item, pin: undefined })));
        setAnchor(null);
    };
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
            timers.current.push(setTimeout(() => setPlaying({ current: i, next: null }), k * LISTEN_STEP * 1000));
            const next = order[k + 1];
            if (next !== undefined && next !== i) {
                timers.current.push(setTimeout(() => setPlaying({ current: i, next }), ((k + 1) * LISTEN_STEP - NEXT_LEAD) * 1000));
            }
        });
        timers.current.push(setTimeout(() => setPlaying(null), order.length * LISTEN_STEP * 1000));
    };

    // ← → walk the wheel on the neck (not while typing in the panel's text box).
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
            if (!items.length || playing) return;
            e.preventDefault();
            const dir = e.key === 'ArrowLeft' ? -1 : 1;
            setSelected(s => (Math.min(s, items.length - 1) + dir + items.length) % items.length);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [items.length, playing]);

    /** Selecting a chord plays it too: you hear the shape you are looking at. */
    const select = (i: number) => {
        setSelected(i);
        const shape = shapeAt(i);
        if (shape) playRealSound(shapeSounds(shape.activeNotesList), true);
    };

    const shown = playing ? playing.current : Math.min(selected, Math.max(0, items.length - 1));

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

    const anyPinned = Object.keys(pins).length > 0;
    const shownItem = items[shown];
    const shownShape = shapeAt(shown);
    const shownPrev = previousOf(shown);
    const shownPrevShape = shownPrev === null ? undefined : shapeAt(shownPrev);
    const shownOrder = ranks[shown] ?? [];
    const shownAt = shownOrder.indexOf(path[shown]);
    const nextShape = playing?.next != null ? shapeAt(playing.next)?.activeNotesList : undefined;
    // Offered only when they would change something: they also tell that a chord does not fit.
    // Only once the player has moved something: the suggested path needs no adapting.
    const canAdapt = anyPinned && !!shownShape && !playing;
    const anchorHand = anchor !== null && anchor !== shown && anchor < items.length ? handAt(prog, anchor, path[anchor]) : null;
    const oneFit = canAdapt && anchor !== shown ? bestFollowing(prog, shown, path, anchorHand ?? undefined) : -1;
    const adaptOne = oneFit >= 0 ? path.map((p, j) => (j === shown ? oneFit : p)) : null;
    const canAdaptOne = !!adaptOne && oneFit !== path[shown];
    const after = following(shown);
    const adaptAfter = canAdapt && after.length ? adaptedAfter(shown, after) : null;
    const canAdaptAfter = !!adaptAfter && after.some(j => adaptAfter[j] !== path[j]);
    const shownTones = shownItem ? chordTones(shownItem.root, shownItem.suffix) : [];
    const modalItem = openAll !== null ? items[openAll] : null;
    const modalPositions = openAll !== null ? chords[openAll]?.positions : undefined;

    return (
        <div className={styles.wrap}>
            <div className={styles.addRow}>
                <button type="button" className={styles.addButton} onClick={add} disabled={!pick}>
                    {pick ? t('add', { chord: pick.name }) : t('addUnavailable')}
                </button>
                <span className={styles.count}>{t('count', { count: items.length })}</span>
            </div>

            {items.length === 0 ? (
                <p className={styles.empty}>{t('empty')}</p>
            ) : (
                <>
                    <div className={styles.toolbar}>
                        <button type="button" className={styles.action} onClick={listen} disabled={loading || !playable.length || playing !== null}>
                            {playing === null ? t('listen') : t('listening')}
                        </button>
                        {onImprovise && (
                            <button type="button" className={styles.action} onClick={() => onImprovise(items)} title={t('improviseHint')}>
                                {t('improvise')}
                            </button>
                        )}
                        {anyPinned && (
                            <button type="button" className={styles.action} onClick={resetPath} title={t('resetHint')}>
                                {t('reset')}
                            </button>
                        )}
                        <button type="button" className={cx(styles.action, styles.actionQuiet)} onClick={clear}>
                            {t('clear')}
                        </button>
                    </div>

                    {/* The wheel, right above the neck: tap a chord to see and hear it. */}
                    <ol className={styles.strip}>
                        {items.map((item, i) => {
                            const list = positions[i];
                            const shape = shapeAt(i);
                            return (
                                <li key={item.id} className={cx(styles.chip, i === shown && styles.chipActive, playing?.next === i && styles.chipNext)}>
                                    <button type="button" className={styles.chipMain} onClick={() => select(i)} aria-pressed={i === shown} disabled={!!playing}>
                                        <span className={styles.chipName}>{item.name}</span>
                                        <span className={styles.chipChange}>
                                            {list === undefined ? t('loading') : !shape ? t('noShapes') : changeText(i) ?? '\u00a0'}
                                        </span>
                                    </button>
                                    <button type="button" className={styles.remove} onClick={() => remove(item.id)} aria-label={t('remove', { chord: item.name })} title={t('remove', { chord: item.name })}>
                                        ×
                                    </button>
                                </li>
                            );
                        })}
                    </ol>

                    {shownItem && shownShape ? (
                        <div className={styles.stage}>
                            <div className={styles.current}>
                                <span className={styles.currentName}>{shownItem.name}</span>
                                <div className={styles.currentNav}>
                                    <button type="button" className={styles.arrow} onClick={() => step(shown, -1)} disabled={!!playing || shownAt <= 0} aria-label={t('prevOption')}>
                                        &#10094;
                                    </button>
                                    <span className={styles.option}>{t('option', { current: shownAt + 1, total: shownOrder.length })}</span>
                                    <button type="button" className={styles.arrow} onClick={() => step(shown, 1)} disabled={!!playing || shownAt === -1 || shownAt >= shownOrder.length - 1} aria-label={t('nextOption')}>
                                        &#10095;
                                    </button>
                                    <button type="button" className={styles.all} onClick={() => setOpenAll(shown)} disabled={!!playing}>
                                        {t('all')}
                                    </button>
                                    {canAdaptOne && (
                                        <button type="button" className={styles.adapt} onClick={() => freeze(adaptOne!)} title={t('adaptOneHint')}>
                                            {t('adaptOne')}
                                        </button>
                                    )}
                                    {canAdaptAfter && (
                                        <button type="button" className={styles.adapt} onClick={() => freeze(adaptAfter!)} title={t('adaptAfterHint')}>
                                            {t('adaptAfter', { count: after.length })}
                                        </button>
                                    )}
                                </div>
                                <div className={styles.labels}>{labelsToggle}</div>
                            </div>
                            <ChordTones tones={shownTones} played={playedPcs(shownShape)} label={tonesLabel} missingHint={missingHint} />
                            <div className={styles.neck}>
                                <Fretboard
                                    activeNotesList={shownShape.activeNotesList}
                                    rootNote={SHARP_NOTES[notePc(shownItem.root)] ?? 'C'}
                                    isChordMode
                                    chordDisplayMode={labelMode}
                                    noteNames={chordNoteNames(shownItem.root, shownItem.suffix)}
                                    noteDegrees={degreeLabels(shownTones)}
                                    absoluteBarres={shownShape.absoluteBarres}
                                    heldNotes={shownPrevShape ? heldNotes(shownPrevShape, shownShape) : undefined}
                                    nextShape={nextShape}
                                    playRealSound={playRealSound}
                                    compact
                                />
                            </div>
                        </div>
                    ) : (
                        <p className={styles.stageNote}>{positions[shown] === undefined ? t('loading') : t('noShapes')}</p>
                    )}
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
