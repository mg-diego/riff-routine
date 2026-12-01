"use client";

import { useState, useMemo, useEffect, useRef } from 'react';
import { CHROMATIC_NOTES, BASIC_SUFFIXES } from '@/lib/constants';
import { useTranslations } from 'next-intl';
import { SmartFretboard } from '@/components/player/SmartFretboard';
import { supabase } from '@/lib/supabase';
import { rememberBackingTrack } from '@/lib/backingTracks';
import { getYoutubeId } from '@/lib/utils';
import { BackingTrack, ChordDefinition } from '@/lib/types';
import {
  analyzeProgression, chordLabel, romanNumeral, scaleNoteNames, scalesForChord, scalesForKey,
  type ScaleSuggestion,
} from '@/lib/improv';
import styles from './ImprovPanel.module.css';
import { cx } from '@/lib/cx';

const TONALITY_TYPES = ['major', 'minor'] as const;
/** Chord roots, sharps and flats (the names the chord database uses), in pitch order. */
const CHORD_ROOTS = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];

interface ImprovPanelProps {
  initialTrack: BackingTrack | null;
  onBack: () => void;
  onSaved: () => void;
}

const sameScale = (a: ScaleSuggestion | null, b: ScaleSuggestion | null) =>
  !!a && !!b && a.root === b.root && a.name === b.name;

export function ImprovPanel({ initialTrack, onBack, onSaved }: ImprovPanelProps) {
  const t = useTranslations('ImprovPanel');
  const mc = useTranslations('MusicConstants');

  const [activeTrackId, setActiveTrackId] = useState<string | null>(initialTrack?.id || null);
  const [ytLink, setYtLink] = useState(initialTrack?.youtube_url || '');
  const [trackTitle, setTrackTitle] = useState(initialTrack?.title || '');
  const [tonalityRoot, setTonalityRoot] = useState(initialTrack?.tonality_note || '');
  const [tonalityType, setTonalityType] = useState(initialTrack?.tonality_type || '');
  const [chords, setChords] = useState<ChordDefinition[]>(initialTrack?.chords || []);
  const [bpm, setBpm] = useState<number | ''>(initialTrack?.bpm || '');

  const [activeScale, setActiveScale] = useState<ScaleSuggestion | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSystemTrack = initialTrack ? initialTrack.user_id === null : false;
  const canEdit = !isSystemTrack;

  useEffect(() => () => { if (savedTimer.current) clearTimeout(savedTimer.current); }, []);

  // The basic chord types, plus any other a saved track already uses (e.g. a 9 from a link).
  const suffixOptions = useMemo(() => {
    const extra = chords.map(c => c.type).filter(s => s && !BASIC_SUFFIXES.includes(s));
    return [...BASIC_SUFFIXES, ...new Set(extra)];
  }, [chords]);

  const ytVideoId = useMemo(() => getYoutubeId(ytLink), [ytLink]);
  // The YouTube player (~1 MB of scripts) loads on the first click; until then, its thumbnail.
  const [videoStarted, setVideoStarted] = useState(false);
  useEffect(() => { setVideoStarted(false); }, [ytVideoId]);
  const scaleName = (name: string) => (mc.has(`scales.${name}.name`) ? mc(`scales.${name}.name`) : name);
  const keyName = (root: string, type: string) => `${root} ${type ? t(`tonalityTypes.${type}`).toLowerCase() : ''}`.trim();

  // ── Suggestions: from the chords when there are any, otherwise from the key ──
  const analysis = useMemo(() => analyzeProgression(chords, tonalityRoot || null), [chords, tonalityRoot]);

  const suggestions: ScaleSuggestion[] = useMemo(() => {
    if (analysis) return analysis.scales;
    if (tonalityRoot && tonalityType) return scalesForKey(tonalityRoot, tonalityType);
    return [];
  }, [analysis, tonalityRoot, tonalityType]);

  const tonic = analysis?.tonic || tonalityRoot;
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

  const perChord = useMemo(() => {
    const seen = new Set<string>();
    return chords
      .filter(c => c.note && c.type)
      .filter(c => { const k = chordLabel(c); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(c => ({ label: chordLabel(c), scales: scalesForChord(c) }));
  }, [chords]);

  const fitMessage = (() => {
    if (!analysis) return hasKey ? t('fitKey', { key: keyName(tonalityRoot, tonalityType) }) : null;
    if (analysis.keyMismatch) return t('keyMismatch', { key: keyName(tonalityRoot, tonalityType), tonic: analysis.tonic });
    if (analysis.fit === 'blues') return t('fitBlues', { tonic: analysis.tonic });
    if (analysis.fit === 'approx') return t('fitApprox', { tonic: analysis.tonic });
    return t('fitExact', { tonic: analysis.tonic });
  })();

  // ── Editing ──
  const handleAddChord = () => setChords([...chords, { note: '', type: 'major' }]);
  const handleUpdateChord = (idx: number, field: 'note' | 'type', value: string) =>
    setChords(chords.map((c, i) => (i === idx ? { ...c, [field]: value } : c)));
  const handleRemoveChord = (idx: number) => setChords(chords.filter((_, i) => i !== idx));

  const handleSave = async () => {
    if (!ytVideoId) return;
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const payload = {
        user_id: user.id,
        title: trackTitle.trim() || t('defaultTrackTitle'),
        youtube_url: ytLink,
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

  const isSavedTrack = !!activeTrackId && activeTrackId !== 'new';
  const activeNotes = activeScale ? scaleNoteNames(activeScale.root, activeScale.name) : [];
  const activeDesc = activeScale && mc.has(`scales.${activeScale.name}.desc`) ? mc(`scales.${activeScale.name}.desc`) : null;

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
            <button onClick={handleSave} disabled={isSaving || !ytVideoId} className={styles.saveButton}
              title={!ytVideoId ? t('saveNeedsVideo') : undefined}>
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
                {videoStarted ? (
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
                    autoFocus={!tonalityRoot && chords.length === 0}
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
                    placeholder="—"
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
                  {CHROMATIC_NOTES.map(note => <option key={note} value={note}>{note}</option>)}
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

            {chords.length > 0 ? (
              <div className={styles.chordList}>
                {chords.map((chord, idx) => {
                  const numeral = chord.note && tonic ? romanNumeral(chord, tonic) : '';
                  return canEdit ? (
                    <div key={idx} className={styles.chordPill}>
                      <div className={styles.chordSelects}>
                        <select value={chord.note} onChange={e => handleUpdateChord(idx, 'note', e.target.value)}
                          className={styles.chordSelect} aria-label={t('noteLabel')}>
                          <option value="" disabled>{t('noteLabel')}</option>
                          {CHORD_ROOTS.map(note => <option key={note} value={note}>{note}</option>)}
                        </select>
                        <select value={chord.type} onChange={e => handleUpdateChord(idx, 'type', e.target.value)}
                          className={styles.chordSelect} aria-label={t('typeLabel')}>
                          {suffixOptions.map(s => <option key={s} value={s}>{s === 'major' ? t('majorSuffix') : s}</option>)}
                        </select>
                        <button onClick={() => handleRemoveChord(idx)} className={styles.chordRemove} aria-label={t('removeChord')}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                        </button>
                      </div>
                      <span className={styles.numeral}>{numeral || '·'}</span>
                    </div>
                  ) : (
                    <div key={idx} className={styles.chordPill}>
                      <span className={styles.chordName}>{chordLabel(chord)}</span>
                      <span className={styles.numeral}>{numeral || '·'}</span>
                    </div>
                  );
                })}
                {canEdit && (
                  <button onClick={handleAddChord} className={styles.addChord} aria-label={t('addChord')}>+</button>
                )}
              </div>
            ) : canEdit ? (
              <button onClick={handleAddChord} className={styles.addChordEmpty}>
                + {t('addChord')}
                <span>{t('emptyChordsMessage')}</span>
              </button>
            ) : (
              <p className={styles.muted}>{t('noChords')}</p>
            )}
          </section>
        </aside>

        {/* ── Main: scales + fretboard ── */}
        <div className={styles.main}>
          <section className={styles.card}>
            <div className={styles.scalesHeader}>
              <h3 className={styles.sectionTitle}>
                {t('scalesTitle')}{tonic && suggestions.length > 0 && <span className={styles.tonic}> · {tonic}</span>}
              </h3>
              {fitMessage && (
                <p className={cx(styles.fitMessage, (analysis?.keyMismatch || analysis?.fit === 'approx') && styles.fitWarn)}>
                  {fitMessage}
                </p>
              )}
            </div>

            {suggestions.length > 0 ? (
              <div className={styles.scaleChips} role="tablist">
                {suggestions.map(scale => {
                  const isActive = sameScale(activeScale, scale);
                  return (
                    <button key={`${scale.root}-${scale.name}`} role="tab" aria-selected={isActive}
                      onClick={() => setActiveScale(scale)}
                      className={cx(styles.scaleChip, isActive && styles.scaleChipActive)}>
                      {scale.root !== tonic && `${scale.root} `}{scaleName(scale.name)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className={styles.scalesEmpty}>{t('scalesEmpty')}</div>
            )}
          </section>

          {activeScale && (
            <section className={cx(styles.card, styles.fretboardCard)}>
              <div className={styles.fretboardHeader}>
                <h3 className={styles.fretboardTitle}>{activeScale.root} {scaleName(activeScale.name)}</h3>
                <div className={styles.scaleNotes} aria-label={t('scaleNotes')}>
                  {activeNotes.map((n, i) => (
                    <span key={n} className={cx(styles.scaleNote, i === 0 && styles.scaleNoteRoot)}>{n}</span>
                  ))}
                </div>
              </div>
              {activeDesc && <p className={styles.scaleDesc}>{activeDesc}</p>}
              <SmartFretboard rootNote={activeScale.root} scaleKey={activeScale.name} />
            </section>
          )}

          {perChord.length > 1 && (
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
