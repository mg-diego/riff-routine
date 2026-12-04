"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import type { Block } from '@/lib/theory/types';
import { INTERVAL_INFO, midiOf, SCALES, chordPitches, parseChordLoose, parseNote, type IntervalCode } from '@/lib/theory/notes';
import { noteGlyph, SCALE_NAMES } from '@/lib/theory/labels';
import { playGroups, playPitches, playScaleOverDrone } from '@/lib/theory/audio';
import { Staff } from './Staff';
import { ChordDiagram } from './ChordDiagram';
import { Fretboard, pickPositions } from './Fretboard';
import { panelVoicing } from '@/lib/theory/voicings';
import { Rich } from './Rich';
import { Rhythm } from './Rhythm';
import styles from './theory.module.css';

export { Rich } from './Rich';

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

/** Renders a lesson's blocks. */
export function LessonBlocks({ blocks }: { blocks: Block[] }) {
    return (
        <div className={styles.blocks}>
            {blocks.map((b, i) => <BlockView key={i} block={b} index={i} />)}
        </div>
    );
}
