"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ToolInfoButton, ToolInfoPanel, useToolInfo } from './ToolHeader';
import * as Tone from 'tone';
import { MiniFretboard } from '@/components/player/MiniFretboard';
import { ChordPositionsModal } from '@/components/player/ChordPositionsModal';
import { useAudioSynth } from '@/hooks/useAudioSynth';
import { useChordDiagrams, type ChordRef } from '@/hooks/useChordDiagrams';
import { useProgressionLoop, type StrumPattern as LoopStrum } from '@/hooks/useProgressionLoop';
import { analyzeProgression, normalizeNote, scalesForKey } from '@/lib/improv';
import {
  BEAT_OPTIONS, BPM_MAX, BPM_MIN, KEY_NAMES, SECTION_KINDS,
  chartText, chordKey, chordName, chordRoot, colourChords, diatonicChords, emptySketch,
  fallbackVoicing, midiToNote, newId, nextChordKeys, notePc, parseIncoming, parseSketch, respell, romanFor,
  scaleNotes, shapeMidis, sketchFromIncoming, substitutionsFor, toChordDefinition, totalBeats,
  type IncomingSketch, type Mode, type PaletteChord, type Quality, type Section, type SectionKind, type Sketch, type SketchChord,
} from '@/lib/composition';
import { SCALE_FOR_MODE, TEMPLATES } from '@/lib/progressions';
import { fretsKey } from '@/lib/chordVoicing';
import { openTool, takeToolParams } from '@/lib/toolLinks';
import { cx } from '@/lib/cx';
import styles from './CompositionPanel.module.css';

const STORAGE_KEY = 'riffroutine:composition:v1';
const HISTORY_LIMIT = 60;
const BEATS_PER_BAR = 4;

interface CompositionPanelProps {
  /** Leaving the player is fine outside a routine (it would abandon the session there). */
  allowLeave?: boolean;
}

const shapeId = (root: string, quality: Quality) => `${root}${quality === 'major' ? '' : quality}`;

/** Nothing written yet: a link from another tool can take over without asking. */
const isBlank = (s: Sketch) =>
  !s.title.trim() && s.sections.every(sec => !sec.chords.length && !sec.lyrics.trim());

/** Roman numerals of a progression, repeated chords collapsed ("I – V – vi – IV"). */
const romansOf = (chords: Pick<SketchChord, 'degree' | 'quality'>[]) =>
  chords.filter((c, i, a) => i === 0 || chordKey(c) !== chordKey(a[i - 1])).map(romanFor).join(' – ');

export function CompositionPanel({ allowLeave = true }: CompositionPanelProps) {
  const t = useTranslations('CompositionPanel');
  // The intro: first visit, then behind ⓘ.
  const info = useToolInfo('composition');
  const mc = useTranslations('MusicConstants');
  const pn = useTranslations('Progressions');
  const { playRealSound, playNotesAt } = useAudioSynth();
  const { ensure: ensureShapes, get: getShapes } = useChordDiagrams();

  const [sketch, setSketch] = useState<Sketch>(emptySketch);
  const [loaded, setLoaded] = useState(false);
  const [activeId, setActiveId] = useState<string>(() => sketch.sections[0].id);
  const [selected, setSelected] = useState<number | null>(null);
  const [scope, setScope] = useState<'section' | 'song'>('section');
  const [addingSection, setAddingSection] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [copied, setCopied] = useState(false);
  /** Chord whose positions are open in the modal ("N more positions"). */
  const [positionsOf, setPositionsOf] = useState<Pick<SketchChord, 'degree' | 'quality'> | null>(null);
  const closePositions = useCallback(() => setPositionsOf(null), []);
  /** A key / progression sent by another tool while a song is already in progress. */
  const [incoming, setIncoming] = useState<IncomingSketch | null>(null);
  const history = useRef<Sketch[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  // ── Persistence: the sketch survives reloads in this browser ──
  // A link from harmonization ("compose in this key") opens straight in that key when there is
  // nothing to lose; otherwise it asks first (see the banner below).
  useEffect(() => {
    let current: Sketch | null = null;
    try {
      current = parseSketch(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'));
    } catch { /* storage unavailable or corrupt: start empty */ }
    const arrived = parseIncoming(takeToolParams(['key', 'tonality', 'prog', 'sevenths']));
    if (arrived && (!current || isBlank(current))) current = sketchFromIncoming(arrived, current ?? emptySketch());
    else if (arrived) setIncoming(arrived);
    if (current) { setSketch(current); setActiveId(current.sections[0].id); }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sketch)); } catch { /* private mode */ }
  }, [sketch, loaded]);

  /** Structural edits go through here so they can be undone. Typing (title, lyrics) does not. */
  const edit = useCallback((fn: (s: Sketch) => Sketch) => {
    setSketch(prev => {
      history.current = [...history.current.slice(-HISTORY_LIMIT + 1), prev];
      return fn(prev);
    });
    setCanUndo(true);
  }, []);

  const undo = () => {
    const prev = history.current.pop();
    if (!prev) return;
    setSketch(prev);
    setCanUndo(history.current.length > 0);
    if (!prev.sections.some(s => s.id === activeId)) setActiveId(prev.sections[0].id);
    setSelected(null);
  };

  const section = sketch.sections.find(s => s.id === activeId) ?? sketch.sections[0];
  const chords = section.chords;
  const updateSection = (fn: (s: Section) => Section) =>
    edit(s => ({ ...s, sections: s.sections.map(sec => (sec.id === section.id ? fn(sec) : sec)) }));

  const sectionLabel = useCallback((sec: Section, list: Section[] = sketch.sections) => {
    const same = list.filter(s => s.kind === sec.kind);
    const base = t(`sections.${sec.kind}`);
    return same.length > 1 ? `${base} ${same.indexOf(sec) + 1}` : base;
  }, [sketch.sections, t]);

  // ── Chord shapes (the first position is also the voicing that plays) ──
  const shapeRef = useCallback((c: Pick<SketchChord, 'degree' | 'quality'>): ChordRef =>
    ({ root: chordRoot(sketch, c.degree), suffix: c.quality }), [sketch]);

  useEffect(() => {
    ensureShapes(sketch.sections.flatMap(sec => sec.chords.map(shapeRef)));
  }, [sketch.sections, shapeRef, ensureShapes]);

  /** Every position of a chord, and which one the song uses (the picked shape, else the first). */
  const shapesOf = useCallback((c: Pick<SketchChord, 'degree' | 'quality'>) => {
    const ref = shapeRef(c);
    const positions = getShapes(ref);
    const picked = sketch.shapes[shapeId(ref.root, c.quality)];
    const index = picked && positions ? Math.max(0, positions.findIndex(p => fretsKey(p) === picked)) : 0;
    return { ref, positions, index, shape: positions?.[index] };
  }, [shapeRef, getShapes, sketch.shapes]);

  const voicing = useCallback((c: Pick<SketchChord, 'degree' | 'quality'>) => {
    const { ref, shape } = shapesOf(c);
    const midis = shape ? shapeMidis(shape.originalFrets) : fallbackVoicing(notePc(ref.root), c.quality);
    return midis.map(midiToNote);
  }, [shapesOf]);

  /** Picks the shape a chord is shown and played with; the first position is the default. */
  const pickShape = (c: Pick<SketchChord, 'degree' | 'quality'>, index: number) => {
    const { ref, positions } = shapesOf(c);
    const pos = positions?.[index];
    if (!pos) return;
    const id = shapeId(ref.root, c.quality);
    edit(s => {
      const shapes = { ...s.shapes };
      if (index === 0) delete shapes[id];
      else shapes[id] = fretsKey(pos);
      return { ...s, shapes };
    });
    setPositionsOf(null);
  };

  // ── Playback ──
  const steps = useMemo(() => {
    const list = scope === 'song' ? sketch.sections : [section];
    return list.flatMap(sec => sec.chords.map((chord, chordIndex) => ({ chord, sectionId: sec.id, chordIndex })));
  }, [scope, sketch.sections, section]);

  const notesFor = useCallback((step: number) => {
    const at = steps[step];
    return at ? voicing(at.chord) : [];
  }, [steps, voicing]);

  const loopConfig = useMemo(() => ({
    bpm: sketch.bpm,
    beats: steps.map(s => s.chord.beats),
    // "Strum" brushes every beat; "pad" lets one strum ring for the whole chord.
    strum: (sketch.pattern === 'pad' ? 'whole' : 'quarter') as LoopStrum,
    click: false,
    notesFor,
  }), [sketch.bpm, sketch.pattern, steps, notesFor]);

  const { isPlaying, position: loopPosition, start, stop } = useProgressionLoop(loopConfig, playNotesAt);
  const playingStep = loopPosition ? steps[loopPosition.step] : undefined;
  const position = loopPosition && playingStep
    ? { sectionId: playingStep.sectionId, chordIndex: playingStep.chordIndex, beat: loopPosition.beat }
    : null;

  const preview = async (c: Pick<SketchChord, 'degree' | 'quality'>) => {
    if (isPlaying) return;
    await Tone.start();
    playNotesAt(voicing(c), Tone.now() + 0.02, { strum: 0.018, duration: 2, velocity: 0.8 });
  };

  const togglePlay = () => {
    if (isPlaying) { stop(); return; }
    // Within the section, start from the selected chord so a passage can be checked quickly.
    const from = scope === 'section' && selected !== null ? selected : 0;
    start(from);
  };

  // ── Editing ──
  const addChord = (p: Pick<SketchChord, 'degree' | 'quality'>) => {
    const chord: SketchChord = { degree: p.degree, quality: p.quality, beats: BEATS_PER_BAR };
    const at = selected !== null ? selected + 1 : chords.length;
    updateSection(sec => ({ ...sec, chords: [...sec.chords.slice(0, at), chord, ...sec.chords.slice(at)] }));
    setSelected(at);
    preview(p);
  };

  const replaceChord = (idx: number, p: Pick<SketchChord, 'degree' | 'quality'>) => {
    updateSection(sec => ({ ...sec, chords: sec.chords.map((c, i) => (i === idx ? { ...c, ...p } : c)) }));
    preview(p);
  };

  const setBeats = (idx: number, beats: number) =>
    updateSection(sec => ({ ...sec, chords: sec.chords.map((c, i) => (i === idx ? { ...c, beats } : c)) }));

  const moveChord = (idx: number, dir: -1 | 1) => {
    const to = idx + dir;
    if (to < 0 || to >= chords.length) return;
    updateSection(sec => {
      const next = [...sec.chords];
      [next[idx], next[to]] = [next[to], next[idx]];
      return { ...sec, chords: next };
    });
    setSelected(to);
  };

  const removeChord = (idx: number) => {
    updateSection(sec => ({ ...sec, chords: sec.chords.filter((_, i) => i !== idx) }));
    setSelected(chords.length > 1 ? Math.max(0, idx - 1) : null);
  };

  const applyTemplate = (id: string) => {
    const tplChords = TEMPLATES.find(x => x.id === id)?.chords;
    if (!tplChords) return;
    updateSection(sec => ({ ...sec, chords: tplChords.map(c => ({ ...c })) }));
    setSelected(null);
  };

  const addSection = (kind: SectionKind) => {
    const sec: Section = { id: newId(), kind, chords: [], lyrics: '' };
    edit(s => ({ ...s, sections: [...s.sections, sec] }));
    setActiveId(sec.id);
    setSelected(null);
    setAddingSection(false);
  };

  const duplicateSection = () => {
    const copy: Section = { ...section, id: newId(), chords: section.chords.map(c => ({ ...c })), lyrics: '' };
    edit(s => {
      const idx = s.sections.findIndex(x => x.id === section.id);
      return { ...s, sections: [...s.sections.slice(0, idx + 1), copy, ...s.sections.slice(idx + 1)] };
    });
    setActiveId(copy.id);
    setSelected(null);
  };

  const moveSection = (dir: -1 | 1) => edit(s => {
    const idx = s.sections.findIndex(x => x.id === section.id);
    const to = idx + dir;
    if (to < 0 || to >= s.sections.length) return s;
    const next = [...s.sections];
    [next[idx], next[to]] = [next[to], next[idx]];
    return { ...s, sections: next };
  });

  const removeSection = () => {
    if (sketch.sections.length < 2) return;
    const idx = sketch.sections.findIndex(x => x.id === section.id);
    const remaining = sketch.sections.filter(x => x.id !== section.id);
    edit(s => ({ ...s, sections: s.sections.filter(x => x.id !== section.id) }));
    setActiveId(remaining[Math.max(0, idx - 1)].id);
    setSelected(null);
  };

  const setMode = (mode: Mode) => edit(s => {
    if (s.mode === mode) return s;
    const pc = notePc(s.key);
    return { ...s, mode, key: KEY_NAMES[mode].find(k => notePc(k) === pc) ?? KEY_NAMES[mode][0] };
  });

  const setBpm = (bpm: number) => {
    if (!Number.isFinite(bpm)) return;
    setSketch(s => ({ ...s, bpm: Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm))) }));
  };

  const acceptIncoming = () => {
    if (!incoming) return;
    stop();
    const fresh = sketchFromIncoming(incoming, sketch);
    edit(() => fresh);
    setActiveId(fresh.sections[0].id);
    setSelected(null);
    setIncoming(null);
  };

  /** The theory behind the palette: this key, harmonized, in the harmonization panel. */
  const explainChords = () => {
    stop();
    openTool('harmonization', { key: sketch.key, scale: SCALE_FOR_MODE[sketch.mode], size: sketch.sevenths ? 'tetrads' : 'triads' });
  };

  const startNewSong = () => {
    stop();
    const fresh = { ...emptySketch(), key: sketch.key, mode: sketch.mode, bpm: sketch.bpm, shapes: sketch.shapes };
    edit(() => fresh);
    setActiveId(fresh.sections[0].id);
    setSelected(null);
    setConfirmNew(false);
  };

  // ── Guidance: what could come next, what can replace the selected chord ──
  const palette = useMemo(() => diatonicChords(sketch.mode, sketch.sevenths), [sketch.mode, sketch.sevenths]);
  const colours = useMemo(() => colourChords(sketch.mode), [sketch.mode]);
  const reference = selected !== null ? chords[selected] ?? null : chords[chords.length - 1] ?? null;
  const suggestedKeys = useMemo(() => new Set(nextChordKeys(sketch.mode, reference)), [sketch.mode, reference]);
  const suggestedChords = useMemo(() => {
    const all = [...palette, ...colours];
    return [...suggestedKeys].map(k => all.find(p => chordKey(p) === k)).filter((p): p is PaletteChord => !!p);
  }, [suggestedKeys, palette, colours]);
  const selectedChord = selected !== null ? chords[selected] ?? null : null;
  const subs = selectedChord ? substitutionsFor(sketch.mode, selectedChord) : [];

  const templates = TEMPLATES.filter(x => x.mode === sketch.mode);
  const templateRomans = (id: string) => romansOf(TEMPLATES.find(x => x.id === id)?.chords ?? []);

  // ── Melody: scales that fit this section (or the key while it is empty) ──
  const melody = useMemo(() => {
    const tonic = normalizeNote(sketch.key);
    const defs = chords.map(c => toChordDefinition(sketch, c));
    const analysis = defs.length ? analyzeProgression(defs, tonic) : null;
    const list = analysis ? analysis.scales : scalesForKey(tonic, sketch.mode);
    return list.slice(0, 3).map(s => {
      const root = respell(s.root, sketch);
      return { id: `${s.root}:${s.name}`, label: `${root} ${mc.has(`scales.${s.name}.name`) ? mc(`scales.${s.name}.name`) : s.name}`, notes: scaleNotes(root, s.name) };
    });
  }, [chords, sketch, mc]);

  const uniqueChords = useMemo(() => {
    const seen = new Set<string>();
    return chords.filter(c => {
      const id = shapeId(chordRoot(sketch, c.degree), c.quality);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }, [chords, sketch]);

  // ── Sharing ──
  const keyLabel = `${sketch.key} ${t(sketch.mode)}`;
  const copyChart = async () => {
    const text = chartText(sketch, {
      header: `${sketch.title.trim() || t('untitled')} — ${keyLabel} · ${sketch.bpm} BPM`,
      section: sec => sectionLabel(sec),
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked */ }
  };

  const improvise = () => {
    stop();
    const list = chords.slice(0, 16).map(c => {
      const d = toChordDefinition(sketch, c);
      return `${d.note}:${d.type}`;
    }).join(',');
    const params = new URLSearchParams({
      mode: 'improvisation', trackId: 'new', key: normalizeNote(sketch.key), tonality: sketch.mode, bpm: String(sketch.bpm),
    });
    if (list) params.set('chords', list);
    // Full navigation: the player reads its mode once on mount, so a client push to the same
    // route would keep showing this panel (and the browser asks before leaving a running session).
    window.location.assign(`${window.location.pathname}?${params.toString()}`);
  };

  const bars = totalBeats(chords) / BEATS_PER_BAR;
  const songBars = sketch.sections.reduce((n, s) => n + totalBeats(s.chords), 0) / BEATS_PER_BAR;
  const songSeconds = Math.round(songBars * BEATS_PER_BAR * 60 / sketch.bpm);
  const playingHere = (idx: number) => position?.sectionId === section.id && position.chordIndex === idx;
  const fnShort = (fn?: string) => (fn ? t(`fn.${fn}`) : '');

  const renderPaletteButton = (p: PaletteChord, i: number, colour = false) => {
    // A colour chord sharing degree and family with a diatonic one (I7 vs I) defers to it.
    const suggested = suggestedKeys.has(chordKey(p)) && !(colour && palette.some(d => chordKey(d) === chordKey(p)));
    return (
      <button
        key={`${p.degree}-${p.quality}-${i}`}
        type="button"
        onClick={() => addChord(p)}
        className={cx(styles.paletteChord, colour && styles.paletteColour, suggested && styles.paletteSuggested)}
        title={p.hint ? t(`hints.${p.hint}`) : p.fn ? t(`fnLong.${p.fn}`) : undefined}
      >
        <span className={styles.paletteName}>{chordName(sketch, p)}</span>
        <span className={styles.paletteRoman}>{romanFor(p)}</span>
        {p.fn && <span className={styles.paletteFn}>{fnShort(p.fn)}</span>}
      </button>
    );
  };

  return (
    <div className={styles.panel}>
      {/* ── Toolbar: song, key, tempo, play ── */}
      <div className={styles.toolbar}>
        <div className={styles.titleBlock}>
          <span className={styles.eyebrowRow}>
            <span className={styles.eyebrow}>{t('title')}</span>
            <ToolInfoButton state={info} />
          </span>
          <input
            className={styles.titleInput}
            value={sketch.title}
            onChange={e => setSketch(s => ({ ...s, title: e.target.value }))}
            placeholder={t('titlePlaceholder')}
            aria-label={t('titleLabel')}
            maxLength={80}
          />
          <ToolInfoPanel state={info}>
            <p>{t('intro')}</p>
            <p>{t('paletteHint')}</p>
            <p>{t('insertHint')}</p>
            <p>{t('templatesHint')}</p>
          </ToolInfoPanel>
        </div>
        <div className={styles.toolbarControls}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>{t('key')}</span>
            <div className={styles.fieldRow}>
              <select value={sketch.key} onChange={e => edit(s => ({ ...s, key: e.target.value }))} className={styles.select} aria-label={t('key')}>
                {KEY_NAMES[sketch.mode].map(k => <option key={k} value={k}>{k}</option>)}
              </select>
              <div className={styles.segmented} role="group" aria-label={t('mode')}>
                {(['major', 'minor'] as const).map(m => (
                  <button key={m} type="button" onClick={() => setMode(m)} className={cx(styles.segment, sketch.mode === m && styles.segmentActive)} aria-pressed={sketch.mode === m}>
                    {t(m)}
                  </button>
                ))}
              </div>
            </div>
          </label>
          <div className={styles.field}>
            <span className={styles.fieldLabel}>{t('tempo')}</span>
            <div className={styles.fieldRow}>
              <button type="button" className={styles.stepButton} onClick={() => setBpm(sketch.bpm - 5)} aria-label={t('slower')}>−</button>
              <input
                type="number" className={styles.bpmInput} value={sketch.bpm} min={BPM_MIN} max={BPM_MAX}
                onChange={e => setBpm(Number(e.target.value))} aria-label="BPM"
              />
              <button type="button" className={styles.stepButton} onClick={() => setBpm(sketch.bpm + 5)} aria-label={t('faster')}>+</button>
            </div>
          </div>
          <div className={styles.field}>
            <span className={styles.fieldLabel}>{t('pattern')}</span>
            <div className={styles.segmented} role="group" aria-label={t('pattern')}>
              {(['strum', 'pad'] as const).map(p => (
                <button key={p} type="button" onClick={() => setSketch(s => ({ ...s, pattern: p }))} className={cx(styles.segment, sketch.pattern === p && styles.segmentActive)} aria-pressed={sketch.pattern === p}>
                  {t(`patterns.${p}`)}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.field}>
            <span className={styles.fieldLabel}>{t('loop')}</span>
            <div className={styles.segmented} role="group" aria-label={t('loop')}>
              {(['section', 'song'] as const).map(sc => (
                <button key={sc} type="button" onClick={() => setScope(sc)} className={cx(styles.segment, scope === sc && styles.segmentActive)} aria-pressed={scope === sc}>
                  {t(`scope.${sc}`)}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={togglePlay} className={styles.playButton} disabled={!steps.length && !isPlaying}>
            {isPlaying ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" /></svg>
            )}
            {isPlaying ? t('stop') : t('play')}
          </button>
        </div>
      </div>

      {incoming && (
        <div className={styles.incoming} role="status">
          <div>
            <p className={styles.incomingText}>
              {incoming.chords.length
                ? t('incoming.withProgression', { key: `${incoming.key} ${t(incoming.mode)}`, chords: romansOf(incoming.chords) })
                : t('incoming.keyOnly', { key: `${incoming.key} ${t(incoming.mode)}` })}
            </p>
            <p className={styles.hint}>{t('incoming.hint')}</p>
          </div>
          <div className={styles.headActions}>
            <button type="button" className={styles.secondaryButton} onClick={acceptIncoming}>{t('incoming.accept')}</button>
            <button type="button" className={styles.ghostButton} onClick={() => setIncoming(null)}>{t('incoming.dismiss')}</button>
          </div>
        </div>
      )}

      {/* ── Song structure ── */}
      <div className={styles.structure}>
        <div className={styles.sectionTabs} role="tablist" aria-label={t('structure')}>
          {sketch.sections.map(sec => {
            const isActive = sec.id === section.id;
            const isSounding = isPlaying && position?.sectionId === sec.id;
            return (
              <button
                key={sec.id} type="button" role="tab" aria-selected={isActive}
                onClick={() => { setActiveId(sec.id); setSelected(null); }}
                className={cx(styles.sectionTab, isActive && styles.sectionTabActive)}
              >
                {isSounding && <span className={styles.soundingDot} aria-hidden="true" />}
                {sectionLabel(sec)}
                <span className={styles.sectionBars}>{totalBeats(sec.chords) / BEATS_PER_BAR || ''}</span>
              </button>
            );
          })}
          <button type="button" onClick={() => setAddingSection(v => !v)} className={styles.addSection} aria-expanded={addingSection}>
            + {t('addSection')}
          </button>
        </div>
        {addingSection && (
          <div className={styles.kindPicker}>
            {SECTION_KINDS.map(kind => (
              <button key={kind} type="button" onClick={() => addSection(kind)} className={styles.kindChip}>{t(`sections.${kind}`)}</button>
            ))}
          </div>
        )}
        <p className={styles.songMeta}>
          {t('songMeta', { sections: sketch.sections.length, bars: songBars, minutes: Math.floor(songSeconds / 60), seconds: String(songSeconds % 60).padStart(2, '0') })}
        </p>
      </div>

      <div className={styles.workspace}>
        {/* ── Left: progression + palette ── */}
        <div className={styles.main}>
          <section className={styles.card}>
            <div className={styles.cardHead}>
              <div>
                <h3 className={styles.cardTitle}>{sectionLabel(section)}</h3>
                <p className={styles.cardSub}>{chords.length ? t('barsCount', { count: bars }) : t('emptySectionHint')}</p>
              </div>
              <div className={styles.headActions}>
                <button type="button" className={styles.ghostButton} onClick={undo} disabled={!canUndo}>{t('undo')}</button>
                <button type="button" className={styles.ghostButton} onClick={duplicateSection}>{t('duplicate')}</button>
                <button type="button" className={styles.iconButton} onClick={() => moveSection(-1)} disabled={sketch.sections[0].id === section.id} aria-label={t('moveSectionLeft')}>←</button>
                <button type="button" className={styles.iconButton} onClick={() => moveSection(1)} disabled={sketch.sections[sketch.sections.length - 1].id === section.id} aria-label={t('moveSectionRight')}>→</button>
                <button type="button" className={styles.ghostButton} onClick={removeSection} disabled={sketch.sections.length < 2}>{t('removeSection')}</button>
              </div>
            </div>

            {chords.length > 0 ? (
              <div className={styles.board}>
                {chords.map((c, i) => {
                  const live = playingHere(i);
                  return (
                    <button
                      key={i} type="button"
                      onClick={() => { setSelected(selected === i ? null : i); if (selected !== i) preview(c); }}
                      className={cx(styles.bar, selected === i && styles.barSelected, live && styles.barLive)}
                      style={{ gridColumn: `span ${Math.min(c.beats, 8)}` }}
                      aria-pressed={selected === i}
                    >
                      <span className={styles.barChord}>{chordName(sketch, c)}</span>
                      <span className={styles.barRoman}>{romanFor(c)}</span>
                      <span className={styles.beatDots} aria-hidden="true">
                        {Array.from({ length: c.beats }).map((_, b) => (
                          <span key={b} className={cx(styles.beatDot, live && position && position.beat >= b && styles.beatDotOn)} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={styles.emptyBoard}>
                <p>{t('emptyBoard')}</p>
                <div className={styles.templateChips}>
                  {templates.slice(0, 4).map(x => (
                    <button key={x.id} type="button" className={styles.templateChip} onClick={() => applyTemplate(x.id)}>
                      <span>{pn(x.id)}</span>
                      <span className={styles.templateRomans}>{templateRomans(x.id)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedChord && selected !== null && (
              <div className={styles.inspector}>
                <div className={styles.inspectorRow}>
                  <span className={styles.inspectorName}>{chordName(sketch, selectedChord)}</span>
                  <div className={styles.segmented} role="group" aria-label={t('duration')}>
                    {BEAT_OPTIONS.map(b => (
                      <button key={b} type="button" onClick={() => setBeats(selected, b)} className={cx(styles.segment, selectedChord.beats === b && styles.segmentActive)} aria-pressed={selectedChord.beats === b}>
                        {t(`beats.${b}`)}
                      </button>
                    ))}
                  </div>
                  <div className={styles.inspectorActions}>
                    <button type="button" className={styles.iconButton} onClick={() => moveChord(selected, -1)} disabled={selected === 0} aria-label={t('moveLeft')}>←</button>
                    <button type="button" className={styles.iconButton} onClick={() => moveChord(selected, 1)} disabled={selected === chords.length - 1} aria-label={t('moveRight')}>→</button>
                    <button type="button" className={styles.ghostButton} onClick={() => removeChord(selected)}>{t('remove')}</button>
                  </div>
                </div>
                {subs.length > 0 && (
                  <div className={styles.inspectorRow}>
                    <span className={styles.groupLabel}>{t('tryInstead')}</span>
                    <div className={styles.chips}>
                      {subs.map(s => (
                        <button key={`${s.degree}${s.quality}`} type="button" className={styles.subChip} onClick={() => replaceChord(selected, s)}>
                          <strong>{chordName(sketch, s)}</strong>
                          <span>{t(`reasons.${s.reason}`)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className={styles.card}>
            <div className={styles.cardHead}>
              <div>
                <h3 className={styles.cardTitle}>{t('paletteTitle', { key: keyLabel })}</h3>
                {/* What tends to come next: content, so it stays (how the palette works is in the ⓘ) */}
                {reference && suggestedChords.length > 0 && (
                  <p className={styles.cardSub}>
                    {t('nextHint', { chord: chordName(sketch, reference), list: suggestedChords.map(p => chordName(sketch, p)).join(', ') })}
                  </p>
                )}
              </div>
              <div className={styles.headActions}>
                <label className={styles.toggle}>
                  <input type="checkbox" checked={sketch.sevenths} onChange={e => setSketch(s => ({ ...s, sevenths: e.target.checked }))} />
                  <span>{t('sevenths')}</span>
                </label>
                {allowLeave && (
                  <button type="button" className={styles.linkButton} onClick={explainChords}>
                    {t('whyChords')} <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>
            </div>

            <div className={styles.group}>
              <span className={styles.groupLabel}>{t('diatonic')}</span>
              <div className={styles.palette}>{palette.map((p, i) => renderPaletteButton(p, i))}</div>
            </div>
            <div className={styles.group}>
              <span className={styles.groupLabel}>{t('colour')}</span>
              <div className={styles.palette}>{colours.map((p, i) => renderPaletteButton(p, i, true))}</div>
            </div>
            <div className={styles.group}>
              <span className={styles.groupLabel}>{t('templatesTitle')}</span>
              <div className={styles.templateChips}>
                {templates.map(x => (
                  <button key={x.id} type="button" className={styles.templateChip} onClick={() => applyTemplate(x.id)}>
                    <span>{pn(x.id)}</span>
                    <span className={styles.templateRomans}>{templateRomans(x.id)}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* ── Right: how to play it, melody, lyrics, share ── */}
        <aside className={styles.side}>
          <section className={styles.card}>
            <h3 className={styles.cardTitle}>{t('shapesTitle')}</h3>
            {uniqueChords.length ? (
              <div className={styles.shapes}>
                {uniqueChords.map(c => {
                  const { ref, positions, shape } = shapesOf(c);
                  return (
                    <div key={shapeId(ref.root, c.quality)} className={styles.shape}>
                      <span className={styles.shapeName}>{chordName(sketch, c)}</span>
                      {shape ? (
                        <MiniFretboard positionData={shape} rootNote={ref.root} playRealSound={playRealSound} />
                      ) : (
                        <span className={styles.hint}>{positions ? t('noShape') : '…'}</span>
                      )}
                      {positions && positions.length > 1 && (
                        <button type="button" className={styles.linkButton} onClick={() => setPositionsOf(c)}>
                          {t('morePositions', { count: positions.length - 1 })}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className={styles.hint}>{t('shapesEmpty')}</p>
            )}
          </section>

          <section className={styles.card}>
            <h3 className={styles.cardTitle}>{t('melodyTitle')}</h3>
            <p className={styles.cardSub}>{chords.length ? t('melodyHint') : t('melodyKeyHint')}</p>
            <ul className={styles.scaleList}>
              {melody.map(s => (
                <li key={s.id} className={styles.scaleItem}>
                  <span className={styles.scaleName}>{s.label}</span>
                  <span className={styles.scaleNotes}>{s.notes.join(' ')}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.card}>
            <h3 className={styles.cardTitle}>{t('lyricsTitle', { section: sectionLabel(section) })}</h3>
            <textarea
              value={section.lyrics}
              onChange={e => setSketch(s => ({ ...s, sections: s.sections.map(sec => (sec.id === section.id ? { ...sec, lyrics: e.target.value } : sec)) }))}
              placeholder={t('lyricsPlaceholder')}
              className={styles.lyrics}
            />
          </section>

          <section className={styles.card}>
            <div className={styles.shareActions}>
              <button type="button" className={styles.secondaryButton} onClick={copyChart}>{copied ? t('copied') : t('copyChart')}</button>
              {allowLeave && (
                <button type="button" className={styles.secondaryButton} onClick={improvise} disabled={!chords.length}>{t('improvise')}</button>
              )}
              {confirmNew ? (
                <div className={styles.confirmRow}>
                  <span>{t('newConfirm')}</span>
                  <button type="button" className={styles.dangerButton} onClick={startNewSong}>{t('newYes')}</button>
                  <button type="button" className={styles.ghostButton} onClick={() => setConfirmNew(false)}>{t('cancel')}</button>
                </div>
              ) : (
                <button type="button" className={styles.ghostButton} onClick={() => setConfirmNew(true)}>{t('newSong')}</button>
              )}
            </div>
            <p className={styles.hint}>{t('savedLocally')}</p>
          </section>
        </aside>
      </div>

      {positionsOf && (() => {
        const { ref, positions, index } = shapesOf(positionsOf);
        return positions?.length ? (
          <ChordPositionsModal
            name={chordName(sketch, positionsOf)}
            rootNote={ref.root}
            positions={positions}
            selected={index}
            onSelect={i => pickShape(positionsOf, i)}
            playRealSound={playRealSound}
            onClose={closePositions}
          />
        ) : null;
      })()}
    </div>
  );
}
