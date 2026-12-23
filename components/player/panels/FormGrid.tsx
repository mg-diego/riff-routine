"use client";

// The chord chart of an official backing track, following the video: the bar playing is marked
// (with its progress), the next change is announced, any bar or pass can be jumped to and a row
// of bars can be looped. It reads the player's clock itself, so the panel only re-renders when
// the chord changes (onChordChange).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { pitchClassOf } from '@/lib/harmony';
import { chordLabel, romanNumeral } from '@/lib/improv';
import {
  NO_CHORD, beatsPerBar, orderStartBar, positionAt, sectionCells, sectionLength, timeOfBar, totalBars,
  type FormChord, type FormPosition, type TrackForm,
} from '@/lib/trackForm';
import type { YouTubeControls } from '@/hooks/useYouTubePlayer';
import styles from './FormGrid.module.css';
import { cx } from '@/lib/cx';

const BARS_PER_ROW = 4;
/** Clock reads per second while playing: enough for a smooth bar progress. */
const TICK_MS = 66;

interface FormGridProps {
  form: TrackForm;
  /** Tonic for the roman numerals (empty: none). */
  tonic: string;
  /** How the key writes each pitch class (lib/harmony noteNamesFor): Bb, not A#, in D minor. */
  noteNames?: string[];
  player: YouTubeControls;
  onChordChange: (live: LiveHarmony | null) => void;
}

/** What the fretboard follows: the chord playing, the next one and how close the change is. */
export interface LiveHarmony {
  chord: FormChord;
  next: FormChord | null;
  /** Whole bars left before the change (1 = it changes in this bar). */
  barsToNext: number;
  /** The change is within the last two beats: time to aim at the next chord. */
  near: boolean;
}

/** Beats before a change when the next chord takes over the fretboard's attention. */
const NEAR_BEATS = 2;

/** A loop over bars [from, to) of the whole form. */
type Loop = { from: number; to: number; orderIndex: number; row: number };

export function FormGrid({ form, tonic, noteNames, player, onChordChange }: FormGridProps) {
  const t = useTranslations('ImprovPanel');
  const [pos, setPos] = useState<FormPosition | null>(null);
  const [loop, setLoop] = useState<Loop | null>(null);
  // Collapsed: the row playing and the one after it (the next pass or section when it ends).
  const [expanded, setExpanded] = useState(false);
  const loopRef = useRef<Loop | null>(null);
  const lastChordKey = useRef<string | null>(null);

  const { getTime, seekTo, playing, ready } = player;

  // Follow the clock: often while playing, once after a pause or a jump.
  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);
  useEffect(() => {
    if (!ready) return;
    const read = () => {
      const time = getTime();
      if (time === null) return;
      const l = loopRef.current;
      if (l && time >= timeOfBar(form, l.to) - 0.03) { seekTo(timeOfBar(form, l.from)); return; }
      const p = positionAt(form, time);
      setPos(p);
      const bars = p ? Math.ceil(p.barsToNext - 1e-6) : 0;
      const near = !!p?.next && p.barsToNext * beatsPerBar(form.meter) <= NEAR_BEATS;
      const key = p ? `${p.orderIndex}:${p.chordIndex}:${bars}:${near}` : null;
      if (key !== lastChordKey.current) {
        lastChordKey.current = key;
        onChordChange(p ? { chord: p.chord, next: p.next, barsToNext: bars, near } : null);
      }
    };
    read();
    if (!playing) return;
    const id = setInterval(read, TICK_MS);
    return () => clearInterval(id);
  }, [form, ready, playing, getTime, seekTo, onChordChange]);

  // Off the video (not started, intro, end) the chart shows the main loop, or the first section.
  const restSection = form.sections.A ? 'A' : form.order[0];
  const section = pos?.section ?? restSection;
  const orderIndex = pos?.orderIndex ?? form.order.indexOf(section);
  const cellsBySection = useMemo(
    () => Object.fromEntries(Object.entries(form.sections).map(([id, chords]) => [id, sectionCells(chords)])),
    [form],
  );
  const rowCount = (id: string) => Math.ceil((cellsBySection[id]?.length ?? 0) / BARS_PER_ROW);
  const currentRow = pos ? Math.floor(pos.barInSection / BARS_PER_ROW) : 0;
  type RowRef = { orderIndex: number; section: string; row: number; upcoming?: boolean };
  const shownRows: RowRef[] = (() => {
    const all = Array.from({ length: rowCount(section) }, (_, row) => ({ orderIndex, section, row }));
    if (expanded || all.length <= 2) return all;
    const next: RowRef = currentRow + 1 < all.length
      ? { orderIndex, section, row: currentRow + 1 }
      : form.order[orderIndex + 1]
        ? { orderIndex: orderIndex + 1, section: form.order[orderIndex + 1], row: 0 }
        : { orderIndex, section, row: 0 };
    return [all[currentRow], { ...next, upcoming: true }];
  })();

  const passes = form.order.filter(s => s === section).length;
  // Section names only help when there is more than one body section (A, B…); an intro or an
  // outro around a single loop doesn't need "A" spelled out.
  const bodySections = new Set(form.order.filter(id => !t.has(`formSections.${id}`)));
  const showSectionName = (id: string) => t.has(`formSections.${id}`) || bodySections.size > 1;
  const total = totalBars(form);
  const name = (c: FormChord) => (c.note === NO_CHORD ? 'N.C.' : chordLabel(noteNames ? { ...c, note: noteNames[pitchClassOf(c.note)] } : c));
  const numeral = (c: FormChord) => (c.note !== NO_CHORD && tonic ? romanNumeral(c, tonic) : '');
  const sectionName = (s: string) => (t.has(`formSections.${s}`) ? t(`formSections.${s}`) : s);

  const jumpToBar = (bar: number) => { if (ready) seekTo(timeOfBar(form, bar)); };
  const toggleLoop = ({ orderIndex: o, section: s, row }: RowRef) => {
    if (loop && loop.orderIndex === o && loop.row === row) { setLoop(null); return; }
    const start = orderStartBar(form, o);
    const from = start + row * BARS_PER_ROW;
    const to = Math.min(from + BARS_PER_ROW, start + sectionLength(form, s));
    setLoop({ from, to, orderIndex: o, row });
    jumpToBar(from);
  };
  const canExpand = rowCount(section) > 2;

  const barsToNext = pos ? Math.ceil(pos.barsToNext - 1e-6) : 0;
  const changeNow = !!pos?.next && pos.barsToNext <= 1;
  const tempo = `${form.meter} · ${beatsPerBar(form.meter) === Number(form.meter.split('/')[0]) ? '♩' : '♩.'} = ${Math.round(form.bpm)}`;

  return (
    <section className={styles.card} aria-label={t('formTitle')}>
      <header className={styles.header}>
        <div className={styles.titleRow}>
          <h3 className={styles.title}>{t('formTitle')}</h3>
          <span className={styles.meta}>{tempo}</span>
          {canExpand && (
            <button type="button" className={styles.expand} onClick={() => setExpanded(e => !e)} aria-expanded={expanded}>
              {expanded ? t('formCollapse') : t('formExpand', { bars: sectionLength(form, section) })}
            </button>
          )}
        </div>
        <div className={styles.status} aria-live="polite">
          {pos ? (
            <>
              <span className={styles.pass}>
                {showSectionName(section) && `${sectionName(section)} · `}
                {passes > 1 ? t('formPass', { n: pos.pass, total: passes }) : null}
              </span>
              {pos.next && (
                <span className={cx(styles.next, changeNow && styles.nextNow)}>
                  {changeNow
                    ? t('formNextNow', { chord: name(pos.next) })
                    : t('formNext', { chord: name(pos.next), bars: barsToNext })}
                </span>
              )}
            </>
          ) : (
            <span className={styles.hint}>{ready ? t('formWaiting') : t('formPlayHint')}</span>
          )}
        </div>
      </header>

      <div className={styles.grid}>
        {shownRows.map(ref => {
          const cells = cellsBySection[ref.section] ?? [];
          const start = orderStartBar(form, ref.orderIndex);
          const isPlayingRow = !!pos && ref.orderIndex === pos.orderIndex && ref.row === currentRow;
          const looping = loop?.orderIndex === ref.orderIndex && loop.row === ref.row;
          const barIndices = cells.slice(ref.row * BARS_PER_ROW, (ref.row + 1) * BARS_PER_ROW).map((_, j) => ref.row * BARS_PER_ROW + j);
          return (
            <div key={`${ref.orderIndex}:${ref.row}`}
              className={cx(styles.row, looping && styles.rowLooping, ref.upcoming && styles.rowUpcoming)}>
              {barIndices.map(barIndex => {
                const parts = cells[barIndex];
                const current = isPlayingRow && pos?.barInSection === barIndex;
                return (
                  <button key={barIndex} type="button" disabled={!ready}
                    className={cx(styles.bar, current && styles.barCurrent)}
                    onClick={() => jumpToBar(start + barIndex)}
                    aria-current={current ? 'true' : undefined}
                    aria-label={`${t('formBar', { n: barIndex + 1 })}: ${parts.map(p => name(p.chord)).join(', ')}`}>
                    <span className={styles.barNumber}>{barIndex + 1}</span>
                    <span className={styles.parts}>
                      {parts.map(p => (
                        <span key={p.chordIndex} style={{ flex: p.share }}
                          className={cx(styles.part, !p.starts && styles.partHeld, current && pos?.chordIndex === p.chordIndex && styles.partLive)}>
                          <span className={styles.chord}>{name(p.chord)}</span>
                          {p.starts && numeral(p.chord) && <span className={styles.numeral}>{numeral(p.chord)}</span>}
                        </span>
                      ))}
                    </span>
                    {current && <span className={styles.progress} style={{ transform: `scaleX(${pos.barProgress})` }} aria-hidden />}
                  </button>
                );
              })}
              {Array.from({ length: BARS_PER_ROW - barIndices.length }, (_, i) => <span key={`pad${i}`} />)}
              <button type="button" disabled={!ready}
                className={cx(styles.loopButton, looping && styles.loopButtonOn)}
                onClick={() => toggleLoop(ref)}
                aria-pressed={looping}
                title={looping ? t('formLoopStop') : t('formLoopRow')}
                aria-label={looping ? t('formLoopStop') : t('formLoopRow')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>

      {form.order.length > 1 && (
        <div className={styles.timeline} role="group" aria-label={t('formTimeline')}>
          {form.order.map((s, i) => {
            const len = sectionLength(form, s);
            const start = orderStartBar(form, i);
            const pass = form.order.slice(0, i + 1).filter(x => x === s).length;
            const sectionPasses = form.order.filter(x => x === s).length;
            const label = [showSectionName(s) && sectionName(s), sectionPasses > 1 && t('formPass', { n: pass, total: sectionPasses })]
              .filter(Boolean).join(' · ');
            const fill = pos ? (pos.orderIndex > i ? 1 : pos.orderIndex === i ? (pos.barInSection + pos.barProgress) / len : 0) : 0;
            return (
              <button key={i} type="button" disabled={!ready} style={{ flex: len / total }}
                className={cx(styles.segment, s !== restSection && styles.segmentOther)}
                onClick={() => jumpToBar(start)} title={label} aria-label={label}>
                <span className={styles.segmentFill} style={{ transform: `scaleX(${fill})` }} />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
