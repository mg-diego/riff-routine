"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { CHROMATIC_NOTES } from '@/lib/constants';
import { useTranslations } from 'next-intl';
import { keyRootName, noteNamesFor } from '@/lib/harmony';
import { SmartFretboard } from '@/components/player/SmartFretboard';
import { supabase } from '@/lib/supabase';
import { rememberBackingTrack } from '@/lib/backingTracks';
import { getYoutubeId } from '@/lib/utils';
import { BackingTrack, ChordDefinition } from '@/lib/types';
import {
  analyzeProgression, chordLabel, chordPitchClasses, chordScalesInKey, keyScaleFor, normalizeNote, parseProgression,
  progressionText, romanNumeral, scaleNoteNames, scalesForChord, scalesForKey,
  type ScaleSuggestion,
} from '@/lib/improv';
import { NO_CHORD, type FormChord } from '@/lib/trackForm';
import { useYouTubePlayer } from '@/hooks/useYouTubePlayer';
import { useChordLoop, BEATS_PER_CHORD, DEFAULT_LOOP_BPM } from '@/hooks/useChordLoop';
import { FormGrid, type LiveHarmony } from './FormGrid';
import { ToolInfoButton, ToolInfoPanel, useToolInfo } from './ToolHeader';
import { Segmented } from './PanelControls';
import styles from './ImprovPanel.module.css';
import { cx } from '@/lib/cx';

const TONALITY_TYPES = ['major', 'minor'] as const;
/** Longest wheel the text box takes (the loop and the suggestions stay readable). */
const MAX_CHORDS = 32;

interface ImprovPanelProps {
  initialTrack: BackingTrack | null;
  onBack: () => void;
  onSaved: () => void;
  /** The track's tempo (when it loads and when it is typed): the header metronome takes it. */
  onTempo?: (bpm: number | null) => void;
}

const sameScale = (a: ScaleSuggestion | null, b: ScaleSuggestion | null) =>
  !!a && !!b && a.root === b.root && a.name === b.name;

const isPlayed = (c: FormChord | null | undefined): c is FormChord => !!c && c.note !== NO_CHORD;
const chordTones = (c: ChordDefinition) => chordPitchClasses(c).map(pc => CHROMATIC_NOTES[pc]);

export function ImprovPanel({ initialTrack, onBack, onSaved, onTempo }: ImprovPanelProps) {
  const t = useTranslations('ImprovPanel');
  const mc = useTranslations('MusicConstants');
  // Why these scales, what the chosen one sounds like and how to read the neck: first visit, then behind ⓘ.
  const info = useToolInfo('improvisation');

  const [activeTrackId, setActiveTrackId] = useState<string | null>(initialTrack?.id || null);
  const [ytLink, setYtLink] = useState(initialTrack?.youtube_url || '');
  const [trackTitle, setTrackTitle] = useState(initialTrack?.title || '');
  const [tonalityRoot, setTonalityRoot] = useState(initialTrack?.tonality_note || '');
  const [tonalityType, setTonalityType] = useState(initialTrack?.tonality_type || '');
  const [chords, setChords] = useState<ChordDefinition[]>(initialTrack?.chords || []);
  /** The chords as typed ("Am F C G"); `chords` is what could be read from it. */
  const [chordText, setChordText] = useState(() => progressionText(initialTrack?.chords || []));
  const [unknownChords, setUnknownChords] = useState<string[]>([]);
  /** Unreadable words are only pointed out once the box is left, not mid-word. */
  const [showUnknown, setShowUnknown] = useState(false);
  const [bpm, setBpm] = useState<number | ''>(initialTrack?.bpm || '');

  const [activeScale, setActiveScale] = useState<ScaleSuggestion | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { onTempo?.(bpm || null); }, [bpm, onTempo]);

  const isSystemTrack = initialTrack ? initialTrack.user_id === null : false;
  const canEdit = !isSystemTrack;

  useEffect(() => () => { if (savedTimer.current) clearTimeout(savedTimer.current); }, []);

  const ytVideoId = useMemo(() => getYoutubeId(ytLink), [ytLink]);
  // The YouTube player (~1 MB of scripts) loads on the first click; until then, its thumbnail.
  const [videoStarted, setVideoStarted] = useState(false);
  useEffect(() => { setVideoStarted(false); }, [ytVideoId]);

  // Official tracks with a form: the chart follows the video (IFrame API player instead of a plain embed)
  // and the fretboard shows the chord sounding and the next one; the scale can stay one for the whole
  // track or follow the chords.
  const form = initialTrack?.form ?? null;
  const ytHost = useRef<HTMLDivElement>(null);
  const player = useYouTubePlayer(ytHost, ytVideoId, videoStarted && !!form);
  const [live, setLive] = useState<LiveHarmony | null>(null);
  const [followChords, setFollowChords] = useState(true);
  const [scaleMode, setScaleMode] = useState<'key' | 'chord'>('key');
  /** Scale picked by hand for a chord (by its label) when the scale follows the chords. */
  const [chordScalePicks, setChordScalePicks] = useState<Record<string, string>>({});
  const handleChordChange = useCallback((harmony: LiveHarmony | null) => setLive(harmony), []);

  // Without a video the typed chords are the backing: strummed in a loop, one bar each, and the
  // neck follows them the way it follows an official track's form.
  const loopEnabled = !ytVideoId && !form;
  const loop = useChordLoop(chords, bpm || DEFAULT_LOOP_BPM, loopEnabled);
  const loopLive = useMemo((): LiveHarmony | null => {
    const pos = loop.position;
    if (!pos || !chords[pos.step]) return null;
    const next = chords.length > 1 ? chords[(pos.step + 1) % chords.length] : null;
    return {
      chord: { ...chords[pos.step], bars: 1 },
      next: next ? { ...next, bars: 1 } : null,
      barsToNext: 1,
      near: pos.beat >= BEATS_PER_CHORD - 2,
    };
  }, [loop.position, chords]);
  const loopStep = loop.isPlaying ? loop.position?.step ?? null : null;
  /** Something moves the chords under the scale: an official track's form or the typed loop. */
  const hasTimeline = !!form || (loopEnabled && chords.length > 0);
  /** "One scale / Per chord" only makes sense with more than one chord. */
  const canSplit = !!form || (hasTimeline && new Set(chords.map(chordLabel)).size > 1);
  const harmony = form ? live : loopLive;

  const liveChord = isPlayed(harmony?.chord) ? harmony.chord : null;
  const nextChord = liveChord && isPlayed(harmony?.next) && chordLabel(harmony.next) !== chordLabel(liveChord) ? harmony.next : null;
  const liveRoot = liveChord ? normalizeNote(liveChord.note) : null;
  const following = hasTimeline && followChords;
  const chordNotes = following && liveChord ? chordTones(liveChord) : undefined;
  // The next chord only takes the neck just before the change (the chart above already says what comes).
  const nextNotes = following && nextChord && harmony?.near ? chordTones(nextChord) : undefined;
  const scaleName = (name: string) => (mc.has(`scales.${name}.name`) ? mc(`scales.${name}.name`) : name);
  const keyName = (root: string, type: string) => `${root ? keyRootName(root, type) : ''} ${type ? t(`tonalityTypes.${type}`).toLowerCase() : ''}`.trim();

  // ── Suggestions: from the chords when there are any, otherwise from the key ──
  const analysis = useMemo(() => analyzeProgression(chords, tonalityRoot || null), [chords, tonalityRoot]);

  const suggestions: ScaleSuggestion[] = useMemo(() => {
    if (analysis) return analysis.scales;
    if (tonalityRoot && tonalityType) return scalesForKey(tonalityRoot, tonalityType);
    return [];
  }, [analysis, tonalityRoot, tonalityType]);

  const tonic = analysis?.tonic || tonalityRoot;
  const tonicName = tonic ? keyRootName(tonic, analysis?.tonality ?? tonalityType) : '';
  const hasKey = !!(tonalityRoot && tonalityType);
  // An empty key can be filled in from what the chords suggest.
  const detectedKey = analysis && analysis.fit !== 'approx' && !tonalityRoot
    ? { root: analysis.tonic, type: analysis.tonality }
    : null;

  // Keep a scale on the fretboard: the first suggestion whenever the list changes.
  const suggestionsKey = suggestions.map(s => `${s.root}:${s.name}`).join('|');
  useEffect(() => {
    setActiveScale(suggestions[0] ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestionsKey]);

  // ── The scale following the chords: per chord, the one that changes the key's scale the least ──
  const byChord = canSplit && scaleMode === 'chord';
  const keyScale = useMemo(
    () => keyScaleFor(suggestions, tonic, analysis?.tonality ?? (tonalityType === 'major' || tonalityType === 'minor' ? tonalityType : '')),
    [suggestions, tonic, analysis, tonalityType],
  );
  const firstChord: ChordDefinition | null = useMemo(
    () => (form
      ? form.order.flatMap(id => form.sections[id] ?? []).find(c => c.note !== NO_CHORD) ?? null
      : chords.find(c => c.note && c.type) ?? null),
    [form, chords],
  );
  const scaleChord = liveChord ?? firstChord;
  const chordScaleOptions = byChord && scaleChord ? chordScalesInKey(scaleChord, keyScale) : [];
  const scaleForChord = (chord: ChordDefinition) => {
    const options = chordScalesInKey(chord, keyScale);
    return options.find(o => o.name === chordScalePicks[chordLabel(chord)]) ?? options[0] ?? null;
  };
  const shownScale = (byChord && scaleChord ? scaleForChord(scaleChord) : null) ?? activeScale;
  /** A sharp name as the scale on show writes it (Eb in C minor, not D#). */
  const scaleNames = shownScale ? noteNamesFor(shownScale.root, shownScale.name) : CHROMATIC_NOTES;
  const written = (note: string, names = scaleNames) => names[CHROMATIC_NOTES.indexOf(normalizeNote(note))] ?? note;
  const shownNotes = shownScale ? scaleNoteNames(shownScale.root, shownScale.name) : [];
  // Per chord, just before a change of scale the neck shows both: notes in both, those that leave
  // and those that come in, to choose between staying on common notes or moving to the new ones.
  // The scale itself only changes at the change, in the same region.
  const nextScale = byChord && following && harmony?.near && nextChord ? scaleForChord(nextChord) : null;
  const nextScaleNotes = nextScale ? scaleNoteNames(nextScale.root, nextScale.name) : [];
  const nextNames = nextScale ? noteNamesFor(nextScale.root, nextScale.name) : scaleNames;
  const listNotes = (notes: string[], names = scaleNames) => notes.map(n => written(n, names)).join(' ');
  const overlap = nextScale && nextScaleNotes.some(n => !shownNotes.includes(n)) ? {
    common: shownNotes.filter(n => nextScaleNotes.includes(n)),
    leaving: shownNotes.filter(n => !nextScaleNotes.includes(n)),
    incoming: nextScaleNotes.filter(n => !shownNotes.includes(n)),
  } : null;

  const perChord = useMemo(() => {
    const seen = new Set<string>();
    return chords
      .filter(c => c.note && c.type)
      .filter(c => { const k = chordLabel(c); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(c => ({ label: chordLabel(c), scales: scalesForChord(c) }));
  }, [chords]);

  const fitMessage = (() => {
    if (!analysis) return hasKey ? t('fitKey', { key: keyName(tonalityRoot, tonalityType) }) : null;
    if (analysis.keyMismatch) return t('keyMismatch', { key: keyName(tonalityRoot, tonalityType), tonic: tonicName });
    if (analysis.fit === 'blues') return t('fitBlues', { tonic: tonicName });
    if (analysis.fit === 'approx') return t('fitApprox', { tonic: tonicName });
    return t('fitExact', { tonic: tonicName });
  })();

  // ── Editing ──
  const handleChordText = (value: string) => {
    setChordText(value);
    setShowUnknown(false);
    const read = parseProgression(value);
    setChords(read.chords.slice(0, MAX_CHORDS));
    setUnknownChords(read.unknown);
  };

  // A track is worth keeping with a video or with chords (the chords alone are a loop).
  const canSave = !!ytVideoId || chords.length > 0;

  const handleSave = async () => {
    if (!canSave) return;
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const payload = {
        user_id: user.id,
        // Without a video, the chords name it ("Am F C G").
        title: trackTitle.trim() || (ytVideoId ? t('defaultTrackTitle') : progressionText(chords).slice(0, 80)),
        youtube_url: ytVideoId ? ytLink : '',
        tonality_note: tonalityRoot || null,
        tonality_type: tonalityType || null,
        chords: chords.filter(c => c.note && c.type),
        bpm: bpm || null,
      };
      const { data, error } = activeTrackId && activeTrackId !== 'new'
        ? await supabase.from('backing_tracks').update(payload).eq('id', activeTrackId).select().single()
        : await supabase.from('backing_tracks').insert(payload).select().single();
      if (error || !data) return;
      setActiveTrackId(data.id);
      // The library shows it on the way back without waiting for its refetch.
      rememberBackingTrack(data as BackingTrack);
      setJustSaved(true);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setJustSaved(false), 2000);
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  const scaleLabel = (sc: { root: string; name: string }) => `${written(sc.root, noteNamesFor(sc.root, sc.name))} ${scaleName(sc.name)}`;
  const isSavedTrack = !!activeTrackId && activeTrackId !== 'new';
  const activeDesc = shownScale && mc.has(`scales.${shownScale.name}.desc`) ? mc(`scales.${shownScale.name}.desc`) : null;
  const scaleHint = byChord
    ? keyScale && t('chordScaleHint', { scale: scaleLabel(keyScale) })
    : fitMessage;
  const warn = !byChord && !!(analysis?.keyMismatch || analysis?.fit === 'approx');

  // Under the neck, the same marks as its dots: only what is on it now.
  // The neck draws the chosen scale; the chord only marks which of its notes it has.
  const chordInScale = chordNotes?.filter(n => shownNotes.includes(n)) ?? [];
  const legend = following && liveChord && shownScale && (overlap && nextScale && nextChord ? (
    <div className={styles.legend} aria-live="polite">
      <span className={styles.legendItem}>
        {t('overlapTitle', { from: scaleLabel(shownScale), to: scaleLabel(nextScale) })}
      </span>
      {overlap.common.length > 0 && (
        <span className={styles.legendItem}>
          <span className={cx(styles.legendDot, styles.legendGhost)} aria-hidden />
          {t('overlapCommon', { notes: listNotes(overlap.common) })}
        </span>
      )}
      {overlap.leaving.length > 0 && (
        <span className={styles.legendItem}>
          <span className={cx(styles.legendDot, styles.legendLeaving)} aria-hidden />
          {t('overlapLeaving', { chord: chordLabel(liveChord), notes: listNotes(overlap.leaving) })}
        </span>
      )}
      <span className={styles.legendItem}>
        <span className={cx(styles.legendDot, styles.legendIncoming)} aria-hidden />
        {t('overlapIncoming', { chord: chordLabel(nextChord), notes: listNotes(overlap.incoming, nextNames) })}
      </span>
    </div>
  ) : (
    <div className={styles.legend} aria-live="polite">
      <span className={styles.legendItem}>
        <span className={cx(styles.legendDot, styles.legendGhost)} aria-hidden />
        {t('followScale', { scale: scaleLabel(shownScale) })}
      </span>
      {chordInScale.length > 0 && (
        <span className={styles.legendItem}>
          <span className={styles.legendDot} aria-hidden />
          {t('followChordTones', { chord: chordLabel(liveChord), notes: listNotes(chordInScale) })}
        </span>
      )}
      {liveRoot && chordInScale.includes(liveRoot) && (
        <span className={styles.legendItem}>
          <span className={cx(styles.legendDot, styles.legendRoot)} aria-hidden />
          {t('followRoot', { note: written(liveRoot) })}
        </span>
      )}
      {nextChord && (
        <span className={cx(styles.legendItem, !nextNotes && styles.legendItemIdle)}>
          <span className={cx(styles.legendDot, styles.legendNext)} aria-hidden />
          {t('followNext', { chord: chordLabel(nextChord) })}
        </span>
      )}
    </div>
  ));

  return (
    <div className={styles.panel}>
      {/* Top bar */}
      <div className={styles.topBar}>
        <button onClick={onBack} className={styles.backButton}>← {t('backToLibrary')}</button>
        <div className={styles.topActions}>
          {isSystemTrack ? (
            <span className={styles.officialBadge} title={t('officialDisclaimer')}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
              </svg>
              {t('officialBadge')}
            </span>
          ) : (
            <button onClick={handleSave} disabled={isSaving || !canSave} className={styles.saveButton}
              title={!canSave ? t('saveNeedsContent') : undefined}>
              {isSaving ? t('saving') : justSaved ? `✓ ${t('saved')}` : isSavedTrack ? t('updateTrack') : t('saveTrack')}
            </button>
          )}
        </div>
      </div>

      <div className={styles.layout}>
        {/* ── Side: track (video) + harmony ── */}
        <aside className={styles.side}>
          <section className={styles.card}>
            {ytVideoId ? (
              <div className={styles.video}>
                {videoStarted && form ? (
                  <div ref={ytHost} className={styles.ytHost} />
                ) : videoStarted ? (
                  <iframe src={`https://www.youtube.com/embed/${ytVideoId}?autoplay=1`}
                    className={styles.iframe}
                    title={trackTitle || t('defaultTrackTitle')}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <button type="button" className={styles.videoPoster} onClick={() => setVideoStarted(true)}
                    aria-label={t('playVideo')}>
                    <img src={`https://i.ytimg.com/vi/${ytVideoId}/hqdefault.jpg`} alt="" className={styles.videoPosterImage} />
                    <span className={styles.videoPlay} aria-hidden>
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8V4z" /></svg>
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className={styles.videoEmpty}>
                <p className={styles.videoEmptyText}>{t('analyzerDescription')}</p>
                {loopEnabled && chords.length > 0 && (
                  <div className={styles.loopRow}>
                    <button type="button" onClick={() => (loop.isPlaying ? loop.stop() : loop.start())}
                      disabled={!loop.ready && !loop.isPlaying}
                      className={cx(styles.loopButton, loop.isPlaying && styles.loopButtonOn)}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                        {loop.isPlaying ? <rect x="6" y="6" width="12" height="12" rx="1.5" /> : <path d="M7 4l13 8-13 8V4z" />}
                      </svg>
                      {loop.isPlaying ? t('loopStop') : t('loopPlay')}
                    </button>
                    <span className={styles.loopHint}>{t('loopHint')}</span>
                  </div>
                )}
                <div className={styles.linkField}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  <input
                    type="url"
                    value={ytLink}
                    onChange={e => setYtLink(e.target.value)}
                    placeholder={t('backingTrackPlaceholder')}
                    className={styles.linkInput}
                  />
                </div>
                {ytLink && !ytVideoId && <p className={styles.linkError}>{t('invalidLink')}</p>}
              </div>
            )}

            <div className={styles.trackMeta}>
              <input
                value={trackTitle}
                onChange={e => setTrackTitle(e.target.value)}
                disabled={!canEdit}
                placeholder={t('trackTitlePlaceholder')}
                className={styles.titleInput}
                aria-label={t('trackTitlePlaceholder')}
              />
              <div className={styles.metaRow}>
                <label className={styles.bpmField}>
                  <input
                    type="number" min="40" max="300"
                    value={bpm}
                    onChange={e => setBpm(e.target.value === '' ? '' : parseInt(e.target.value))}
                    disabled={!canEdit}
                    placeholder={loopEnabled ? String(DEFAULT_LOOP_BPM) : '—'}
                    className={styles.bpmInput}
                  />
                  <span>BPM</span>
                </label>
                {canEdit && ytVideoId && (
                  <button onClick={() => setYtLink('')} className={styles.textButton}>{t('changeVideo')}</button>
                )}
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>{t('keyTitle')}</h3>
              {detectedKey && canEdit && (
                <span className={styles.detected}>
                  {t('detectedKey', { key: keyName(detectedKey.root, detectedKey.type) })}
                  <button className={styles.textButton}
                    onClick={() => { setTonalityRoot(detectedKey.root); setTonalityType(detectedKey.type); }}>
                    {t('useDetected')}
                  </button>
                </span>
              )}
            </div>
            {canEdit ? (
              <div className={styles.keyRow}>
                <select value={tonalityRoot} onChange={e => setTonalityRoot(e.target.value)}
                  className={styles.select} aria-label={t('rootLabel')}>
                  <option value="">{t('rootLabel')}</option>
                  {CHROMATIC_NOTES.map(note => <option key={note} value={note}>{tonalityType ? keyRootName(note, tonalityType) : note}</option>)}
                </select>
                <div className={styles.segmented} role="group" aria-label={t('typeLabel')}>
                  {TONALITY_TYPES.map(type => (
                    <button key={type}
                      onClick={() => setTonalityType(tonalityType === type ? '' : type)}
                      className={cx(styles.segment, tonalityType === type && styles.segmentActive)}
                      aria-pressed={tonalityType === type}>
                      {t(`tonalityTypes.${type}`)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className={styles.keyReadOnly}>
                {tonalityRoot ? keyName(tonalityRoot, tonalityType) : detectedKey ? keyName(detectedKey.root, detectedKey.type) : '—'}
              </p>
            )}

            <div className={styles.divider} />

            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                {t('chordsTitle')} {canEdit && <span className={styles.optional}>{t('optional')}</span>}
              </h3>
              {ytVideoId && (
                <a href={`https://chordify.net/search/${encodeURIComponent(`https://youtu.be/${ytVideoId}`)}`}
                  target="_blank" rel="noopener noreferrer" className={styles.textButton} title={t('chordifyHint')}>
                  Chordify ↗
                </a>
              )}
            </div>

            {canEdit && (
              <div className={styles.chordField}>
                <input
                  value={chordText}
                  onChange={e => handleChordText(e.target.value)}
                  onBlur={() => setShowUnknown(true)}
                  placeholder={t('chordsPlaceholder')}
                  aria-label={t('chordsTitle')}
                  className={styles.chordInput}
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoFocus={!ytLink && !tonalityRoot && chords.length === 0}
                />
                {showUnknown && unknownChords.length > 0 ? (
                  <p className={styles.linkError}>{t('chordsUnknown', { chords: unknownChords.join(', ') })}</p>
                ) : chords.length === 0 && (
                  <p className={styles.chordHint}>{t('emptyChordsMessage')}</p>
                )}
              </div>
            )}

            {chords.length > 0 ? (
              <div className={styles.chordList}>
                {chords.map((chord, idx) => {
                  const numeral = chord.note && tonic ? romanNumeral(chord, tonic) : '';
                  return (
                    <div key={idx} className={styles.chordPill}>
                      <span className={cx(styles.chordName, loopStep === idx && styles.chordNameLive)}>{chordLabel(chord)}</span>
                      <span className={styles.numeral}>{numeral || '·'}</span>
                    </div>
                  );
                })}
              </div>
            ) : !canEdit && (
              <p className={styles.muted}>{t('noChords')}</p>
            )}
          </section>
        </aside>

        {/* ── Main: the scale (picked once), then the chart and the neck right under it ── */}
        <div className={styles.main}>
          <section className={cx(styles.card, styles.scalesCard)}>
            <div className={styles.scalePicker}>
              <h3 className={styles.cardTitle}>
                {byChord && scaleChord
                  ? t('chordScaleFor', { chord: chordLabel(scaleChord) })
                  : <>{t('scalesTitle')}{tonic && suggestions.length > 0 && <span className={styles.tonic}> · {tonicName}</span>}</>}
              </h3>
              {byChord ? (
                chordScaleOptions.length > 0 && scaleChord && (
                  <div className={styles.scaleChips} role="tablist">
                    {chordScaleOptions.map(scale => {
                      const isActive = sameScale(shownScale, scale);
                      return (
                        <button key={scale.name} role="tab" aria-selected={isActive}
                          onClick={() => setChordScalePicks(p => ({ ...p, [chordLabel(scaleChord)]: scale.name }))}
                          className={cx(styles.scaleChip, isActive && styles.scaleChipActive)}>
                          {scaleName(scale.name)}
                        </button>
                      );
                    })}
                  </div>
                )
              ) : suggestions.length > 0 && (
                <div className={styles.scaleChips} role="tablist">
                  {suggestions.map(scale => {
                    const isActive = sameScale(activeScale, scale);
                    return (
                      <button key={`${scale.root}-${scale.name}`} role="tab" aria-selected={isActive}
                        onClick={() => setActiveScale(scale)}
                        className={cx(styles.scaleChip, isActive && styles.scaleChipActive)}>
                        {scale.root !== tonic && `${written(scale.root, noteNamesFor(scale.root, scale.name))} `}{scaleName(scale.name)}
                      </button>
                    );
                  })}
                </div>
              )}
              {(scaleHint || activeDesc || hasTimeline) && (
                <span className={cx(styles.infoWrap, warn && styles.infoWarn)}><ToolInfoButton state={info} /></span>
              )}
              {canSplit && (
                <Segmented className={styles.modeSwitch} ariaLabel={t('scaleModeLabel')} value={scaleMode} onChange={setScaleMode}
                  options={[{ value: 'key', label: t('scaleModeKey') }, { value: 'chord', label: t('scaleModeChord') }]} />
              )}
            </div>

            {shownScale && (
              <div className={styles.scaleNotes} aria-label={t('scaleNotes')}>
                {shownNotes.map((n, i) => (
                  <span key={n} className={cx(styles.scaleNote, i === 0 && styles.scaleNoteRoot)}>{written(n)}</span>
                ))}
              </div>
            )}

            <ToolInfoPanel state={info}>
              {scaleHint && <p className={cx(warn && styles.fitWarn)}>{scaleHint}</p>}
              {activeDesc && shownScale && <p><strong>{scaleName(shownScale.name)}:</strong> {activeDesc}</p>}
              {hasTimeline && <p>{t('followHowTo')}</p>}
            </ToolInfoPanel>
          </section>

          {form && <FormGrid form={form} tonic={tonic} noteNames={keyScale ? noteNamesFor(keyScale.root, keyScale.name) : undefined} player={player} onChordChange={handleChordChange} />}

          <section className={cx(styles.card, styles.fretboardCard)}>
            {!shownScale ? (
              <div className={styles.scalesEmpty}>{t('scalesEmpty')}</div>
            ) : (
              <SmartFretboard rootNote={shownScale.root} scaleKey={shownScale.name} keepRegion={byChord}
                overlapScaleNotes={overlap ? nextScaleNotes : undefined}
                chordNotes={chordNotes} chordRoot={liveRoot ?? undefined}
                nextChordNotes={nextNotes} nextChordRoot={nextChord ? normalizeNote(nextChord.note) : undefined}
                defaultView={form ? 'positions' : 'full'}
                variant="play"
                legend={legend}
                toolbarExtra={hasTimeline && (
                  <button type="button" onClick={() => setFollowChords(f => !f)} aria-pressed={followChords}
                    className={cx(styles.followToggle, followChords && styles.followToggleOn)}>
                    <span className={styles.followSwitch} aria-hidden />
                    {t('followChords')}
                  </button>
                )} />
            )}
          </section>

          {/* With a form or the chord loop, "Per chord" above replaces this list. */}
          {!canSplit && perChord.length > 1 && (
            <details className={cx(styles.card, styles.perChord)}>
              <summary className={styles.perChordSummary}>
                <span>{t('perChordScales')}</span>
                <span className={styles.perChordHint}>{t('perChordHint')}</span>
              </summary>
              <div className={styles.perChordGrid}>
                {perChord.map(item => (
                  <div key={item.label} className={styles.perChordItem}>
                    <h4 className={styles.perChordChord}>{item.label}</h4>
                    {item.scales.length > 0 ? (
                      <div className={styles.perChordScales}>
                        {item.scales.map(scale => {
                          const isActive = sameScale(activeScale, scale);
                          return (
                            <button key={scale.name} onClick={() => setActiveScale(scale)}
                              className={cx(styles.miniChip, isActive && styles.scaleChipActive)}>
                              {scaleName(scale.name)}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <span className={styles.muted}>{t('noScalesFound')}</span>
                    )}
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
