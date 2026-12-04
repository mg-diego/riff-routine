"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { model } from '@coderline/alphatab';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import styles from './SidebarControls.module.css';
import { cx } from '@/lib/cx';
import { setScoreSheet, useScoreSheet } from '@/lib/scoreSheet';
import { GUITAR_TONES, setGuitarTone, useGuitarTone, type GuitarTone } from '@/lib/guitarTone';
import { getScoreFretboardPrefs, toggleScoreFretboard, useScoreFretboardPrefs } from '@/lib/scoreFretboard';
import { getTakeState, requestTakeSetup, setTakeState, useTakeState } from '@/lib/takeMode';
import { pickTrack } from '@/lib/scoreRhythm';

/** Evaluate was used once in this browser: its explanation is no longer shown. */
const TAKE_USED_KEY = 'riff-routine:take-used';
/** The "want to know how it's going?" nudge was shown (once ever). */
const TAKE_NUDGED_KEY = 'riff-routine:take-nudged';
/** Plain playbacks (input on, never evaluated) before the nudge. */
const NUDGE_AFTER_PLAYS = 3;
const readFlag = (key: string) => {
  try { return window.localStorage.getItem(key) === '1'; } catch { return true; }
};
const writeFlag = (key: string) => {
  try { window.localStorage.setItem(key, '1'); } catch { /* storage blocked */ }
};

/** Mutes or unmutes a track in playback and in the score model (which the track list reads). */
function setTrackMute(api: NonNullable<AlphaTabApiRef['current']>, track: model.Track, mute: boolean) {
  track.playbackInfo.isMute = mute;
  api.changeTrackMute([track], mute);
}

const TONE_LABELS = {
  score: 'labels.toneScore',
  clean: 'labels.toneClean',
  crunch: 'labels.toneCrunch',
  distortion: 'labels.toneDistortion',
  acoustic: 'labels.toneAcoustic',
} as const satisfies Record<GuitarTone, string>;

interface SidebarControlsProps {
  apiRef: AlphaTabApiRef;
  isLoaded: boolean;
  isPlaying: boolean;
  // setIsPlaying eliminado: la única fuente de verdad es playerStateChanged en useAlphaTab.
  // Llamarlo manualmente desincronizaba el estado React con el estado interno de AlphaTab.
  tracks: model.Track[];
  setTracks: React.Dispatch<React.SetStateAction<model.Track[]>>;
  /** The exercise's tempo, set in the header (shared with its metronome): the score plays at it. */
  tempoBpm?: number | null;
  /** Tempo written in the score. */
  originalBpm?: number | null;
  forceDisabled: boolean;
  /** Not shown at all (free practice before a file is open); stays mounted to keep its settings. */
  hidden?: boolean;
  /** Start with the track click and the count-in on (the guided first session: nobody misses the start). */
  clickOnByDefault?: boolean;
}

interface ShortcutToast {
  id: number;
  icon: string;
  label: string;
}

/**
 * Gain of alphaTab's click (track click and count-in). Its soundfont tick at volume 1 is much
 * quieter than the header metronome (an oscillator peaking near full scale); alphaTab applies
 * this as a plain linear gain on the metronome channel, so above 1 just makes it louder.
 */
const TRACK_CLICK_VOLUME = 3;
const ZOOMS = [0.5, 0.6, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
const ZOOM_STORAGE_KEY = 'rr.tabZoom';

function readStoredZoom(): number {
  try {
    const v = parseFloat(localStorage.getItem(ZOOM_STORAGE_KEY) ?? '');
    return ZOOMS.includes(v) ? v : 1;
  } catch { return 1; }
}

export function SidebarControls({
  apiRef,
  isLoaded,
  isPlaying,
  tracks,
  setTracks,
  tempoBpm,
  originalBpm,
  forceDisabled,
  hidden = false,
  clickOnByDefault = false
}: SidebarControlsProps) {
  const t = useTranslations('SidebarControls');

  // The tempo the score plays at: the exercise's, else the score's own.
  const tempo = tempoBpm && tempoBpm > 0 ? tempoBpm : originalBpm ?? null;
  const [isMetronomeOn, setIsMetronomeOn] = useState(clickOnByDefault);
  const [isCountIn, setIsCountIn] = useState(clickOnByDefault);
  const [isLooping, setIsLooping] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [hasSelection, setHasSelection] = useState(false);
  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const sheet = useScoreSheet();
  const tone = useGuitarTone();
  const { open: isFretboardOpen } = useScoreFretboardPrefs();
  const [toast, setToast] = useState<ShortcutToast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastId = useRef(0);

  const showToast = useCallback((icon: string, label: string, ms = 1400) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastId.current += 1;
    setToast({ id: toastId.current, icon, label });
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  // Toggles closer together than this are dropped: alphaTab's audio output needs a moment to
  // attach after play, and a burst of toggles is never intended (double click, bouncing key).
  const lastToggleRef = useRef(0);
  const handlePlayPause = useCallback(() => {
    if (!apiRef.current) return;
    const now = performance.now();
    if (now - lastToggleRef.current < 200) return;
    lastToggleRef.current = now;
    apiRef.current.playPause();
  }, [apiRef]);

  const handleStop = useCallback(() => {
    if (!apiRef.current) return;
    apiRef.current.stop();
    // NO llamar setIsPlaying aquí — playerStateChanged actualizará el estado automáticamente
  }, [apiRef]);

  const handleMetronome = useCallback(() => {
    if (!apiRef.current) return;
    setIsMetronomeOn(prev => {
      const next = !prev;
      if (apiRef.current) apiRef.current.metronomeVolume = next ? TRACK_CLICK_VOLUME : 0;
      return next;
    });
  }, [apiRef]);

  // The toggles start on; alphaTab starts with both volumes at 0, so they're set once the score is loaded.
  const clickDefaultAppliedRef = useRef(false);
  useEffect(() => {
    if (!clickOnByDefault || !isLoaded || clickDefaultAppliedRef.current || !apiRef.current) return;
    clickDefaultAppliedRef.current = true;
    apiRef.current.metronomeVolume = TRACK_CLICK_VOLUME;
    apiRef.current.countInVolume = TRACK_CLICK_VOLUME;
  }, [clickOnByDefault, isLoaded, apiRef]);

  // Takes (lib/takeMode): Record plays with count-in and click and, when the input hears the speakers (a
  // microphone), the evaluated part muted; when playback pauses or stops, everything goes back as it was.
  const takeState = useTakeState();
  // Discovery (docs/primera-experiencia.md): one nudge after a few plain playbacks with the input on, unless
  // Evaluate was already used (what it does is in its tooltip and the first session).
  const [takeUsed, setTakeUsed] = useState(() => readFlag(TAKE_USED_KEY));
  const [nudging, setNudging] = useState(false);
  const plainPlaysRef = useRef(0);
  const takeRestoreRef = useRef<{ click: boolean; countIn: boolean; muted: model.Track | null; started: boolean } | null>(null);
  const clickOnRef = useRef(isMetronomeOn);
  const countInOnRef = useRef(isCountIn);
  useEffect(() => { clickOnRef.current = isMetronomeOn; countInOnRef.current = isCountIn; });

  /** Mutes the evaluated part for the take (unless it was muted already: then it stays as the player left it). */
  const mutePart = useCallback((restore: { muted: model.Track | null }) => {
    const api = apiRef.current;
    const part = api && pickTrack(api.tracks);
    if (!api || !part || restore.muted || part.playbackInfo.isMute) return;
    setTrackMute(api, part, true);
    restore.muted = part;
    setTracks(prev => [...prev]);
  }, [apiRef, setTracks]);
  /** Undoes mutePart. */
  const unmutePart = useCallback((restore: { muted: model.Track | null }) => {
    const api = apiRef.current;
    const part = restore.muted;
    restore.muted = null;
    if (!api || !part) return;
    setTrackMute(api, part, false);
    setTracks(prev => [...prev]);
  }, [apiRef, setTracks]);

  const endTake = useCallback(() => {
    const restore = takeRestoreRef.current;
    takeRestoreRef.current = null;
    setTakeState({ recording: false });
    const api = apiRef.current;
    if (!restore || !api) return;
    api.metronomeVolume = restore.click ? TRACK_CLICK_VOLUME : 0;
    api.countInVolume = restore.countIn ? TRACK_CLICK_VOLUME : 0;
    setIsMetronomeOn(restore.click);
    setIsCountIn(restore.countIn);
    unmutePart(restore);
  }, [apiRef, unmutePart]);

  const handleTake = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    const take = getTakeState();
    if (take.recording) { api.stop(); return; }
    if (!take.ready) { requestTakeSetup(); return; }
    const restore = { click: clickOnRef.current, countIn: countInOnRef.current, muted: null as model.Track | null, started: false };
    api.metronomeVolume = TRACK_CLICK_VOLUME;
    api.countInVolume = TRACK_CLICK_VOLUME;
    setIsMetronomeOn(true);
    setIsCountIn(true);
    if (take.hearsSpeakers) mutePart(restore);
    takeRestoreRef.current = restore;
    setTakeState({ recording: true });
    if (!readFlag(TAKE_USED_KEY)) writeFlag(TAKE_USED_KEY);
    setTakeUsed(true);
    setNudging(false);
    // From the start (or the selection's): a take is the whole part, with its count-in.
    api.stop();
    window.setTimeout(() => api.play(), 120);
  }, [apiRef, mutePart]);

  // The take ends when its playback pauses or stops (after it started; one that never starts is dropped).
  useEffect(() => {
    const restore = takeRestoreRef.current;
    if (!restore) return;
    if (isPlaying) { restore.started = true; return; }
    if (restore.started) { endTake(); return; }
    const timer = window.setTimeout(() => { if (takeRestoreRef.current && !takeRestoreRef.current.started) endTake(); }, 3000);
    return () => window.clearTimeout(timer);
  }, [isPlaying, takeState.recording, endTake]);
  // A plain playback (input on, not a take) ended: after a few, and only if Evaluate was never used, one nudge.
  const nudgeCtxRef = useRef({ ready: takeState.ready, used: takeUsed, off: !!forceDisabled, showToast, t });
  useEffect(() => { nudgeCtxRef.current = { ready: takeState.ready, used: takeUsed, off: !!forceDisabled, showToast, t }; });
  useEffect(() => {
    const api = apiRef.current;
    if (!isLoaded || !api) return;
    let plain = false;
    const onState = (e: { state: number }) => {
      const c = nudgeCtxRef.current;
      if (e.state === 1) { plain = !takeRestoreRef.current && c.ready; return; } // 1 = PlayerState.Playing
      if (!plain) return;
      plain = false;
      if (c.off || c.used || readFlag(TAKE_NUDGED_KEY)) return;
      plainPlaysRef.current += 1;
      if (plainPlaysRef.current < NUDGE_AFTER_PLAYS) return;
      writeFlag(TAKE_NUDGED_KEY);
      setNudging(true);
      c.showToast('', c.t('take.nudgeToast'), 5000);
    };
    api.playerStateChanged.on(onState);
    return () => { try { api.playerStateChanged.off(onState); } catch { /* api destroyed */ } };
  }, [isLoaded, apiRef]);

  // The input changed mid-take (microphone ⇄ interface): the part follows it, muted or back on.
  useEffect(() => {
    const restore = takeRestoreRef.current;
    if (!restore || !takeState.recording) return;
    if (takeState.hearsSpeakers) mutePart(restore);
    else unmutePart(restore);
  }, [takeState.recording, takeState.hearsSpeakers, mutePart, unmutePart]);
  // Another score or the player closing mid-take.
  useEffect(() => () => { if (takeRestoreRef.current) setTakeState({ recording: false }); }, []);

  const handleLooping = useCallback(() => {
    if (!apiRef.current) return;
    setIsLooping(prev => {
      const next = !prev;
      if (apiRef.current) apiRef.current.isLooping = next;
      return next;
    });
  }, [apiRef]);


  useEffect(() => {
    if (!isLoaded) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          // A held key auto-repeats: one press is one toggle.
          if (e.repeat) break;
          // A focused button (e.g. Play after clicking it) would also fire on keyup: a second toggle.
          if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
          handlePlayPause();
          showToast(
            isPlaying ? '⏸' : '▶',
            isPlaying ? t('toasts.pause') : t('toasts.play')
          );
          break;

        case 'Escape':
          e.preventDefault();
          handleStop();
          showToast('⏹', t('toasts.stop'));
          break;

        case 'KeyM':
          e.preventDefault();
          handleMetronome();
          setIsMetronomeOn(prev => {
            showToast('', prev ? t('toasts.trackClickOff') : t('toasts.trackClickOn'));
            return prev;
          });
          break;

        case 'KeyF':
          e.preventDefault();
          toggleScoreFretboard();
          showToast('', getScoreFretboardPrefs().open ? t('toasts.fretboardOn') : t('toasts.fretboardOff'));
          break;

        case 'KeyR':
          if (e.repeat) break;
          e.preventDefault();
          if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
          handleTake();
          break;

        case 'KeyL':
          e.preventDefault();
          handleLooping();
          setIsLooping(prev => {
            showToast('', prev ? t('toasts.loopOff') : t('toasts.loopOn'));
            return prev;
          });
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLoaded, isPlaying, handlePlayPause, handleStop, handleMetronome, handleLooping, handleTake, showToast, t]);

  // Stored zoom is read after mount (localStorage is not available during SSR).
  useEffect(() => { setZoom(readStoredZoom()); }, []);

  // alphaTab keeps its settings across loads, so this only re-renders when the scale actually changes.
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !isLoaded) return;
    if (api.settings.display.scale === zoom) return;
    api.settings.display.scale = zoom;
    try {
      api.updateSettings();
      api.render();
    } catch { /* api destroyed */ }
  }, [zoom, isLoaded, apiRef]);

  const changeZoom = (next: number) => {
    setZoom(next);
    try { localStorage.setItem(ZOOM_STORAGE_KEY, String(next)); } catch { /* storage blocked */ }
  };
  const zoomIdx = ZOOMS.indexOf(zoom);

  useEffect(() => {
    if (forceDisabled) setIsOpen(false);
  }, [forceDisabled]);

  useEffect(() => {
    if (isLoaded) setActiveTrackIndex(0);
  }, [isLoaded]);

  // The score plays at the exercise's tempo, whatever it says itself.
  useEffect(() => {
    if (!apiRef.current || !originalBpm || !tempo || !isLoaded) return;
    apiRef.current.playbackSpeed = tempo / originalBpm;
  }, [tempo, originalBpm, isLoaded, apiRef]);

  useEffect(() => {
    if (!apiRef.current || !isLoaded) return;
    const handleRangeChanged = () => {
      if (apiRef.current) setHasSelection(apiRef.current.playbackRange !== null);
    };
    apiRef.current.playbackRangeChanged.on(handleRangeChanged);
    return () => { apiRef.current?.playbackRangeChanged?.off(handleRangeChanged); };
  }, [apiRef, isLoaded]);

  const clearSelection = () => {
    if (!apiRef.current) return;
    apiRef.current.playbackRange = null;
    if (apiRef.current.clearPlaybackRangeHighlight) apiRef.current.clearPlaybackRangeHighlight();
    setHasSelection(false);
  };

  const handleCountIn = () => {
    if (!apiRef.current) return;
    const next = !isCountIn;
    setIsCountIn(next);
    apiRef.current.countInVolume = next ? TRACK_CLICK_VOLUME : 0;
  };

  const handleTrackView = (track: any, index: number) => {
    setActiveTrackIndex(index);
    apiRef.current?.renderTracks([track]);
  };

  const toggleMute = (track: any) => {
    if (!apiRef.current) return;
    const next = !(track.playbackInfo?.isMute ?? false);
    if (track.playbackInfo) track.playbackInfo.isMute = next;
    apiRef.current.changeTrackMute([track], next);
    setTracks(prev => [...prev]);
  };

  const toggleSolo = (track: any) => {
    if (!apiRef.current) return;
    const next = !(track.playbackInfo?.isSolo ?? false);
    if (track.playbackInfo) track.playbackInfo.isSolo = next;
    apiRef.current.changeTrackSolo([track], next);
    setTracks(prev => [...prev]);
  };

  const changeVolume = (track: any, volume: string) => {
    apiRef.current?.changeTrackVolume([track], parseFloat(volume));
  };

  const actuallyOpen = isOpen && !forceDisabled;

  if (hidden) return null;

  return (
    <>

      {toast && (
        <div key={toast.id} className={styles['sb-toast']}>
          <span className={styles['sb-toast-icon']}>{toast.icon}</span>
          {toast.label}
        </div>
      )}

      <aside className={`${styles['sidebar-root']} ${actuallyOpen ? styles.open : styles.closed}`}>
        {!forceDisabled && (
          <button
            className={cx(styles['sidebar-toggle'], styles.button)}
            onClick={() => setIsOpen(o => !o)}
            style={{ right: actuallyOpen ? '0.85rem' : '11px' }}
          >
            {actuallyOpen ? '›' : '‹'}
          </button>
        )}

        <div className={styles['sidebar-icons']}>
          <div className={`${styles['sidebar-icon-dot']} ${isLoaded ? styles.active : ''}`} />
          <div className={`${styles['sidebar-icon-dot']} ${isPlaying ? styles.active : ''}`} />
          <div className={`${styles['sidebar-icon-dot']} ${tracks.length > 0 ? styles.active : ''}`} />
        </div>

        <div className={styles['sidebar-content']}>
          <div className={styles.panel}>
            <p className={cx(styles['sb-section-label'], styles.panelText)}>{t('sections.panel')}</p>
            <h2 className={styles.controlsHeading}>{t('sections.controls')}</h2>
          </div>

          <div>
            <p className={styles['sb-section-label']}>{t('sections.playback')}</p>
            <div className={styles['sb-transport']}>
              <button className={styles['sb-play']} onClick={handlePlayPause} disabled={!isLoaded} title={t('labels.playShortcut')}>
                {isPlaying ? `⏸ ${t('labels.pause')}` : `▶ ${t('labels.play')}`}
              </button>
              {!forceDisabled && (
                <button className={cx(styles['sb-take'], takeState.recording && styles['sb-take-on'], nudging && !takeState.recording && styles['sb-take-nudge'])}
                  onClick={handleTake} disabled={!isLoaded || (!takeState.ready && !takeState.recording)}
                  aria-pressed={takeState.recording} title={takeState.ready ? t('take.hint') : t('take.hintSetup')}>
                  <span className={styles['sb-take-dot']} aria-hidden="true" />
                  {takeState.recording ? t('take.stop') : t('take.record')}
                </button>
              )}
            </div>
            {!forceDisabled && !takeState.recording && (
              !takeState.ready ? (
                <p className={styles['sb-take-hint']}>
                  {t('take.needsInput')}{' '}
                  <button type="button" className={styles['sb-take-link']} onClick={requestTakeSetup}>{t('take.connect')}</button>
                </p>
              ) : nudging ? (
                <p className={cx(styles['sb-take-hint'], styles['sb-take-hint-strong'])}>{t('take.nudge')}</p>
              ) : null
            )}
          </div>

          <div className={styles.toolsStack}>
            <p className={styles['sb-section-label']}>{t('sections.tools')}</p>
            <button className={`${styles['sb-toggle-btn']} ${styles.loop} ${isLooping ? styles.on : ''}`} onClick={handleLooping} disabled={!isLoaded}>
              <span className={styles['sb-dot']} aria-hidden="true" /> {t('labels.loop')} <span className={styles['sb-kbd']}>L</span>
            </button>
            <button className={`${styles['sb-toggle-btn']} ${styles.sel} ${hasSelection ? styles.on : ''}`} onClick={clearSelection} disabled={!isLoaded || !hasSelection}>
              <span className={styles['sb-dot']} aria-hidden="true" /> {hasSelection ? t('labels.clearSelection') : t('labels.dragToSelect')}
            </button>
            <button className={`${styles['sb-toggle-btn']} ${isMetronomeOn ? styles.on : ''}`} onClick={handleMetronome} disabled={!isLoaded} title={t('labels.trackClickHint')}>
              <span className={styles['sb-dot']} aria-hidden="true" /> {t('labels.trackClick')} <span className={styles['sb-kbd']}>M</span>
            </button>
            <button className={`${styles['sb-toggle-btn']} ${isCountIn ? styles.on : ''}`} onClick={handleCountIn} disabled={!isLoaded}>
              <span className={styles['sb-dot']} aria-hidden="true" /> {t('labels.countIn')}
            </button>
            <button className={`${styles['sb-toggle-btn']} ${isFretboardOpen ? styles.on : ''}`} onClick={toggleScoreFretboard} disabled={!isLoaded} aria-pressed={isFretboardOpen} title={t('labels.fretboardHint')}>
              <span className={styles['sb-dot']} aria-hidden="true" /> {t('labels.fretboard')} <span className={styles['sb-kbd']}>F</span>
            </button>
          </div>

          {tracks.length > 0 && (
            <>
              <hr className={styles['sb-divider']} />
              <div>
                <p className={styles['sb-section-label']}>{t('sections.tracks', { count: tracks.length })}</p>
                <div className={styles.toolsStack}>
                  {tracks.map((track, index) => (
                    <div key={index} className={`${styles['sb-track']} ${activeTrackIndex === index ? styles.active : ''}`}>
                      <div className={styles['sb-track-header']}>
                        <span className={styles['sb-track-name']}>{track.name?.trim() || t('labels.trackFallback', { n: index + 1 })}</span>
                        <button className={styles['sb-track-eye']} onClick={() => handleTrackView(track, index)}>
                          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                        </button>
                      </div>
                      <div className={styles['sb-track-vol']}>
                        <span className={styles['sb-vol-label']}>{t('labels.vol')}</span>
                        <input type="range" className={styles['sb-vol-slider']} min="0" max="2" step="0.1" defaultValue="1" onChange={(e) => changeVolume(track, e.target.value)} />
                        <div className={styles['sb-track-actions']}>
                          <button className={`${styles['sb-mute']} ${track.playbackInfo?.isMute ? styles.on : ''}`} onClick={() => toggleMute(track)}>{t('labels.mute')}</button>
                          <button className={`${styles['sb-solo']} ${track.playbackInfo?.isSolo ? styles.on : ''}`} onClick={() => toggleSolo(track)}>{t('labels.solo')}</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <hr className={styles['sb-divider']} />

          <div>
            <p className={styles['sb-section-label']} id="sb-tone-label">{t('sections.tone')}</p>
            <div className={cx(styles.sheetSwitch, styles.toneSwitch)} role="group" aria-labelledby="sb-tone-label" title={t('labels.toneHint')}>
              {GUITAR_TONES.map(option => (
                <button
                  key={option}
                  type="button"
                  className={cx(styles.sheetOption, option === 'score' && styles.toneOptionWide, tone === option && styles.sheetOptionOn)}
                  aria-pressed={tone === option}
                  onClick={() => setGuitarTone(option)}
                >
                  {t(TONE_LABELS[option])}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.settingsStack}>
            <div className={styles.inlineSetting}>
              <p className={styles['sb-section-label']}>{t('sections.zoom')}</p>
              <div className={styles.zoomRow}>
                <button
                  className={styles.zoomBtn}
                  onClick={() => changeZoom(ZOOMS[zoomIdx - 1])}
                  disabled={!isLoaded || zoomIdx <= 0}
                  aria-label={t('labels.zoomOut')}
                  title={t('labels.zoomOut')}
                >−</button>
                <button
                  className={styles.zoomValue}
                  onClick={() => changeZoom(1)}
                  disabled={!isLoaded || zoom === 1}
                  title={t('labels.zoomReset')}
                >{Math.round(zoom * 100)}%</button>
                <button
                  className={styles.zoomBtn}
                  onClick={() => changeZoom(ZOOMS[zoomIdx + 1])}
                  disabled={!isLoaded || zoomIdx >= ZOOMS.length - 1}
                  aria-label={t('labels.zoomIn')}
                  title={t('labels.zoomIn')}
                >+</button>
              </div>
            </div>

            <div className={styles.inlineSetting}>
              <p className={styles['sb-section-label']} id="sb-sheet-label">{t('sections.sheet')}</p>
              <div className={styles.sheetSwitch} role="group" aria-labelledby="sb-sheet-label">
                {(['dark', 'light'] as const).map(option => (
                  <button
                    key={option}
                    type="button"
                    className={cx(styles.sheetOption, sheet === option && styles.sheetOptionOn)}
                    aria-pressed={sheet === option}
                    onClick={() => setScoreSheet(option)}
                  >
                    <span className={cx(styles.sheetSwatch, option === 'light' && styles.sheetSwatchLight)} aria-hidden="true" />
                    {t(option === 'dark' ? 'labels.sheetDark' : 'labels.sheetLight')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}