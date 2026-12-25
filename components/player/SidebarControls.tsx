"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { model } from '@coderline/alphatab';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import styles from './SidebarControls.module.css';
import { cx } from '@/lib/cx';
import { isShortScore } from '@/lib/scoreLoop';
import { HelpLink } from '@/components/ui/HelpLink';
import { setScoreSheet, useScoreSheet } from '@/lib/scoreSheet';
import { GUITAR_TONES, setGuitarTone, useGuitarTone, type GuitarTone } from '@/lib/guitarTone';
import { getScoreFretboardPrefs, toggleScoreFretboard, useScoreFretboardPrefs } from '@/lib/scoreFretboard';
import { getTakeState, requestTakeSetup, setTakeState, useTakeState } from '@/lib/takeMode';
import type { RoomGuide } from '@/lib/firstSession';
import { pickTrack } from '@/lib/scoreRhythm';
import type { ClickPlayer } from './PlayerHeader';
import type { AudioTransport } from '@/hooks/useSongSync';
import { scheduleClick } from '@/hooks/useMetronome';
import { getScoreTrack, setScoreTrack } from '@/lib/scoreTrack';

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

type Instrument = 'acousticGuitar' | 'cleanGuitar' | 'drivenGuitar' | 'bass' | 'drums' | 'keys' | 'organ'
  | 'strings' | 'voice' | 'brass' | 'winds' | 'synth' | 'other';

/** The instrument a track plays, from its General MIDI program (for tracks the file leaves unnamed). */
function trackInstrument(track: model.Track): Instrument {
  const info = track.playbackInfo;
  if (track.staves[0]?.isPercussion || info.primaryChannel === 9) return 'drums';
  const p = info.program;
  if (p <= 15) return 'keys';
  if (p <= 23) return 'organ';
  if (p <= 25) return 'acousticGuitar';
  if (p <= 28) return 'cleanGuitar';
  if (p <= 31) return 'drivenGuitar';
  if (p <= 39) return 'bass';
  if (p >= 52 && p <= 54) return 'voice';
  if (p <= 55) return 'strings';
  if (p <= 63) return 'brass';
  if (p <= 79) return 'winds';
  if (p <= 103) return 'synth';
  return 'other';
}

/**
 * The switch's audio option, named after its source: "YouTube" (a plain play mark, monochrome:
 * not YouTube's own logo), "MP3" (a note), or just "Audio" while the song has none.
 */
function SourceLabel({ kind, label }: { kind: 'file' | 'youtube' | null; label: string }) {
  if (kind === 'youtube') return (<>
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="4" stroke="currentColor" strokeWidth="2" />
      <path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" />
    </svg>
    YouTube
  </>);
  if (kind === 'file') return (<>
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" />
    </svg>
    MP3
  </>);
  return <>{label}</>;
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
  /** The guided first session leads: only Play (and Evaluate when it listens) shows. */
  guide?: RoomGuide | null;
  /** Start with the track click and the count-in on (the guided first session: nobody misses the start). */
  clickOnByDefault?: boolean;
  /** Short scores start with the loop on (lib/scoreLoop): a routine's minutes, playing along in the first session. */
  autoLoop?: boolean;
  /**
   * The song's recording (SongAudio), where the song can have one: Playback then switches between the
   * tab's synth and the recording, and shows the controls of the one chosen.
   */
  audioSection?: React.ReactNode;
  /** What Play plays (with audioSection): the tab's synth or the song's recording. */
  soundSource?: SoundSource;
  onSoundSource?: (source: SoundSource) => void;
  /** Where the song's audio comes from: the switch's second option is named after it (null = none yet). */
  audioKind?: 'file' | 'youtube' | null;
  /** While the song's recording is loaded, Play / Stop / Loop (and their keys) act on it, not on the synth. */
  transport?: AudioTransport | null;
  /** Gets this Play (the same as the button and Space), for a play started elsewhere (the video's own button). */
  playRef?: React.RefObject<(() => void) | null>;
  /** What the shown track is remembered under (the exercise, or the open file): null = not remembered. */
  scoreId?: string | null;
  /** "Click only": the metronome (it lives in the header), and whether it is playing. */
  clickRef: React.RefObject<ClickPlayer | null>;
  isClickPlaying: boolean;
  /** Unfolds the sidebar, for a panel of it opened from elsewhere. */
  revealRef?: React.RefObject<(() => void) | null>;
  /** The places PlayerHeader draws in (see SidebarSlots). */
  onClickSettingsSlot: (el: HTMLElement | null) => void;
  onClickOnlySlot: (el: HTMLElement | null) => void;
  onInputSlot: (el: HTMLElement | null) => void;
}

/** What Play plays: the tab's synth, the song's recording, or the metronome on its own. */
export type SoundSource = 'tab' | 'recording' | 'click';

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

/**
 * The count-in bar before the recording: the time signature of the bar the tab's cursor is on (the
 * recording starts there), one click per beat of its denominator at the header's tempo.
 */
function countInBar(api: AlphaTabApiRef['current'], tempo: number | null) {
  const bars = api?.score?.masterBars ?? [];
  const tick = api?.tickPosition ?? 0;
  const bar = bars.find(b => tick >= b.start && tick < b.start + b.calculateDuration()) ?? bars[0];
  const beats = bar?.timeSignatureNumerator || 4;
  const denominator = bar?.timeSignatureDenominator || 4;
  const bpm = tempo && tempo > 0 ? tempo : 120;
  return { beats, interval: (60 / bpm) * (4 / denominator) };
}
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
  guide = null,
  clickOnByDefault = false,
  autoLoop = false,
  audioSection,
  soundSource = 'tab',
  onSoundSource,
  audioKind = null,
  transport = null,
  playRef,
  scoreId = null,
  clickRef,
  isClickPlaying,
  revealRef,
  onClickSettingsSlot,
  onClickOnlySlot,
  onInputSlot,
}: SidebarControlsProps) {
  const t = useTranslations('SidebarControls');
  const tHelp = useTranslations('Help.links');
  /** The recording is what plays: the synth's own settings (tone, click, mix) are hidden. */
  const recordingMode = !!audioSection && soundSource === 'recording';
  const recordingModeRef = useRef(recordingMode);
  const clickMode = soundSource === 'click';
  const clickModeRef = useRef(clickMode);
  useEffect(() => { recordingModeRef.current = recordingMode; clickModeRef.current = clickMode; }, [recordingMode, clickMode]);

  // The tempo the score plays at: the exercise's, else the score's own.
  const tempo = tempoBpm && tempoBpm > 0 ? tempoBpm : originalBpm ?? null;
  const [isMetronomeOn, setIsMetronomeOn] = useState(clickOnByDefault);
  const [isCountIn, setIsCountIn] = useState(clickOnByDefault);
  const [isLooping, setIsLooping] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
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
  const transportRef = useRef(transport);
  useEffect(() => { transportRef.current = transport; }, [transport]);
  const playingRef = useRef(isPlaying);
  const loopingRef = useRef(isLooping);
  useEffect(() => { playingRef.current = isPlaying; loopingRef.current = isLooping; }, [isPlaying, isLooping]);
  const clickOnRef = useRef(isMetronomeOn);
  const countInOnRef = useRef(isCountIn);
  const tempoRef = useRef(tempo);
  useEffect(() => { clickOnRef.current = isMetronomeOn; countInOnRef.current = isCountIn; tempoRef.current = tempo; });

  // The recording's count-in (alphaTab's only plays before its own synth): a bar of clicks, then Play.
  // Play/Pause or Stop during it cancels it.
  const [countingIn, setCountingIn] = useState(false);
  const countInCtxRef = useRef<AudioContext | null>(null);
  const countInRunRef = useRef<{ timer: number; out: GainNode } | null>(null);
  const cancelCountIn = useCallback(() => {
    const run = countInRunRef.current;
    if (!run) return false;
    countInRunRef.current = null;
    window.clearTimeout(run.timer);
    // Clicks already scheduled are silenced along with their output.
    try { run.out.disconnect(); } catch { /* already gone */ }
    setCountingIn(false);
    return true;
  }, []);
  const startCountIn = useCallback((then: () => void) => {
    const ctx = countInCtxRef.current ?? new AudioContext();
    countInCtxRef.current = ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => { /* resumes on the next gesture */ });
    const { beats, interval } = countInBar(apiRef.current, tempoRef.current);
    const out = ctx.createGain();
    out.connect(ctx.destination);
    const start = ctx.currentTime + 0.06;
    for (let i = 0; i < beats; i++) scheduleClick(ctx, out, 'count', start + i * interval);
    const timer = window.setTimeout(() => {
      countInRunRef.current = null;
      setCountingIn(false);
      then();
    }, Math.max(0, (start + beats * interval - ctx.currentTime) * 1000));
    countInRunRef.current = { timer, out };
    setCountingIn(true);
  }, [apiRef]);
  // The player closing: no count-in left running (going back to the tab cancels it in chooseSource).
  useEffect(() => () => {
    cancelCountIn();
    countInCtxRef.current?.close().catch(() => { /* already closed */ });
  }, [cancelCountIn]);

  const handlePlayPause = useCallback(() => {
    const now = performance.now();
    if (now - lastToggleRef.current < 200) return;
    lastToggleRef.current = now;
    if (clickModeRef.current) { clickRef.current?.toggle(countInOnRef.current); return; }
    if (transportRef.current) {
      if (cancelCountIn()) return;
      if (!transportRef.current.playing && countInOnRef.current) {
        startCountIn(() => { const tr = transportRef.current; if (tr && !tr.playing) tr.toggle(); });
        return;
      }
      transportRef.current.toggle();
      return;
    }
    // Recording chosen but not there yet (none added, or still loading): the synth doesn't stand in.
    if (recordingModeRef.current) return;
    const api = apiRef.current;
    if (!api) return;
    // Pausing a loop or a selection goes back to its start (stop returns to the selection's start, or the song's).
    if (playingRef.current && (loopingRef.current || api.playbackRange)) { api.stop(); return; }
    api.playPause();
  }, [apiRef, clickRef, cancelCountIn, startCountIn]);
  useEffect(() => {
    if (!playRef) return;
    playRef.current = handlePlayPause;
    return () => { playRef.current = null; };
  }, [playRef, handlePlayPause]);

  useEffect(() => {
    if (!revealRef) return;
    revealRef.current = () => setIsOpen(true);
    return () => { revealRef.current = null; };
  }, [revealRef]);

  const handleStop = useCallback(() => {
    if (clickModeRef.current) { clickRef.current?.stop(); return; }
    if (transportRef.current) { cancelCountIn(); transportRef.current.stop(); return; }
    if (recordingModeRef.current) return;
    if (!apiRef.current) return;
    apiRef.current.stop();
    // NO llamar setIsPlaying aquí — playerStateChanged actualizará el estado automáticamente
  }, [apiRef, clickRef, cancelCountIn]);

  const handleMetronome = useCallback(() => {
    if (!apiRef.current) return;
    setIsMetronomeOn(prev => {
      const next = !prev;
      if (apiRef.current) apiRef.current.metronomeVolume = next ? TRACK_CLICK_VOLUME : 0;
      return next;
    });
  }, [apiRef]);

  // The same toggle clicks over the song's recording while it drives the transport (hooks/useSongSync.ts).
  useEffect(() => { transport?.setClick(isMetronomeOn); }, [transport, isMetronomeOn]);

  // The toggles start on; alphaTab starts with both volumes at 0, so they're set once the score is loaded.
  const clickDefaultAppliedRef = useRef(false);
  useEffect(() => {
    if (!clickOnByDefault || !isLoaded || clickDefaultAppliedRef.current || !apiRef.current) return;
    clickDefaultAppliedRef.current = true;
    apiRef.current.metronomeVolume = TRACK_CLICK_VOLUME;
    apiRef.current.countInVolume = TRACK_CLICK_VOLUME;
  }, [clickOnByDefault, isLoaded, apiRef]);

  // Decided once per score: what the player then does with the loop stays until the next one loads.
  const autoLoopedRef = useRef<model.Score | null>(null);
  useEffect(() => {
    const api = apiRef.current;
    const score = api?.score;
    if (!autoLoop || !isLoaded || !api || !score || autoLoopedRef.current === score) return;
    autoLoopedRef.current = score;
    const loop = isShortScore(score.masterBars.map(b => b.calculateDuration()), score.tempo);
    api.isLooping = loop;
    // Mirrors the instance just changed (an external object), once per score.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLooping(loop);
  }, [autoLoop, isLoaded, tracks, apiRef]);

  // Takes (lib/takeMode): Record plays with count-in and click and, when the input hears the speakers (a
  // microphone), the evaluated part muted; when playback pauses or stops, everything goes back as it was.
  const takeState = useTakeState();
  // Discovery (docs/primera-experiencia.md): one nudge after a few plain playbacks with the input on, unless
  // Evaluate was already used (what it does is in its tooltip and the first session).
  const [takeUsed, setTakeUsed] = useState(() => readFlag(TAKE_USED_KEY));
  const [nudging, setNudging] = useState(false);
  const plainPlaysRef = useRef(0);
  const takeRestoreRef = useRef<{ click: boolean; countIn: boolean; muted: model.Track | null; started: boolean } | null>(null);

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
    // A take is evaluated against the tab's synth: not while the recording is what plays.
    if (!api || recordingModeRef.current) return;
    const take = getTakeState();
    if (take.recording) { api.stop(); return; }
    if (!take.ready) { requestTakeSetup(); return; }
    // From "Click only": what is evaluated is the tab.
    if (clickModeRef.current) { clickRef.current?.stop(); onSoundSource?.('tab'); }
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
  }, [apiRef, clickRef, onSoundSource, mutePart]);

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
    if (transportRef.current) { transportRef.current.toggleLoop(); return; }
    if (recordingModeRef.current || clickModeRef.current) return;
    if (!apiRef.current) return;
    setIsLooping(prev => {
      const next = !prev;
      if (apiRef.current) apiRef.current.isLooping = next;
      return next;
    });
  }, [apiRef]);


  /** Switching stops what was playing: only one of them sounds. */
  const chooseSource = (next: SoundSource) => {
    if (next === soundSource) return;
    cancelCountIn();
    if (soundSource === 'click') clickRef.current?.stop();
    if (next !== 'tab' && isPlaying) { try { apiRef.current?.pause(); } catch { /* not playing */ } }
    onSoundSource?.(next);
  };

  // What Play and Loop show: the recording's state while it drives them.
  // The count-in already counts as playing: Pause is what stops it.
  const playingNow = clickMode ? isClickPlaying : transport ? transport.playing || countingIn : isPlaying;
  const loopingNow = transport ? transport.looping : isLooping;

  // Read from the ref: the C shortcut's listener is not re-bound on every toggle. Returns the new state.
  const handleCountIn = useCallback(() => {
    if (!apiRef.current) return null;
    const next = !countInOnRef.current;
    countInOnRef.current = next;
    setIsCountIn(next);
    apiRef.current.countInVolume = next ? TRACK_CLICK_VOLUME : 0;
    return next;
  }, [apiRef]);

  // Nothing to play here (a tool, a PDF): the keys belong to what is on screen.
  const keysOff = forceDisabled || hidden || (!isLoaded && !clickMode);
  useEffect(() => {
    if (keysOff) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // The guide only leaves the keys of what it shows.
      if (guide && !['Space', 'Escape', ...(guide === 'evaluate' ? ['KeyR'] : [])].includes(e.code)) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          // A held key auto-repeats: one press is one toggle.
          if (e.repeat) break;
          // A focused button (e.g. Play after clicking it) would also fire on keyup: a second toggle.
          if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
          if (recordingModeRef.current && !transportRef.current) break;
          handlePlayPause();
          showToast(
            playingNow ? '⏸' : '▶',
            playingNow ? t('toasts.pause') : t('toasts.play')
          );
          break;

        case 'Escape':
          e.preventDefault();
          handleStop();
          showToast('⏹', t('toasts.stop'));
          break;

        case 'KeyM':
          e.preventDefault();
          if (clickModeRef.current) break;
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

        // C for count-in (the tempo goal bar marks runs with V / X).
        case 'KeyC': {
          if (e.repeat) break;
          e.preventDefault();
          const next = handleCountIn();
          if (next !== null) showToast('', next ? t('toasts.countInOn') : t('toasts.countInOff'));
          break;
        }

        case 'KeyR':
          if (e.repeat) break;
          e.preventDefault();
          if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
          handleTake();
          break;

        case 'KeyL':
          e.preventDefault();
          if (clickModeRef.current || (recordingModeRef.current && !transportRef.current)) break;
          if (transportRef.current) {
            showToast('', transportRef.current.looping ? t('toasts.loopOff') : t('toasts.loopOn'));
            handleLooping();
            break;
          }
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
  }, [keysOff, playingNow, handlePlayPause, handleStop, handleMetronome, handleLooping, handleTake, handleCountIn, showToast, t, guide]);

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

  // Each score opens on the track last chosen for it (else the first). Once per score: `tracks` also
  // changes on a mute or solo, and that must not move the view.
  const restoredScoreRef = useRef<unknown>(null);
  useEffect(() => {
    const api = apiRef.current;
    const score = api?.score;
    if (!isLoaded || !api || !score || restoredScoreRef.current === score) return;
    restoredScoreRef.current = score;
    const saved = getScoreTrack(scoreId, score.tracks);
    setActiveTrackIndex(saved ?? 0);
    if (saved) api.renderTracks([score.tracks[saved]]);
  }, [isLoaded, tracks, scoreId, apiRef]);

  // The score plays at the exercise's tempo, whatever it says itself.
  useEffect(() => {
    if (!apiRef.current || !originalBpm || !tempo || !isLoaded) return;
    apiRef.current.playbackSpeed = tempo / originalBpm;
  }, [tempo, originalBpm, isLoaded, apiRef]);

  const handleTrackView = (track: any, index: number) => {
    setActiveTrackIndex(index);
    apiRef.current?.renderTracks([track]);
    setScoreTrack(scoreId, index, track.name ?? '');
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

  // Each track by its name in the file; unnamed, by its instrument ("Clean guitar 2" if two share it).
  const trackLabels = tracks.map(track => track.name?.trim() || track.shortName?.trim() || t(`instruments.${trackInstrument(track)}`));
  const trackNames = trackLabels.map((label, i) => {
    const same = trackLabels.filter(l => l === label).length;
    return same > 1 ? `${label} ${trackLabels.slice(0, i + 1).filter(l => l === label).length}` : label;
  });

  // Stays mounted without a score too: a routine that comes back to one keeps its settings.
  if (hidden || forceDisabled) return null;

  const canEvaluate = !recordingMode && guide !== 'along' && (takeState.ready || takeState.recording);
  const sources: SoundSource[] = ['tab', ...(audioSection ? ['recording' as const] : []), 'click'];

  return (
    <>

      {toast && (
        <div key={toast.id} className={styles['sb-toast']}>
          <span className={styles['sb-toast-icon']}>{toast.icon}</span>
          {toast.label}
        </div>
      )}

      <aside className={`${styles['sidebar-root']} ${isOpen ? styles.open : styles.closed}`} aria-label={t('sections.controls')}>
        {!guide && (
          <button
            type="button"
            aria-label={t(isOpen ? 'labels.fold' : 'labels.unfold')}
            title={t(isOpen ? 'labels.fold' : 'labels.unfold')}
            className={cx(styles['sidebar-toggle'], styles.button)}
            onClick={() => setIsOpen(o => !o)}
            style={{ right: isOpen ? '0.85rem' : '11px' }}
          >
            {isOpen ? '›' : '‹'}
          </button>
        )}

        <div className={styles['sidebar-content']}>
          <div>
            {/* The sidebar's only title: its first section, level with the collapse toggle. */}
            <div className={styles.panel}>
              <p className={styles['sb-section-label']}>{t('sections.playback')}</p>
            </div>
            {/* The screen's one Play, also with Space: what it plays is chosen below. */}
            <button type="button" className={styles['sb-play']} onClick={handlePlayPause} disabled={!clickMode && (!isLoaded || (recordingMode && !transport))} title={t('labels.playShortcut')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                {playingNow ? <><rect x="5" y="4" width="5" height="16" rx="1" /><rect x="14" y="4" width="5" height="16" rx="1" /></> : <path d="M6 4.2v15.6L20 12z" />}
              </svg>
              <span className={styles['sb-play-text']}>{playingNow ? t('labels.pause') : t('labels.play')}</span>
              <kbd className={styles['sb-play-kbd']}>{t('labels.spaceKey')}</kbd>
            </button>

            {/* Everything about the click, next to Play. With the recording: the tab's beats over it, and a bar of our own before it. */}
            {!guide && (
              <div className={styles.clickRow}>
                <button type="button" className={cx(styles['sb-toggle-btn'], (isMetronomeOn || clickMode) && styles.on)} onClick={handleMetronome}
                  disabled={!isLoaded || clickMode} aria-pressed={isMetronomeOn || clickMode} title={t('labels.trackClickHint')}>
                  <span className={styles['sb-dot']} aria-hidden="true" /> {t('labels.trackClick')}
                </button>
                <button type="button" className={cx(styles['sb-toggle-btn'], styles.countInBtn, isCountIn && styles.on)} onClick={handleCountIn}
                  disabled={!isLoaded} aria-pressed={isCountIn} title={t('labels.countInHint')}>
                  <span className={styles['sb-dot']} aria-hidden="true" /> {t('labels.countIn')}
                </button>
                <div ref={onClickSettingsSlot} className={styles.slot} />
              </div>
            )}

            {!guide && (
            <div className={styles.soundBlock}>
              <p className={styles['sb-section-label']} id="sb-sound-label">{t('sections.sound')}</p>
              <div className={cx(styles.sheetSwitch, styles.sourceSwitch)} role="group" aria-labelledby="sb-sound-label">
                {sources.map(option => (
                  <button
                    key={option}
                    type="button"
                    className={cx(styles.sheetOption, soundSource === option && styles.sheetOptionOn)}
                    aria-pressed={soundSource === option}
                    title={t(option === 'tab' ? 'labels.soundTabHint' : option === 'click' ? 'labels.soundClickHint' : audioKind ? 'labels.soundRecordingHint' : 'labels.soundAudioHint')}
                    onClick={() => chooseSource(option)}
                  >
                    {option === 'tab' ? t('labels.soundTab') : option === 'click' ? t('labels.soundClick') : <SourceLabel kind={audioKind} label={t('labels.soundAudio')} />}
                  </button>
                ))}
              </div>
              {soundSource === 'tab' && (
                <label className={styles.toneRow} title={t('labels.toneHint')}>
                  <span>{t('sections.tone')}</span>
                  <select className={styles['sb-select']} value={tone} onChange={e => setGuitarTone(e.target.value as GuitarTone)}>
                    {GUITAR_TONES.map(option => <option key={option} value={option}>{t(TONE_LABELS[option])}</option>)}
                  </select>
                </label>
              )}
              {audioSection}
              {clickMode && <div ref={onClickOnlySlot} />}
            </div>
            )}
          </div>

          {/* One place for being evaluated: connect the guitar, then Evaluate takes that button's place. */}
          {guide !== 'along' && (<>
          <hr className={styles['sb-divider']} />
          <div>
            <div className={styles.inputRow}>
              {canEvaluate && (
                <button type="button" className={cx(styles['sb-take'], takeState.recording && styles['sb-take-on'], nudging && !takeState.recording && styles['sb-take-nudge'])}
                  onClick={handleTake} disabled={!isLoaded} aria-pressed={takeState.recording} title={t('take.hint')}>
                  <span className={styles['sb-take-dot']} aria-hidden="true" />
                  {takeState.recording ? t('take.stop') : t('take.record')}
                </button>
              )}
              <div ref={onInputSlot} className={styles.slot} />
            </div>
            <p className={cx(styles['sb-take-hint'], nudging && styles['sb-take-hint-strong'])}>
              {recordingMode ? t('take.needsTab') : !takeState.ready ? (<>
                {t('take.needsInput')}{' '}
                <HelpLink article="connect" className={styles['sb-take-link']}>{tHelp('help')}</HelpLink>
              </>) : nudging ? t('take.nudge') : t('take.ready')}
            </p>
          </div>
          </>)}

          {!guide && (<>
          <hr className={styles['sb-divider']} />

          <div className={styles.pairRow}>
            <button type="button" className={cx(styles['sb-toggle-btn'], loopingNow && !clickMode && styles.on)} onClick={handleLooping} disabled={!isLoaded || clickMode} aria-pressed={loopingNow}>
              <span className={styles['sb-dot']} aria-hidden="true" /> {t('labels.loop')} <span className={styles['sb-kbd']}>L</span>
            </button>
            <button type="button" className={cx(styles['sb-toggle-btn'], isFretboardOpen && styles.on)} onClick={toggleScoreFretboard} disabled={!isLoaded} aria-pressed={isFretboardOpen} title={t('labels.fretboardHint')}>
              <span className={styles['sb-dot']} aria-hidden="true" /> {t('labels.fretboard')} <span className={styles['sb-kbd']}>F</span>
            </button>
          </div>

          {/* With the recording playing, the tracks only pick which one the tab shows: no list for a single one. */}
          {tracks.length > (recordingMode ? 1 : 0) && (
            <>
              <hr className={styles['sb-divider']} />
              <div>
                <p className={styles['sb-section-label']}>{t('sections.tracks', { count: tracks.length })}</p>
                <div className={styles.toolsStack}>
                  {tracks.map((track, index) => (
                    <div key={index} className={`${styles['sb-track']} ${activeTrackIndex === index ? styles.active : ''}`}>
                      {/* The whole row (name and eye) shows that track in the score. */}
                      <button type="button" className={styles['sb-track-header']} onClick={() => handleTrackView(track, index)}
                        aria-pressed={activeTrackIndex === index} title={trackNames[index]}>
                        <span className={styles['sb-track-name']}>{trackNames[index]}</span>
                        <span className={styles['sb-track-eye']} aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                        </span>
                      </button>
                      {!recordingMode && <div className={styles['sb-track-vol']}>
                        <span className={styles['sb-vol-label']}>{t('labels.vol')}</span>
                        <input type="range" className={styles['sb-vol-slider']} min="0" max="2" step="0.1" defaultValue="1" onChange={(e) => changeVolume(track, e.target.value)} />
                        <div className={styles['sb-track-actions']}>
                          <button className={`${styles['sb-mute']} ${track.playbackInfo?.isMute ? styles.on : ''}`} onClick={() => toggleMute(track)}>{t('labels.mute')}</button>
                          <button className={`${styles['sb-solo']} ${track.playbackInfo?.isSolo ? styles.on : ''}`} onClick={() => toggleSolo(track)}>{t('labels.solo')}</button>
                        </div>
                      </div>}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <hr className={styles['sb-divider']} />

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
          </>)}
        </div>
      </aside>
    </>
  );
}