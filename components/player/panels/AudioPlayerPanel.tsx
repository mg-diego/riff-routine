"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ToolInfoButton, ToolInfoPanel, useToolInfo } from './ToolHeader';
import { cx } from '@/lib/cx';
import { useAudioPlayer, MAX_DURATION_S } from '@/hooks/useAudioPlayer';
import { CHANNEL_MODES, type ChannelMode } from '@/lib/stretchWorklet';
import {
    audioFileId, forgetAudio, listRecentAudio, openRecentAudio, rememberAudio, saveAudioState,
    type AudioMarker, type AudioPracticeState, type StoredAudioMeta,
} from '@/lib/audioLibrary';
import {
    CLOUD_MAX_BYTES, CLOUD_MAX_TRACKS, CloudSaveError, deleteCloudTrack, listCloudTracks, openCloudTrack,
    saveCloudTrack, updateCloudState, type CloudError, type CloudTrack,
} from '@/lib/audioCloud';
import { supabase } from '@/lib/supabase';
import { fetchSubscriptionTier, isFreeTier } from '@/lib/subscription';
import { BecomeProModal } from '@/components/ui/BecomeProModal';
import { Waveform } from './audio/Waveform';
import styles from './AudioPlayerPanel.module.css';

const SPEED_MIN = 25;
const SPEED_MAX = 150;
const SPEED_PRESETS = [50, 60, 70, 75, 80, 90, 100];
const SEMITONES = 12;
const CENTS = 50;
const GAPS = [0, 1, 2, 4];
const TRAINER_STEPS = [2, 5, 10];
const TRAINER_EVERY = [1, 2, 4];
const NUDGE_S = 0.05;
const ACCEPT = 'audio/*,video/mp4,video/webm,.mp3,.m4a,.aac,.wav,.ogg,.oga,.flac,.opus,.webm';

interface Loop { on: boolean; a: number; b: number }
interface Trainer { on: boolean; step: number; every: number; target: number }

const DEFAULT_TRAINER: Trainer = { on: false, step: 5, every: 2, target: 100 };

/** 83.4 → "1:23.4". */
function clock(s: number): string {
    const t = Math.max(0, s);
    const m = Math.floor(t / 60);
    const sec = t - m * 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Saved state as it comes back (cloud JSON may be partial or from an older version). */
type SavedState = Partial<AudioPracticeState> | null | undefined;

type CloudStatus = 'idle' | 'uploading' | 'syncing' | 'saved' | 'error';

/**
 * Practise over the original recording: load an MP3 (it stays in this browser), slow it down
 * without changing the pitch, change the pitch without changing the speed, loop a passage
 * (optionally speeding up a little on each repeat), mark the sections of the song.
 */
export function AudioPlayerPanel() {
    const t = useTranslations('AudioPractice');
    // How to use the player (seeking, loops, keys, where the file lives): first visit, then behind ⓘ.
    const info = useToolInfo('audio');
    const player = useAudioPlayer();
    const { track, playing, status, setParams, seek, livePosition, play, pause, onLoop } = player;

    const [fileId, setFileId] = useState<string | null>(null);
    const [recent, setRecent] = useState<StoredAudioMeta[]>([]);
    const [dragOver, setDragOver] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const [speedPct, setSpeedPct] = useState(100);
    const [semitones, setSemitones] = useState(0);
    const [cents, setCents] = useState(0);
    const [loop, setLoop] = useState<Loop | null>(null);
    const [gap, setGap] = useState(0);
    const [channelMode, setChannelMode] = useState<ChannelMode>('stereo');
    const [markers, setMarkers] = useState<AudioMarker[]>([]);
    const [zoom, setZoom] = useState(false);
    const [trainer, setTrainer] = useState<Trainer>(DEFAULT_TRAINER);
    const [loopsDone, setLoopsDone] = useState(0);
    const loopsRef = useRef(0);
    const resetLoops = useCallback(() => { loopsRef.current = 0; setLoopsDone(0); }, []);

    // Pro: the recording and its state saved in the account (lib/audioCloud.ts).
    const [isPro, setIsPro] = useState(false);
    /** null = the migration isn't applied yet. */
    const [cloudTracks, setCloudTracks] = useState<CloudTrack[] | null>([]);
    const [cloudId, setCloudId] = useState<string | null>(null);
    const [cloudStatus, setCloudStatus] = useState<CloudStatus>('idle');
    const [cloudError, setCloudError] = useState<CloudError | null>(null);
    const [showPro, setShowPro] = useState(false);
    /** The file on screen, to upload it. */
    const fileRef = useRef<File | null>(null);

    const refreshCloud = useCallback(() => {
        listCloudTracks().then(setCloudTracks).catch(err => console.warn('[AudioPlayerPanel] cloud list', err));
    }, []);
    useEffect(() => {
        let alive = true;
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user || !alive) return;
            const tier = await fetchSubscriptionTier(user.id);
            if (alive) setIsPro(!isFreeTier(tier));
        })();
        refreshCloud();
        return () => { alive = false; };
    }, [refreshCloud]);

    const refreshRecent = useCallback(() => { void listRecentAudio().then(setRecent); }, []);
    useEffect(() => { refreshRecent(); }, [refreshRecent]);

    // What the worklet plays.
    useEffect(() => {
        setParams({
            tempo: speedPct / 100,
            pitch: Math.pow(2, (semitones + cents / 100) / 12),
            loop: loop ?? { on: false, a: 0, b: 0 },
            gap,
            channelMode,
        });
    }, [speedPct, semitones, cents, loop, gap, channelMode, setParams]);

    const applyState = (s: SavedState, duration: number) => {
        setSpeedPct(clamp(Math.round(num(s?.speedPct, 100)), SPEED_MIN, SPEED_MAX));
        setSemitones(clamp(Math.round(num(s?.semitones, 0)), -SEMITONES, SEMITONES));
        setCents(clamp(Math.round(num(s?.cents, 0)), -CENTS, CENTS));
        const l = s?.loop;
        setLoop(l && typeof l.a === 'number' && typeof l.b === 'number' && l.a < l.b && l.b <= duration
            ? { on: !!l.on, a: l.a, b: l.b } : null);
        setGap(GAPS.includes(num(s?.gap, 0)) ? num(s?.gap, 0) : 0);
        setChannelMode(s?.channelMode && CHANNEL_MODES.includes(s.channelMode) ? s.channelMode : 'stereo');
        setMarkers((Array.isArray(s?.markers) ? s.markers : [])
            .filter(m => m && typeof m.t === 'number' && typeof m.name === 'string' && m.t <= duration));
        setZoom(false);
        setTrainer(DEFAULT_TRAINER);
        resetLoops();
        const position = num(s?.position, 0);
        if (position > 0 && position < duration) seek(position);
    };

    /**
     * Loads a file and its state: the state passed in, else the account copy of the same file
     * (it wins: other devices see that one), else the one remembered in this browser.
     */
    const openFile = async (file: File, saved?: SavedState, cloudRow?: CloudTrack) => {
        // Unlink the previous song first, so a pending save never writes this one's position into it.
        setFileId(null);
        setCloudId(null);
        setCloudStatus('idle');
        const duration = await player.load(file, file.name);
        if (duration === null) return;
        const key = audioFileId(file);
        const linked = cloudRow ?? cloudTracks?.find(c => c.file_key === key) ?? null;
        // Recent and saved tracks are already cached in this browser; a new file gets cached now.
        const local = saved === undefined ? await rememberAudio(file, duration) : null;
        const state = saved !== undefined ? saved : linked?.state ?? local;
        fileRef.current = file;
        setFileId(key);
        setCloudId(linked?.id ?? null);
        setCloudStatus(linked ? 'saved' : 'idle');
        setCloudError(null);
        applyState(state, duration);
        refreshRecent();
    };

    const openRecent = async (id: string) => {
        const found = await openRecentAudio(id);
        if (!found) { refreshRecent(); return; }
        // A file that is also in the account opens with the account state.
        const inCloud = cloudTracks?.some(c => c.file_key === id);
        await openFile(found.file, inCloud ? undefined : found.state);
    };

    const currentState = useCallback((): AudioPracticeState => ({
        speedPct, semitones, cents, loop, gap, channelMode, markers, position: livePosition(),
    }), [speedPct, semitones, cents, loop, gap, channelMode, markers, livePosition]);

    const saveToCloud = async () => {
        if (!isPro) { setShowPro(true); return; }
        const file = fileRef.current;
        if (cloudTracks === null) { setCloudError('migration'); return; }
        if (!file || !track) return;
        setCloudStatus('uploading');
        setCloudError(null);
        try {
            const row = await saveCloudTrack(file, track.duration, currentState(), cloudTracks);
            setCloudId(row.id);
            setCloudStatus('saved');
            refreshCloud();
        } catch (err) {
            setCloudStatus('error');
            setCloudError(err instanceof CloudSaveError ? err.reason : 'failed');
            if (err instanceof CloudSaveError && err.reason === 'notPro') setShowPro(true);
        }
    };

    const openCloud = async (row: CloudTrack) => {
        setCloudError(null);
        try {
            const file = await openCloudTrack(row);
            await openFile(file, row.state, row);
            refreshCloud();
        } catch (err) {
            console.warn('[AudioPlayerPanel] open saved track', err);
            setCloudError('failed');
        }
    };

    const removeCloud = async (row: CloudTrack) => {
        if (!window.confirm(t('cloud.deleteConfirm', { name: row.name }))) return;
        try {
            await deleteCloudTrack(row);
            if (row.id === cloudId) { setCloudId(null); setCloudStatus('idle'); }
            refreshCloud();
        } catch (err) {
            console.warn('[AudioPlayerPanel] delete saved track', err);
            setCloudError('failed');
        }
    };

    // Remember the practice state of the file (debounced).
    useEffect(() => {
        if (!fileId || !track) return;
        const timer = window.setTimeout(() => {
            void saveAudioState(fileId, {
                speedPct, semitones, cents, loop, gap, channelMode, markers, position: livePosition(),
            });
        }, 600);
        return () => window.clearTimeout(timer);
    }, [fileId, track, speedPct, semitones, cents, loop, gap, channelMode, markers, livePosition, playing]);

    // Saved in the account: keep its state in sync as you practise (debounced).
    useEffect(() => {
        if (!cloudId || !track) return;
        const timer = window.setTimeout(() => {
            setCloudStatus('syncing');
            updateCloudState(cloudId, currentState())
                .then(() => setCloudStatus('saved'))
                .catch(err => { console.warn('[AudioPlayerPanel] cloud sync', err); setCloudStatus('error'); setCloudError('failed'); });
        }, 1500);
        return () => window.clearTimeout(timer);
    }, [cloudId, track, currentState, playing]);

    // Speed trainer: every `every` repeats, `step` % faster, up to `target`.
    const trainerRef = useRef(trainer);
    useEffect(() => { trainerRef.current = trainer; }, [trainer]);
    useEffect(() => onLoop(() => {
        const next = ++loopsRef.current;
        setLoopsDone(next);
        const tr = trainerRef.current;
        if (tr.on && next % tr.every === 0) setSpeedPct(s => Math.min(tr.target, s + tr.step));
    }), [onLoop]);

    const duration = track?.duration ?? 0;
    const view = useMemo(() => {
        if (zoom && loop) {
            const pad = Math.max(0.5, (loop.b - loop.a) * 0.15);
            return { start: Math.max(0, loop.a - pad), end: Math.min(duration, loop.b + pad) };
        }
        return { start: 0, end: duration };
    }, [zoom, loop, duration]);

    const togglePlay = useCallback(() => (playing ? pause() : play()), [playing, play, pause]);

    const setLoopEdge = useCallback((edge: 'a' | 'b', at: number) => {
        setLoop(prev => {
            const cur = prev ?? { on: true, a: 0, b: duration };
            let { a, b } = cur;
            if (edge === 'a') a = clamp(at, 0, duration); else b = clamp(at, 0, duration);
            if (b - a < 0.1) { if (edge === 'a') b = Math.min(duration, a + 0.1); else a = Math.max(0, b - 0.1); }
            return { on: true, a, b };
        });
        resetLoops();
    }, [duration, resetLoops]);

    const onLoopDrawn = (a: number, b: number, done: boolean) => {
        setLoop({ on: true, a, b });
        if (done) {
            resetLoops();
            // A new loop starts from its beginning.
            if (playing) seek(a);
        }
    };

    const toggleLoop = useCallback(() => {
        setLoop(prev => (prev ? { ...prev, on: !prev.on } : prev));
        resetLoops();
    }, [resetLoops]);

    const addMarker = useCallback(() => {
        const at = livePosition();
        setMarkers(prev => [...prev, { t: at, name: t('markerDefault', { n: prev.length + 1 }) }].sort((x, y) => x.t - y.t));
    }, [livePosition, t]);

    const loopToNext = (i: number) => {
        const m = markers[i];
        const next = markers[i + 1]?.t ?? duration;
        if (next - m.t < 0.1) return;
        setLoop({ on: true, a: m.t, b: next });
        resetLoops();
        seek(m.t);
    };

    // Keyboard, only with a song loaded. Capture phase: these keys mean the recording here,
    // not the header metronome (which also listens to Space).
    const keys = useRef({ togglePlay, toggleLoop, addMarker, setLoopEdge, seek, livePosition, loop });
    useEffect(() => { keys.current = { togglePlay, toggleLoop, addMarker, setLoopEdge, seek, livePosition, loop }; });
    useEffect(() => {
        if (!track) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const el = e.target as HTMLElement;
            const tag = el.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return;
            const k = keys.current;
            let handled = true;
            switch (e.code) {
                case 'Space':
                    if (tag === 'BUTTON' || tag === 'A') return; // a focused control clicks itself
                    k.togglePlay();
                    break;
                case 'KeyL': k.toggleLoop(); break;
                case 'KeyM': k.addMarker(); break;
                case 'BracketLeft': k.setLoopEdge('a', k.livePosition()); break;
                case 'BracketRight': k.setLoopEdge('b', k.livePosition()); break;
                case 'ArrowLeft':
                case 'ArrowRight':
                    k.seek(k.livePosition() + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 5));
                    break;
                case 'Home': k.seek(k.loop?.on ? k.loop.a : 0); break;
                case 'Minus':
                case 'NumpadSubtract': setSpeedPct(s => clamp(s - 5, SPEED_MIN, SPEED_MAX)); break;
                case 'Equal':
                case 'NumpadAdd': setSpeedPct(s => clamp(s + 5, SPEED_MIN, SPEED_MAX)); break;
                default: handled = false;
            }
            if (handled) { e.preventDefault(); e.stopImmediatePropagation(); }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [track]);

    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void openFile(file);
    };

    const fileInput = (
        <input ref={inputRef} type="file" accept={ACCEPT} hidden
            onChange={e => { const f = e.target.files?.[0]; if (f) void openFile(f); e.target.value = ''; }} />
    );

    const recentList = recent.length > 0 && (
        <ul className={styles.recentList}>
            {recent.map(r => (
                <li key={r.id} className={cx(styles.recentItem, r.id === fileId && styles.recentCurrent)}>
                    <button type="button" className={styles.recentOpen} onClick={() => void openRecent(r.id)} disabled={r.id === fileId}>
                        <span className={styles.recentName}>{r.name}</span>
                        {r.duration ? <span className={styles.recentMeta}>{clock(r.duration).replace(/\.\d$/, '')}</span> : null}
                    </button>
                    <button type="button" className={styles.iconBtn} aria-label={t('forget')} title={t('forget')}
                        onClick={() => { void forgetAudio(r.id).then(refreshRecent); }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                </li>
            ))}
        </ul>
    );

    const cloudList = cloudTracks && cloudTracks.length > 0 && (
        <ul className={styles.recentList}>
            {cloudTracks.map(c => (
                <li key={c.id} className={cx(styles.recentItem, c.id === cloudId && styles.recentCurrent)}>
                    <button type="button" className={styles.recentOpen} onClick={() => void openCloud(c)} disabled={c.id === cloudId}>
                        <span className={styles.recentName}>{c.name}</span>
                        <span className={styles.recentMeta}>
                            {c.state?.markers?.length ? `${t('cloud.markers', { count: c.state.markers.length })} · ` : ''}
                            {c.duration_s ? clock(c.duration_s).replace(/\.\d$/, '') : ''}
                        </span>
                    </button>
                    <button type="button" className={styles.iconBtn} aria-label={t('cloud.delete')} title={t('cloud.delete')}
                        onClick={() => void removeCloud(c)}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
                    </button>
                </li>
            ))}
        </ul>
    );

    const cloudErrorText = cloudError === 'migration' ? t('cloud.errors.migration')
        : cloudError === 'tooBig' ? t('cloud.errors.tooBig', { mb: CLOUD_MAX_BYTES / 1024 / 1024 })
        : cloudError === 'limit' ? t('cloud.errors.limit', { count: CLOUD_MAX_TRACKS })
        : cloudError === 'notPro' ? t('cloud.errors.notPro')
        : cloudError ? t('cloud.errors.failed') : null;

    const proModal = showPro && <BecomeProModal onClose={() => setShowPro(false)} description={t('cloud.proDescription')} />;

    const errorText = player.error === 'tooLong' ? t('errors.tooLong', { minutes: MAX_DURATION_S / 60 })
        : player.error === 'unsupported' ? t('errors.unsupported') : player.error ? t('errors.decode') : null;

    if (!track) {
        return (
            <div className={styles.panel}>
                {fileInput}
                <div className={cx(styles.drop, dragOver && styles.dropOver)}
                    onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={onDrop}>
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                    </svg>
                    <h2 className={styles.dropTitle}>{status === 'loading' ? t('loading') : t('dropTitle')}</h2>
                    <p className={styles.dropText}>{t('dropText')}</p>
                    <button type="button" className={styles.primary} onClick={() => inputRef.current?.click()} disabled={status === 'loading'}>
                        {t('choose')}
                    </button>
                    <p className={styles.dropNote}>{t('privacy')}{!isPro && <> {t('cloud.proHint')}</>}</p>
                    {errorText && <p className={styles.error} role="alert">{errorText}</p>}
                    {cloudErrorText && <p className={styles.error} role="alert">{cloudErrorText}</p>}
                </div>
                {(cloudList || recentList) && (
                    <div className={styles.bottom}>
                        {cloudList && (
                            <section className={styles.card}>
                                <h3 className={styles.cardTitle}>{t('cloud.title')}</h3>
                                {cloudList}
                            </section>
                        )}
                        {recentList && (
                            <section className={styles.card}>
                                <h3 className={styles.cardTitle}>{t('recent')}</h3>
                                {recentList}
                            </section>
                        )}
                    </div>
                )}
                {proModal}
            </div>
        );
    }

    const pitchLabel = semitones === 0 ? t('pitchOriginal') : t('semitones', { n: semitones > 0 ? `+${semitones}` : String(semitones) });
    const tr = trainer;
    const nextStepIn = tr.every - (loopsDone % tr.every);

    return (
        <div className={styles.panel} onDragOver={e => e.preventDefault()} onDrop={onDrop}>
            {fileInput}
            <div className={styles.head}>
                <div className={styles.headText}>
                    <h2 className={styles.title} title={track.name}>{track.name}</h2>
                    <ToolInfoButton state={info} />
                    <span className={styles.meta}>{clock(player.position)} / {clock(duration)}</span>
                </div>
                <div className={styles.headActions}>
                    {cloudId ? (
                        <span className={cx(styles.cloudStatus, cloudStatus === 'error' && styles.cloudStatusError)} aria-live="polite"
                            title={t('cloud.savedTitle')}>
                            <CloudIcon />
                            {cloudStatus === 'syncing' ? t('cloud.syncing') : cloudStatus === 'error' ? t('cloud.syncError') : t('cloud.saved')}
                        </span>
                    ) : (
                        <button type="button" className={styles.secondary} onClick={() => void saveToCloud()}
                            disabled={cloudStatus === 'uploading'} title={isPro ? t('cloud.saveTitle') : t('cloud.saveTitlePro')}>
                            <CloudIcon />
                            {cloudStatus === 'uploading' ? t('cloud.uploading') : t('cloud.save')}
                            {!isPro && <span className={styles.proBadge}>Pro</span>}
                        </button>
                    )}
                    <button type="button" className={styles.secondary} onClick={() => inputRef.current?.click()}>{t('openOther')}</button>
                </div>
            </div>
            <ToolInfoPanel state={info}>
                <p>{t('waveformHint')}</p>
                <p>{t('pitchHint')}</p>
                <p>{t('shortcuts')}</p>
                <p>{cloudId ? t('cloud.privacy') : t('privacy')}</p>
            </ToolInfoPanel>
            {errorText && <p className={styles.error} role="alert">{errorText}</p>}
            {cloudErrorText && <p className={styles.error} role="alert">{cloudErrorText}</p>}

            <Waveform peaks={track.peaks} duration={duration} view={view} loop={loop} markers={markers}
                livePosition={livePosition} onSeek={seek} onLoopChange={onLoopDrawn} ariaLabel={t('waveform')} />

            <div className={styles.transport}>
                <div className={styles.group}>
                    <button type="button" className={styles.iconBtn} onClick={() => seek(loop?.on ? loop.a : 0)} aria-label={t('toStart')} title={t('toStart')}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z" /></svg>
                    </button>
                    <button type="button" className={styles.iconBtn} onClick={() => seek(livePosition() - 5)} aria-label={t('back5')} title={t('back5')}>−5s</button>
                    <button type="button" className={styles.play} onClick={togglePlay} aria-label={playing ? t('pause') : t('play')}>
                        {playing ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
                        ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4" /></svg>
                        )}
                    </button>
                    <button type="button" className={styles.iconBtn} onClick={() => seek(livePosition() + 5)} aria-label={t('fwd5')} title={t('fwd5')}>+5s</button>
                </div>

                <div className={styles.group}>
                    <button type="button" className={cx(styles.toggle, loop?.on && styles.toggleOn)} aria-pressed={!!loop?.on}
                        onClick={toggleLoop} disabled={!loop} title={t('loopTitle')}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
                        {t('loop')}
                    </button>
                    <button type="button" className={styles.secondarySm} onClick={() => setLoopEdge('a', livePosition())} title={t('setATitle')}>{t('setA')}</button>
                    <button type="button" className={styles.secondarySm} onClick={() => setLoopEdge('b', livePosition())} title={t('setBTitle')}>{t('setB')}</button>
                    <button type="button" className={cx(styles.toggle, zoom && styles.toggleOn)} aria-pressed={zoom} disabled={!loop}
                        onClick={() => setZoom(z => !z)}>{zoom ? t('zoomAll') : t('zoomLoop')}</button>
                </div>
            </div>

            {loop && (
                <div className={styles.loopEdges}>
                    {(['a', 'b'] as const).map(edge => (
                        <span key={edge} className={styles.edge}>
                            <span className={styles.edgeLabel}>{edge.toUpperCase()}</span>
                            <button type="button" className={styles.step} aria-label={t('nudgeLess')} onClick={() => setLoopEdge(edge, loop[edge] - NUDGE_S)}>−</button>
                            <span className={styles.edgeValue}>{clock(loop[edge])}</span>
                            <button type="button" className={styles.step} aria-label={t('nudgeMore')} onClick={() => setLoopEdge(edge, loop[edge] + NUDGE_S)}>+</button>
                        </span>
                    ))}
                    <span className={styles.dim}>{t('loopLength', { s: (loop.b - loop.a).toFixed(1) })}</span>
                    <button type="button" className={styles.link} onClick={() => { setLoop(null); setZoom(false); }}>{t('clearLoop')}</button>
                </div>
            )}

            <div className={styles.grid}>
                <section className={styles.card}>
                    <div className={styles.cardHead}>
                        <h3 className={styles.cardTitle}>{t('speed')}</h3>
                        <span className={styles.value}>{speedPct} %</span>
                    </div>
                    <input type="range" className={styles.range} min={SPEED_MIN} max={SPEED_MAX} step={1} value={speedPct}
                        onChange={e => setSpeedPct(Number(e.target.value))} aria-label={t('speed')} />
                    <div className={styles.chips}>
                        {SPEED_PRESETS.map(p => (
                            <button key={p} type="button" className={cx(styles.chip, speedPct === p && styles.chipOn)} onClick={() => setSpeedPct(p)}>{p}</button>
                        ))}
                    </div>
                    <span className={styles.hint}>{t('speedHint')}</span>
                </section>

                <section className={styles.card}>
                    <div className={styles.cardHead}>
                        <h3 className={styles.cardTitle}>{t('pitch')}</h3>
                        <span className={styles.value}>{pitchLabel}</span>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>{t('semitonesLabel')}</span>
                        <div className={styles.stepper}>
                            <button type="button" className={styles.step} aria-label={t('semitoneDown')} disabled={semitones <= -SEMITONES} onClick={() => setSemitones(s => s - 1)}>−</button>
                            <span className={styles.stepValue}>{semitones > 0 ? `+${semitones}` : semitones}</span>
                            <button type="button" className={styles.step} aria-label={t('semitoneUp')} disabled={semitones >= SEMITONES} onClick={() => setSemitones(s => s + 1)}>+</button>
                        </div>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>{t('centsLabel')}</span>
                        <div className={styles.stepper}>
                            <button type="button" className={styles.step} aria-label={t('centsDown')} disabled={cents <= -CENTS} onClick={() => setCents(c => clamp(c - 5, -CENTS, CENTS))}>−</button>
                            <span className={styles.stepValue}>{cents > 0 ? `+${cents}` : cents}</span>
                            <button type="button" className={styles.step} aria-label={t('centsUp')} disabled={cents >= CENTS} onClick={() => setCents(c => clamp(c + 5, -CENTS, CENTS))}>+</button>
                        </div>
                    </div>
                    {(semitones !== 0 || cents !== 0) && (
                        <button type="button" className={styles.link} onClick={() => { setSemitones(0); setCents(0); }}>{t('pitchReset')}</button>
                    )}
                </section>

                <section className={styles.card}>
                    <h3 className={styles.cardTitle}>{t('repeat')}</h3>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>{t('gap')}</span>
                        <div className={styles.segmented}>
                            {GAPS.map(g => (
                                <button key={g} type="button" className={cx(styles.seg, gap === g && styles.segOn)} onClick={() => setGap(g)}>
                                    {g === 0 ? t('gapNone') : t('gapSeconds', { s: g })}
                                </button>
                            ))}
                        </div>
                    </div>
                    <label className={styles.check}>
                        <input type="checkbox" checked={tr.on} onChange={e => { setTrainer(p => ({ ...p, on: e.target.checked })); resetLoops(); }} />
                        {t('trainer')}
                    </label>
                    {tr.on && (<>
                        <div className={styles.row}>
                            <span className={styles.rowLabel}>{t('trainerStep')}</span>
                            <div className={styles.segmented}>
                                {TRAINER_STEPS.map(s => (
                                    <button key={s} type="button" className={cx(styles.seg, tr.step === s && styles.segOn)} onClick={() => setTrainer(p => ({ ...p, step: s }))}>+{s} %</button>
                                ))}
                            </div>
                        </div>
                        <div className={styles.row}>
                            <span className={styles.rowLabel}>{t('trainerEvery')}</span>
                            <div className={styles.segmented}>
                                {TRAINER_EVERY.map(n => (
                                    <button key={n} type="button" className={cx(styles.seg, tr.every === n && styles.segOn)} onClick={() => setTrainer(p => ({ ...p, every: n }))}>{n}</button>
                                ))}
                            </div>
                        </div>
                        <div className={styles.row}>
                            <span className={styles.rowLabel}>{t('trainerTarget')}</span>
                            <div className={styles.stepper}>
                                <button type="button" className={styles.step} aria-label={t('trainerTargetLess')} onClick={() => setTrainer(p => ({ ...p, target: clamp(p.target - 5, SPEED_MIN, SPEED_MAX) }))}>−</button>
                                <span className={styles.stepValue}>{tr.target} %</span>
                                <button type="button" className={styles.step} aria-label={t('trainerTargetMore')} onClick={() => setTrainer(p => ({ ...p, target: clamp(p.target + 5, SPEED_MIN, SPEED_MAX) }))}>+</button>
                            </div>
                        </div>
                        <span className={styles.status} aria-live="polite">
                            {!loop?.on ? t('trainerNeedsLoop')
                                : speedPct >= tr.target ? t('trainerDone', { pct: tr.target })
                                : t('trainerStatus', { loops: loopsDone, next: nextStepIn })}
                        </span>
                    </>)}
                </section>

                <section className={styles.card}>
                    <h3 className={styles.cardTitle}>{t('mix')}</h3>
                    <div className={styles.segmentedWrap} role="radiogroup" aria-label={t('channels')}>
                        {CHANNEL_MODES.map(m => (
                            <button key={m} type="button" role="radio" aria-checked={channelMode === m}
                                className={cx(styles.seg, channelMode === m && styles.segOn)} onClick={() => setChannelMode(m)}>
                                {t(`channel.${m}`)}
                            </button>
                        ))}
                    </div>
                    <span className={styles.hint}>{t(`channelHint.${channelMode}`)}</span>
                    <div className={styles.row}>
                        <span className={styles.rowLabel}>{t('volume')}</span>
                        <input type="range" className={styles.range} min={0} max={1} step={0.01} value={player.volume}
                            onChange={e => player.setVolume(Number(e.target.value))} aria-label={t('volume')} />
                    </div>
                </section>
            </div>

            <div className={styles.bottom}>
            <section className={styles.card}>
                <div className={styles.cardHead}>
                    <h3 className={styles.cardTitle}>{t('markers')}</h3>
                    <button type="button" className={styles.secondarySm} onClick={addMarker}>{t('addMarker')}</button>
                </div>
                {markers.length === 0 ? (
                    <span className={styles.hint}>{t('markersEmpty')}</span>
                ) : (
                    <ul className={styles.markers}>
                        {markers.map((m, i) => (
                            <li key={`${m.t}-${i}`} className={styles.marker}>
                                <button type="button" className={styles.markerTime} onClick={() => seek(m.t)} title={t('goTo')}>{clock(m.t)}</button>
                                <input className={styles.markerName} value={m.name} maxLength={40} aria-label={t('markerName')}
                                    onChange={e => setMarkers(prev => prev.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                                <button type="button" className={styles.link} onClick={() => loopToNext(i)}>{t('loopToNext')}</button>
                                <button type="button" className={styles.iconBtn} aria-label={t('removeMarker')} title={t('removeMarker')}
                                    onClick={() => setMarkers(prev => prev.filter((_, j) => j !== i))}>
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {cloudList && (
                <details className={styles.card}>
                    <summary className={styles.cardTitle}>{t('cloud.title')}</summary>
                    {cloudList}
                </details>
            )}
            {recentList && (
                <details className={styles.card}>
                    <summary className={styles.cardTitle}>{t('recent')}</summary>
                    {recentList}
                </details>
            )}
            </div>

            {proModal}
        </div>
    );
}

function CloudIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.78A6 6 0 0 0 4.5 12.5 3.5 3.5 0 0 0 6 19z" />
        </svg>
    );
}
