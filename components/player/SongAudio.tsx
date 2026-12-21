"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { AlphaTabApi } from '@coderline/alphatab';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { useAudioPlayer, MAX_DURATION_S, type PracticePlayer } from '@/hooks/useAudioPlayer';
import { useYouTubeSource } from '@/hooks/useYouTubeSource';
import { getYoutubeId } from '@/lib/utils';
import { SEMITONES, SPEED_MAX, SPEED_MIN, clock, useAudioPractice, type SavedState } from '@/hooks/useAudioPractice';
import { useSongSync, type AudioTransport } from '@/hooks/useSongSync';
import { audioFileId, openRecentAudio, rememberAudio, saveAudioState } from '@/lib/audioLibrary';
import { listCloudTracks, openCloudTrack, updateCloudState, type CloudTrack } from '@/lib/audioCloud';
import {
    ExerciseAudioError, getExerciseAudio, removeExerciseAudio, saveExerciseAudio, updateSyncPoints,
    type ExerciseAudio, type SyncPoint,
} from '@/lib/exerciseAudio';
import { cleanPoints, MIN_START, startOf, withStart } from '@/lib/songSync';
import { ToolInfoButton, ToolInfoPanel, useToolInfo } from './panels/ToolHeader';
import sb from './SidebarControls.module.css';
import styles from './SongAudio.module.css';

const ACCEPT = 'audio/*,video/mp4,video/webm,.mp3,.m4a,.aac,.wav,.ogg,.oga,.flac,.opus,.webm';

type LinkState = 'loading' | 'none' | 'linked';
type Problem = 'migration' | 'failed' | 'decode' | 'tooLong' | 'unsupported' | 'badLink' | null;

/** Where the song's audio comes from (null = none linked). */
export type SongAudioKind = 'file' | 'youtube' | null;

interface Props {
    exerciseId: string;
    apiRef: RefObject<AlphaTabApi | null>;
    isApiReady: boolean;
    isScoreLoaded: boolean;
    isScorePlaying: boolean;
    /**
     * Speed of the recording (%): the header's BPM against the tab's own tempo, the same ratio the
     * synth plays at. There is no speed control of its own.
     */
    speedPct: number;
    /**
     * The recording is what the sidebar's Play plays (its switch, tab | recording). Otherwise it stays
     * mounted out of sight, paused, keeping what it loaded.
     */
    selected: boolean;
    /**
     * The song's audio source once known, and on every change (null = none): the switch is named
     * after it, and starts on it when the song has one.
     */
    onLinkKind?: (kind: SongAudioKind) => void;
    /** Hands the sidebar's Play / Stop / Loop to the recording while it is loaded (null = the tab's synth). */
    onTransport: (transport: AudioTransport | null) => void;
    /** The video's own play was pressed (and undone): the sidebar's Play runs instead, count-in included. */
    onExternalPlay?: () => void;
}

/**
 * The recording of a song with tab, as a section of the player's sidebar: add an MP3 or a YouTube
 * video, play it slower (or, an MP3, in another key), loop the bars selected in the tab, and sync it so the tab cursor
 * follows it. The link lives in the account (lib/exerciseAudio.ts); the file stays in this
 * browser, or in the account if it was saved there as Pro. The full set of audio tools
 * (waveform, markers, channels, trainer) stays in Training > Repertoire.
 */
export function SongAudio({ exerciseId, apiRef, isApiReady, isScoreLoaded, isScorePlaying, speedPct, selected, onLinkKind, onTransport, onExternalPlay }: Props) {
    const t = useTranslations('SongAudio');
    const [linkState, setLinkState] = useState<LinkState>('loading');
    const [link, setLink] = useState<ExerciseAudio | null>(null);

    // Two sources with the same shape: the MP3 (full tools) or a YouTube video (speed and loop).
    const filePlayer = useAudioPlayer();
    const ytHost = useRef<HTMLDivElement>(null);
    const isYouTube = link?.source === 'youtube';
    const yt = useYouTubeSource(ytHost, isYouTube ? link.video_id : null, isYouTube, onExternalPlay);
    const player: PracticePlayer = isYouTube ? yt : filePlayer;
    // Space and the letters belong to the score here: no keyboard shortcuts on the recording.
    const practice = useAudioPractice(player, { keyboard: false });
    const { track, status, playing, seek, livePosition } = player;
    const { applyState, currentState, loop, setLoop, clearLoop, resetLoops, setSpeedPct } = practice;
    // The header's BPM sets the speed: now, on every change, and over whatever a loaded file had saved.
    const speed = Math.min(SPEED_MAX, Math.max(SPEED_MIN, Math.round(speedPct)));
    const speedRef = useRef(speed);
    useEffect(() => { speedRef.current = speed; setSpeedPct(speed); }, [speed, setSpeedPct]);
    /** The YouTube link field is open (adding a video, or switching to one). */
    const [ytOpen, setYtOpen] = useState(false);
    const [ytUrl, setYtUrl] = useState('');
    /** The linked file isn't on this device (nor in the account). */
    const [missing, setMissing] = useState(false);
    const [problem, setProblem] = useState<Problem>(null);
    const [fileId, setFileId] = useState<string | null>(null);
    const [cloudId, setCloudId] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Sync with the tab: in practice one point, where bar 1 starts in the recording.
    const [points, setPoints] = useState<SyncPoint[]>([]);
    /** The loop came from a selection in the tab (clearing the selection clears it). */
    const loopFromTab = useRef(false);
    const onRange = useCallback((range: { a: number; b: number } | null) => {
        if (range) {
            loopFromTab.current = true;
            setLoop({ on: true, a: range.a, b: range.b });
            resetLoops();
        } else if (loopFromTab.current) {
            loopFromTab.current = false;
            clearLoop();
        }
    }, [setLoop, resetLoops, clearLoop]);
    // Chosen and loaded: the recording is the song's playback and the tab follows it.
    const active = selected && !!link && !!track;
    /** The sidebar's track click (handed over through the transport): the tab's beats over the recording. */
    const [clickOn, setClickOn] = useState(false);
    useSongSync({
        apiRef, isApiReady, isScoreLoaded, isScorePlaying, player, points, active, onRange,
        click: clickOn, rate: speed / 100, loopEnd: loop?.on ? loop.b : null,
    });

    // Back to the tab: the recording stops where it is (and picks up from there if chosen again).
    const { pause } = player;
    useEffect(() => { if (!selected) pause(); }, [selected, pause]);

    useEffect(() => {
        let alive = true;
        getExerciseAudio(exerciseId)
            .then(found => {
                if (!alive) return;
                setLink(found);
                setPoints(cleanPoints(found?.sync_points));
                setLinkState(found ? 'linked' : 'none');
            })
            .catch(err => {
                console.warn('[SongAudio] link', err);
                if (alive) setLinkState('none');
            });
        return () => { alive = false; };
    }, [exerciseId]);

    // The switch names the source (MP3 / YouTube): told once known, and on every change.
    const kind: SongAudioKind | undefined = linkState === 'loading' ? undefined : link?.source ?? null;
    const onLinkKindRef = useRef(onLinkKind);
    useEffect(() => { onLinkKindRef.current = onLinkKind; }, [onLinkKind]);
    useEffect(() => { if (kind !== undefined) onLinkKindRef.current?.(kind); }, [kind]);

    const loadFile = useCallback(async (file: File, saved: SavedState | undefined, cloud: CloudTrack | null) => {
        setProblem(null);
        setFileId(null);
        setCloudId(null);
        const duration = await filePlayer.load(file, file.name);
        if (duration === null) return null;
        const key = audioFileId(file);
        // A file that just arrived is remembered in this browser; one that came from it already is.
        const local = saved === undefined ? await rememberAudio(file, duration) : null;
        setMissing(false);
        setFileId(key);
        setCloudId(cloud?.id ?? null);
        applyState(saved !== undefined ? saved : cloud?.state ?? local, duration);
        setSpeedPct(speedRef.current);
        return { key, duration };
    }, [filePlayer, applyState, setSpeedPct]);

    /** Finds the linked file: this browser's copy first, then the account's. */
    const resolveLinked = useCallback(async (l: ExerciseAudio) => {
        const cloud = l.file_key ? (await listCloudTracks().catch(() => null))?.find(c => c.file_key === l.file_key) ?? null : null;
        const local = l.file_key ? await openRecentAudio(l.file_key) : null;
        if (local) { await loadFile(local.file, cloud?.state ?? local.state, cloud); return; }
        if (cloud) {
            try { await loadFile(await openCloudTrack(cloud), cloud.state, cloud); return; }
            catch (err) { console.warn('[SongAudio] open saved track', err); }
        }
        setMissing(true);
    }, [loadFile]);

    // A linked recording loads once the score is in (so the two don't compete when opening the song),
    // and only when it is what plays (no decoding a file nobody listens to).
    const triedRef = useRef(false);
    useEffect(() => {
        if (!selected || !link || link.source !== 'file' || !isScoreLoaded || triedRef.current || track) return;
        // Deferred: loading sets state, and the flag is taken only once it actually starts.
        const timer = window.setTimeout(() => {
            if (triedRef.current) return;
            triedRef.current = true;
            void resolveLinked(link);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [selected, link, isScoreLoaded, track, resolveLinked]);

    const pick = async (file: File) => {
        const loaded = await loadFile(file, undefined, null);
        if (!loaded) return;
        triedRef.current = true;
        try {
            // Relinking keeps the sync points: usually the same song, another copy of the file.
            const saved = await saveExerciseAudio(exerciseId, {
                source: 'file', file_key: loaded.key, name: file.name, duration_s: loaded.duration, video_id: null,
            });
            setLink(saved);
            setPoints(cleanPoints(saved.sync_points));
            setLinkState('linked');
        } catch (err) {
            setProblem(err instanceof ExerciseAudioError ? err.reason : 'failed');
        }
    };

    const addYouTube = async () => {
        const videoId = getYoutubeId(ytUrl.trim()) ?? (/^[\w-]{11}$/.test(ytUrl.trim()) ? ytUrl.trim() : null);
        if (!videoId) { setProblem('badLink'); return; }
        setProblem(null);
        try {
            filePlayer.pause();
            // Keeps the sync points if the same song had another source; the title comes once the video loads.
            const saved = await saveExerciseAudio(exerciseId, {
                source: 'youtube', file_key: null, name: null, duration_s: null, video_id: videoId,
            });
            // A video can't change the pitch.
            practice.setSemitones(0);
            practice.setCents(0);
            setLink(saved);
            setPoints(cleanPoints(saved.sync_points));
            setLinkState('linked');
            setMissing(false);
            setYtOpen(false);
            setYtUrl('');
        } catch (err) {
            setProblem(err instanceof ExerciseAudioError ? err.reason : 'failed');
        }
    };

    // A video's title and length, saved with the link once the player knows them.
    const ytName = isYouTube ? yt.track?.name ?? null : null;
    const ytDuration = isYouTube ? yt.track?.duration ?? 0 : 0;
    useEffect(() => {
        if (!link || link.source !== 'youtube' || !ytName || ytName === 'YouTube' || link.name) return;
        saveExerciseAudio(exerciseId, {
            source: 'youtube', file_key: null, name: ytName, duration_s: ytDuration || null, video_id: link.video_id,
        }).then(setLink).catch(err => console.warn('[SongAudio] video title', err));
    }, [exerciseId, link, ytName, ytDuration]);

    const unlink = async () => {
        if (!link || !window.confirm(t('removeConfirm'))) return;
        try {
            await removeExerciseAudio(link.id);
            player.pause();
            setLink(null);
            setPoints([]);
            setMissing(false);
            setLinkState('none');
        } catch (err) {
            console.warn('[SongAudio] unlink', err);
            setProblem('failed');
        }
    };

    const info = useToolInfo('song-audio');
    const start = startOf(points);
    /** "Synced ✓" for a moment after Sync here, so the press is seen to have done something. */
    const [synced, setSynced] = useState(false);
    const syncedTimer = useRef<number | null>(null);
    const flashSynced = () => {
        setSynced(true);
        if (syncedTimer.current) window.clearTimeout(syncedTimer.current);
        syncedTimer.current = window.setTimeout(() => setSynced(false), 1500);
    };
    useEffect(() => () => { if (syncedTimer.current) window.clearTimeout(syncedTimer.current); }, []);
    const setStart = (time: number) => {
        if (!link) return;
        const next = withStart(Math.min(track?.duration ?? time, time));
        setPoints(next);
        updateSyncPoints(link.id, next).catch(err => console.warn('[SongAudio] start', err));
    };

    // The sidebar's Play / Stop / Loop act on the recording while it is loaded.
    // Only stable callbacks here, never `player` itself: both sources return a new object on every
    // render, and handing the parent a new transport each time re-renders it forever.
    const { togglePlay } = practice;
    const duration = track?.duration ?? 0;
    useEffect(() => {
        if (!active) { onTransport(null); return; }
        onTransport({
            playing,
            looping: !!loop?.on,
            // Pausing a loop, or bars selected in the tab (loop on or off), goes back to its start:
            // the next Play repeats the passage from the top.
            toggle: () => {
                if (playing && loop && (loop.on || loopFromTab.current)) { pause(); seek(loop.a); return; }
                togglePlay();
            },
            stop: () => { pause(); seek(loop?.on ? loop.a : Math.max(0, start)); },
            // No selection in the tab: the loop is the whole recording.
            toggleLoop: () => {
                if (loop) setLoop({ ...loop, on: !loop.on });
                else setLoop({ on: true, a: 0, b: duration });
                resetLoops();
            },
            setClick: setClickOn,
        });
    }, [active, playing, loop, togglePlay, pause, seek, start, duration, setLoop, resetLoops, onTransport]);
    useEffect(() => () => onTransport(null), [onTransport]);

    // Remember the practice state of the file in this browser, and in the account if it is saved there.
    useEffect(() => {
        if (!fileId || !track) return;
        const timer = window.setTimeout(() => {
            const state = currentState();
            void saveAudioState(fileId, state);
            if (cloudId) updateCloudState(cloudId, state).catch(err => console.warn('[SongAudio] cloud sync', err));
        }, 800);
        return () => window.clearTimeout(timer);
    }, [fileId, cloudId, track, currentState, playing]);

    const playerProblem: Problem = isYouTube ? null
        : filePlayer.error === 'tooLong' ? 'tooLong'
        : filePlayer.error === 'unsupported' ? 'unsupported' : filePlayer.error ? 'decode' : null;
    const shown = problem ?? playerProblem;
    const problemText = shown === 'migration' ? t('errors.migration')
        : shown === 'tooLong' ? t('errors.tooLong', { minutes: MAX_DURATION_S / 60 })
        : shown === 'unsupported' ? t('errors.unsupported')
        : shown === 'decode' ? t('errors.decode')
        : shown === 'badLink' ? t('errors.badLink')
        : shown ? t('errors.failed') : null;

    if (linkState === 'loading') return null;

    const input = (
        <input ref={inputRef} type="file" accept={ACCEPT} hidden
            onChange={e => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ''; }} />
    );
    const choose = () => inputRef.current?.click();
    const closeMenu = (el: HTMLElement) => { const d = el.closest('details'); if (d) d.open = false; };
    const { semitones, setSemitones } = practice;
    const ytField = (
        <form className={styles.ytForm} onSubmit={e => { e.preventDefault(); void addYouTube(); }}>
            <input type="url" inputMode="url" className={styles.ytInput} value={ytUrl} autoFocus
                placeholder={t('youtube.placeholder')} aria-label={t('youtube.label')}
                onChange={e => { setYtUrl(e.target.value); if (problem === 'badLink') setProblem(null); }} />
            <div className={styles.ytActions}>
                <button type="submit" className={styles.ytAdd} disabled={!ytUrl.trim()}>{t('youtube.add')}</button>
                <button type="button" className={styles.ytCancel} onClick={() => { setYtOpen(false); setYtUrl(''); setProblem(null); }}>{t('youtube.cancel')}</button>
            </div>
        </form>
    );

    return (
        <div className={styles.root} hidden={!selected}>
            {input}

            {!link ? (<>
                <div className={styles.addRow}>
                    <button type="button" className={styles.add} onClick={choose} disabled={status === 'loading'}>
                        <span aria-hidden="true">＋</span> {status === 'loading' ? t('loading') : t('addFile')}
                    </button>
                    <button type="button" className={cx(styles.add, ytOpen && styles.addOn)} onClick={() => setYtOpen(o => !o)} aria-expanded={ytOpen}>
                        <span aria-hidden="true">▶</span> {t('addYouTube')}
                    </button>
                </div>
                {ytOpen ? ytField : <p className={styles.hint}>{t('addHint')}</p>}
            </>) : (
                <div className={styles.card}>
                    <div className={styles.head}>
                        <span className={styles.name} title={link.name ?? ''}>{isYouTube ? '▶' : '♪'} {link.name ?? track?.name ?? 'YouTube'}</span>
                        {track && <ToolInfoButton state={info} />}
                        <details className={styles.menu}>
                            <summary className={styles.menuBtn} aria-label={t('more')} title={t('more')}>⋯</summary>
                            <div className={styles.menuList}>
                                <button type="button" onClick={e => { closeMenu(e.currentTarget); choose(); }}>{isYouTube ? t('useFile') : t('change')}</button>
                                <button type="button" onClick={e => { closeMenu(e.currentTarget); setYtOpen(true); }}>{isYouTube ? t('changeYouTube') : t('useYouTube')}</button>
                                <button type="button" onClick={e => { closeMenu(e.currentTarget); void unlink(); }}>{t('remove')}</button>
                            </div>
                        </details>
                    </div>

                    {ytOpen && ytField}
                    {/* The video must stay visible while it plays (YouTube's terms): at least 200 px high. */}
                    {isYouTube && <div ref={ytHost} className={styles.video} />}

                    {isYouTube && yt.unavailable ? (
                        <p className={styles.error} role="alert">{t('errors.youtube')}</p>
                    ) : missing && !track ? (<>
                        <p className={styles.hint}>{t('missing')}</p>
                        <button type="button" className={styles.add} onClick={choose}>{t('reselect')}</button>
                    </>) : !track ? (
                        <p className={styles.hint}>{t('loading')}</p>
                    ) : (<>
                        {/* How it plays (the sidebar's Play, the tab follows, clicks jump): first visit, then behind ⓘ. */}
                        <ToolInfoPanel state={info} compact><p>{t('drives')}</p><p>{t('syncInfo')}</p></ToolInfoPanel>
                        {/* Information only: the speed is the header's BPM against the tab's tempo (100 % = as recorded). */}
                        <div className={styles.row} title={t('speedTitle')}>
                            <span className={styles.label}>{t('speed')}</span>
                            <span className={cx(styles.speedValue, speed !== 100 && styles.speedChanged)}>{speed} %</span>
                            {speed === 100 && <span className={styles.speedTag}>{t('speedOriginal')}</span>}
                        </div>
                        <div className={styles.row} title={t('startTitle')}>
                            <span className={styles.label}>{t('start')}</span>
                            <span className={styles.startValue}>{start < 0 ? `−${clock(-start)}` : clock(start)}</span>
                            <div className={styles.stepper}>
                                <button type="button" aria-label={t('startEarlier')} disabled={start <= MIN_START} onClick={() => setStart(start - 0.1)}>−</button>
                                <button type="button" aria-label={t('startLater')} onClick={() => setStart(start + 0.1)}>+</button>
                            </div>
                        </div>
                        <button type="button" className={cx(styles.sync, synced && styles.syncDone)} title={t('startHereTitle')}
                            onClick={() => { setStart(livePosition()); flashSynced(); }}>
                            {synced ? `${t('synced')} ✓` : (<>
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8" /><path d="M18.5 2v3.8h-3.8M5.5 22v-3.8h3.8" />
                                </svg>
                                {t('startHere')}
                            </>)}
                        </button>

                        {/* A video's pitch can't be changed: the row is only there with an MP3. */}
                        {!isYouTube && (
                            <div className={styles.row}>
                                <span className={styles.label}>{t('pitch')}</span>
                                <div className={styles.stepper}>
                                    <button type="button" aria-label={t('pitchDown')} disabled={semitones <= -SEMITONES} onClick={() => setSemitones(s => s - 1)}>−</button>
                                    <button type="button" className={styles.stepValue} onClick={() => setSemitones(0)} title={t('reset')}>
                                        {semitones > 0 ? `+${semitones}` : semitones}
                                    </button>
                                    <button type="button" aria-label={t('pitchUp')} disabled={semitones >= SEMITONES} onClick={() => setSemitones(s => s + 1)}>+</button>
                                </div>
                            </div>
                        )}
                        <div className={styles.row}>
                            <span className={styles.label}>{t('volume')}</span>
                            <input type="range" className={sb['sb-vol-slider']} min={0} max={1} step={0.01} value={player.volume}
                                onChange={e => player.setVolume(Number(e.target.value))} aria-label={t('volume')} />
                        </div>
                    </>)}
                </div>
            )}

            {problemText && <p className={styles.error} role="alert">{problemText}</p>}

        </div>
    );
}
