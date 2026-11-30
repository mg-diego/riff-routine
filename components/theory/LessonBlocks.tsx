"use client";

import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import type { Block } from '@/lib/theory/types';
import { analyzeChordFull, INTERVAL_INFO, midiOf, SCALES, chordNotes, chordPitches, normalizeAnalysis, diatonicAbove, harmonicField, INTERVALS, intervalBetween, noteEquals, parentOf, parseChordLoose, parseChordSymbol, parseNote, scaleNotes, transpose, type IntervalCode, type Note } from '@/lib/theory/notes';
import { CHORD_NAMES, chordSymbol, INTERVAL_LABELS, noteGlyph, noteSolfege, SCALE_NAMES } from '@/lib/theory/labels';
import { playGroups, playPitches, playScaleOverDrone } from '@/lib/theory/audio';
import { Staff } from './Staff';
import { ChordDiagram } from './ChordDiagram';
import { Fretboard, pickPositions } from './Fretboard';
import { panelVoicing } from '@/lib/theory/voicings';
import { Rich } from './Rich';
import { EarQuiz, type EarQuizBlock } from './EarQuiz';
import { Rhythm } from './Rhythm';
import styles from './theory.module.css';

export { Rich } from './Rich';

// ── Completion: drills report whether they are passed ────────────────────────

const RequirementContext = createContext<(id: string, done: boolean) => void>(() => {});

function useRequirement(done: boolean) {
    const id = useId();
    const report = useContext(RequirementContext);
    useEffect(() => { report(id, done); }, [id, done, report]);
}

// ── Building blocks ──────────────────────────────────────────────────────────

function PlayButton({ onPlay, label }: { onPlay: () => number; label: string }) {
    const [playing, setPlaying] = useState(false);
    return (
        <button type="button" className={cx(styles.play, playing && styles.playing)}
            onClick={() => { setPlaying(true); window.setTimeout(() => setPlaying(false), onPlay() * 1000); }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg>
            {label}
        </button>
    );
}


type DrillBlock = Extract<Block, { type: 'intervalDrill' }>;

/** One exercise, whatever the drill mode: what is shown, what is typed and what is right. */
interface DrillItem {
    head: string;
    sub?: string;
    prompt: string;
    input: 'note' | 'notes' | 'interval' | 'chord' | 'analysis';
    notes: Note[];
    /** Expected chord for 'chord' inputs. */
    chord?: { root: Note; type: string };
    /** Accepted normalized analyses ("V/II", "IVm") for 'analysis' inputs. */
    analysis?: string[];
    interval: IntervalCode | null;
    solution: string;
}

const noteWithSolfege = (n: Note) => `${noteGlyph(n)} (${noteSolfege(n)})`;

function buildDrillItems(block: DrillBlock): DrillItem[] {
    switch (block.mode) {
        case 'findNote':
            return block.items.map(it => {
                const root = parseNote(it.root)!;
                const answer = transpose(root, it.interval)!;
                return { head: noteGlyph(root), sub: noteSolfege(root), prompt: INTERVAL_LABELS[it.interval], input: 'note', notes: [answer], interval: null, solution: noteWithSolfege(answer) };
            });
        case 'nameInterval':
            return block.items.map(it => {
                const root = parseNote(it.root)!;
                const note = parseNote(it.note)!;
                const interval = intervalBetween(root, note);
                return { head: noteGlyph(root), sub: noteSolfege(root), prompt: noteGlyph(note), input: 'interval', notes: [], interval, solution: interval ? INTERVAL_LABELS[interval] : '—' };
            });
        case 'buildChord':
            return block.items.map(it => {
                const root = parseNote(it.root)!;
                const notes = chordNotes(root, it.chord)!;
                return { head: chordSymbol(root, it.chord), sub: CHORD_NAMES[it.chord], prompt: '', input: 'notes', notes, interval: null, solution: notes.map(noteGlyph).join(' ') };
            });
        case 'diatonic':
            return block.items.map(it => {
                const key = parseNote(it.key)!;
                const note = parseNote(it.note)!;
                const answer = diatonicAbove(key, note, it.number)!;
                const interval = intervalBetween(note, answer);
                return {
                    head: noteGlyph(note), sub: `${noteGlyph(key)} mayor`, prompt: `${it.number}ª`, input: 'note', notes: [answer], interval: null,
                    solution: `${noteWithSolfege(answer)} · ${interval ? INTERVAL_LABELS[interval] : ''}`,
                };
            });
        case 'buildScale':
            return block.items.map(it => {
                const root = parseNote(it.root)!;
                const notes = scaleNotes(root, it.scale);
                return { head: noteGlyph(root), sub: SCALE_NAMES[it.scale], prompt: '', input: 'notes', notes, interval: null, solution: notes.map(noteGlyph).join(' ') };
            });
        case 'analysis':
            return block.items.flatMap(it => {
                const key = parseNote(it.key)!;
                return it.chords.map(c => {
                    const a = analyzeChordFull(key, c);
                    const from = a?.from.length ? ` (${a.from.slice(0, 2).map(m => SCALE_NAMES[m]).join(', ')})` : '';
                    return {
                        head: c, sub: `${noteGlyph(key)} mayor`, prompt: '', input: 'analysis' as const, notes: [], interval: null,
                        analysis: a?.accept ?? [], solution: a ? a.display + from : '—',
                    };
                });
            });
        case 'degreeChord':
            return block.items.map(it => {
                const key = parseNote(it.key)!;
                const scale = it.scale ?? 'major';
                const c = harmonicField(key, scale, !it.triad)[it.degree - 1];
                const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][it.degree - 1];
                return {
                    head: roman, sub: `${noteGlyph(key)} ${SCALE_NAMES[scale]}`, prompt: '', input: 'chord', notes: [],
                    chord: c.type ? { root: c.root, type: c.type } : undefined, interval: null,
                    solution: c.type ? chordSymbol(c.root, c.type) : '—',
                };
            });
        case 'secondaryDominant':
            return block.items.map(it => {
                const key = parseNote(it.key)!;
                const target = harmonicField(key, 'major')[it.degree - 1];
                const root = transpose(target.root, '5')!;
                const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][it.degree - 1];
                return {
                    head: `V7/${roman}`, sub: `${noteGlyph(key)} mayor`, prompt: '', input: 'chord', notes: [],
                    chord: { root, type: '7' }, interval: null,
                    solution: `${chordSymbol(root, '7')} → ${target.type ? chordSymbol(target.root, target.type) : noteGlyph(target.root)}`,
                };
            });
        case 'parentScale':
            return block.items.map(it => {
                const root = parseNote(it.root)!;
                const parent = parentOf(root, it.mode)!;
                return { head: `${noteGlyph(root)} ${SCALE_NAMES[it.mode]}`, sub: '', prompt: '', input: 'note', notes: [parent.root], interval: null, solution: `${noteGlyph(parent.root)} ${SCALE_NAMES[parent.scale]}` };
            });
        case 'findKey':
            return block.items.map(it => {
                const key = parseNote(it.key)!;
                return {
                    head: it.chords.join(' – '), sub: '', prompt: '', input: 'note', notes: [key], interval: null,
                    solution: `${noteGlyph(key)} ${it.minor ? 'menor' : 'mayor'}`,
                };
            });
    }
}

/** Chord answers: every note once, in any order, separated by spaces or commas. */
function matchesNotes(value: string, expected: Note[]): boolean {
    const typed = value.split(/[\s,;/–-]+/).filter(Boolean).map(parseNote);
    if (typed.length !== expected.length || typed.some(n => !n)) return false;
    return expected.every(e => typed.some(n => n && noteEquals(n, e)));
}

function IntervalDrill(block: DrillBlock) {
    const t = useTranslations('Theory');
    const items = useMemo(() => buildDrillItems(block), [block]);
    const [values, setValues] = useState<string[]>(() => items.map(() => ''));
    const [checked, setChecked] = useState(false);

    const isRight = (i: number) => {
        const it = items[i];
        if (it.input === 'interval') return values[i] === it.interval;
        if (it.input === 'notes') return matchesNotes(values[i], it.notes);
        if (it.input === 'analysis') return !!values[i].trim() && !!it.analysis?.includes(normalizeAnalysis(values[i]));
        if (it.input === 'chord') {
            const c = parseChordSymbol(values[i]);
            return !!c && !!it.chord && noteEquals(c.root, it.chord.root) && c.type === it.chord.type;
        }
        const n = parseNote(values[i]);
        return !!n && noteEquals(n, it.notes[0]);
    };
    const score = items.filter((_, i) => isRight(i)).length;
    useRequirement(checked && score / items.length >= 0.8);

    const setValue = (i: number, v: string) => setValues(prev => prev.map((x, j) => (j === i ? v : x)));

    return (
        <section className={styles.drill}>
            <h3 className={styles.drillTitle}>{block.title}</h3>
            <div className={cx(styles.drillGrid, (block.mode === 'buildChord' || block.mode === 'buildScale' || block.mode === 'findKey') && styles.drillGridWide)}>
                {items.map((it, i) => {
                    const state = !checked || !values[i] ? null : isRight(i) ? 'right' : 'wrong';
                    const aria = `${it.head} ${it.prompt}`.trim();
                    return (
                        <label key={i} className={cx(styles.drillItem, state === 'right' && styles.drillRight, state === 'wrong' && styles.drillWrong)}>
                            <span className={styles.drillPrompt}>
                                <strong>{it.head}</strong> {it.sub && <span className={styles.drillSub}>{it.sub}</span>}
                                {it.prompt && <><span className={styles.drillArrow}>→</span>{it.prompt}</>}
                            </span>
                            {it.input === 'interval' ? (
                                <select className={styles.drillInput} value={values[i]} aria-label={aria} onChange={e => setValue(i, e.target.value)}>
                                    <option value="">—</option>
                                    {INTERVALS.map(code => <option key={code} value={code}>{INTERVAL_LABELS[code]}</option>)}
                                </select>
                            ) : (
                                <input className={styles.drillInput} value={values[i]} autoComplete="off" spellCheck={false} aria-label={aria}
                                    placeholder={it.input === 'notes' ? t('drill.notesPlaceholder') : it.input === 'chord' ? t('drill.chordPlaceholder') : it.input === 'analysis' ? t('drill.analysisPlaceholder') : '?'}
                                    onChange={e => setValue(i, e.target.value)} />
                            )}
                            {state === 'wrong' && <span className={styles.drillSolution}>{it.solution}</span>}
                        </label>
                    );
                })}
            </div>
            <div className={styles.drillFooter}>
                <button type="button" className={styles.primary} onClick={() => setChecked(true)}>{t('drill.check')}</button>
                {checked && <span className={styles.drillScore} role="status">{t('drill.score', { score, total: items.length })}</span>}
                {checked && score < items.length && (
                    <button type="button" className={styles.secondary} onClick={() => { setValues(items.map(() => '')); setChecked(false); }}>
                        {t('drill.retry')}
                    </button>
                )}
            </div>
        </section>
    );
}

type ProgressionBlock = Extract<Block, { type: 'progression' }>;
const asList = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** Bars with degree above and chord below; playable chord by chord (slash bass ignored). */
function Progression({ sections, caption, playable }: ProgressionBlock) {
    const t = useTranslations('Theory');
    const play = () => {
        const groups = sections.flatMap(sec => sec.bars.flatMap(b => asList(b.c)))
            .map(sym => parseChordLoose(sym))
            .map(c => (c ? chordPitches(c.root, c.type) : []))
            .filter(g => g.length > 0);
        return playGroups(groups, 1.1);
    };
    return (
        <figure className={styles.figure}>
            {sections.map((sec, si) => (
                <div key={si} className={styles.progSection}>
                    {sec.label && <span className={styles.progLabel}>{sec.label}</span>}
                    <div className={styles.progBars}>
                        {sec.bars.map((b, bi) => {
                            const chords = asList(b.c);
                            const degrees = asList(b.d);
                            return (
                                <div key={bi} className={styles.progBar}>
                                    {chords.map((c, ci) => (
                                        <div key={ci} className={styles.progCell}>
                                            {degrees[ci] && <span className={styles.progDegree}>{degrees[ci]}</span>}
                                            <span className={styles.progChord}>{c}</span>
                                        </div>
                                    ))}
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
            {(caption || playable) && (
                <figcaption className={styles.caption}>
                    {playable && <PlayButton label={t('listen')} onPlay={play} />}
                    {caption && <Rich text={caption} />}
                </figcaption>
            )}
        </figure>
    );
}

type ScaleListenBlock = Extract<Block, { type: 'scaleListen' }>;

/** One button per scale: each plays over a drone on the same root. */
function ScaleListen({ root, items, caption }: ScaleListenBlock) {
    const note = parseNote(root)!;
    const base = midiOf({ ...note, octave: 3 });
    const rootMidi = base < 52 ? base + 12 : base;
    return (
        <figure className={styles.figure}>
            <div className={styles.listenRow}>
                {items.map((it, i) => (
                    <PlayButton key={i} label={it.label ?? `${noteGlyph(note)} ${SCALE_NAMES[it.scale]}`}
                        onPlay={() => playScaleOverDrone(rootMidi, (SCALES[it.scale] as readonly IntervalCode[]).map(c => INTERVAL_INFO[c].semitones))} />
                ))}
            </div>
            {caption && <figcaption className={styles.caption}><Rich text={caption} /></figcaption>}
        </figure>
    );
}

/** Ear quiz wired to the lesson's completion requirement. */
function EarQuizView({ block }: { block: EarQuizBlock }) {
    const [passed, setPassed] = useState(false);
    useRequirement(passed);
    return <EarQuiz block={block} onResult={setPassed} />;
}

/** Anchor id of a heading block, shared by the heading and the lesson outline. */
export const sectionId = (blockIndex: number) => `s${blockIndex}`;

/** The lesson's sections (its heading blocks), in reading order. */
export const lessonSections = (blocks: Block[]) =>
    blocks.flatMap((b, i) => (b.type === 'heading' ? [{ id: sectionId(i), text: b.text }] : []));

function BlockView({ block, index }: { block: Block; index: number }) {
    const t = useTranslations('Theory');
    switch (block.type) {
        case 'heading':
            return <h2 id={sectionId(index)} className={styles.h2}>{block.text}</h2>;
        case 'text':
            return <p className={styles.p}><Rich text={block.text} /></p>;
        case 'callout':
            return (
                <aside className={cx(styles.callout, styles[`callout_${block.tone}`])}>
                    {block.title && <p className={styles.calloutTitle}>{block.title}</p>}
                    <p className={styles.calloutText}><Rich text={block.text} /></p>
                </aside>
            );
        case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul';
            return <Tag className={styles.list}>{block.items.map((it, i) => <li key={i}><Rich text={it} /></li>)}</Tag>;
        }
        case 'table':
            return (
                <figure className={styles.figure}>
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead><tr>{block.headers.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
                            <tbody>{block.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Rich text={c} /></td>)}</tr>)}</tbody>
                        </table>
                    </div>
                    {block.caption && <figcaption className={styles.caption}><Rich text={block.caption} /></figcaption>}
                </figure>
            );
        case 'noteRow':
            return (
                <figure className={styles.figure}>
                    <div className={styles.noteRow}>
                        {block.notes.map((n, i) => (
                            <React.Fragment key={i}>
                                <span className={cx(styles.noteChip, block.highlight?.includes(i) && styles.noteChipOn)}>{n}</span>
                                {block.steps?.[i] && <span className={styles.step}>{block.steps[i]}</span>}
                            </React.Fragment>
                        ))}
                    </div>
                    {block.caption && <figcaption className={styles.caption}><Rich text={block.caption} /></figcaption>}
                </figure>
            );
        case 'staff':
            return (
                <figure className={styles.figure}>
                    <div className={styles.staffWrap}>
                        <Staff clef={block.clef} groups={block.groups} title={block.caption} />
                    </div>
                    {(block.caption || block.playable) && (
                        <figcaption className={styles.caption}>
                            {block.playable && <PlayButton label={t('listen')} onPlay={() => playGroups(block.groups.map(g => g.pitches))} />}
                            {block.caption && <Rich text={block.caption} />}
                        </figcaption>
                    )}
                </figure>
            );
        case 'listen':
            return (
                <figure className={styles.figure}>
                    <div className={styles.listenRow}>
                        {block.items.map((it, i) => (
                            <PlayButton key={i} label={it.label}
                                onPlay={() => block.both && !it.harmonic
                                    ? playGroups([...it.pitches.map(p => [p]), it.pitches])
                                    : playPitches(it.pitches, it.harmonic)} />
                        ))}
                    </div>
                    {block.caption && <figcaption className={styles.caption}>{block.caption}</figcaption>}
                </figure>
            );
        case 'intervalDrill':
            return <IntervalDrill {...block} />;
        case 'fretboard': {
            const positions = pickPositions(block.items);
            return (
                <figure className={styles.figure}>
                    <div className={styles.chordRow}>
                        {block.items.map((f, i) => <Fretboard key={i} {...f} position={positions[i]} />)}
                    </div>
                    {block.caption && <figcaption className={styles.caption}><Rich text={block.caption} /></figcaption>}
                </figure>
            );
        }
        case 'progression':
            return <Progression {...block} />;
        case 'scaleListen':
            return <ScaleListen {...block} />;
        case 'earQuiz':
            return <EarQuizView block={block} />;
        case 'rhythm':
            return <Rhythm {...block} />;
        case 'chords':
            return (
                <figure className={styles.figure}>
                    <div className={styles.chordRow}>
                        {block.items.map((c, i) => {
                            const root = parseNote(c.root);
                            const fromPanel = c.rootString && root ? panelVoicing(root, c.chord, c.rootString, c.near) : null;
                            return <ChordDiagram key={i} name={c.name} root={c.root} chord={c.chord} frets={fromPanel ?? c.frets ?? []} />;
                        })}
                    </div>
                    {block.caption && <figcaption className={styles.caption}><Rich text={block.caption} /></figcaption>}
                </figure>
            );
        case 'practice':
            return (
                <aside className={styles.practice}>
                    <p><Rich text={block.text} /></p>
                    <Link href={block.href} className={styles.secondary}>{block.cta}</Link>
                </aside>
            );
    }
}

/** Renders a lesson and tells the page whether every drill in it is passed. */
export function LessonBlocks({ blocks, onReadyChange }: { blocks: Block[]; onReadyChange: (ready: boolean) => void }) {
    const [status, setStatus] = useState<Record<string, boolean>>({});
    const report = useCallback((id: string, done: boolean) => {
        setStatus(prev => (prev[id] === done ? prev : { ...prev, [id]: done }));
    }, []);
    const ready = Object.values(status).every(Boolean);
    useEffect(() => { onReadyChange(ready); }, [ready, onReadyChange]);

    return (
        <RequirementContext.Provider value={report}>
            <div className={styles.blocks}>
                {blocks.map((b, i) => <BlockView key={i} block={b} index={i} />)}
            </div>
        </RequirementContext.Provider>
    );
}
