"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useSounding } from '@/hooks/useSounding';
import { DEFAULT_PARAMS, type PracticePlayer } from '@/hooks/useAudioPlayer';
import { loadApi, type YTPlayer } from '@/hooks/useYouTubePlayer';
import type { StretchParams } from '@/lib/stretchWorklet';

const ENDED = 0;
const PLAYING = 1;
const BUFFERING = 3;
/** Never played yet, or cued: a seekTo() in these states starts the video (YouTube's IFrame API). */
const UNSTARTED = -1;
const CUED = 5;
/** How often the loop end is checked while playing (ms). */
const LOOP_CHECK_MS = 30;
/** How often the coarse position (time readout, scrubber) is refreshed (ms). */
const POSITION_MS = 200;

/**
 * A YouTube video as a practice source, with the same shape as the file player (PracticePlayer)
 * so the speed, loop and tab sync work on it. What the IFrame API allows: speed through the
 * player's own rates (it keeps the pitch), loop by seeking back when the end is passed (less
 * precise than the file player), volume. No pitch, channels or waveform: the audio of an
 * embedded video can't be reached. The video is shown in `host` (it must stay visible).
 */
export function useYouTubeSource(
    host: RefObject<HTMLDivElement | null>, videoId: string | null, active: boolean,
    /**
     * YouTube's own play (on the video) was pressed. It is undone at once (paused, back where it
     * was) and handed to the app, whose Play brings the count-in and the rest: everything plays
     * from the app's controls, and the video's button still works.
     */
    onExternalPlay?: () => void,
): PracticePlayer & {
    /** The video can't be played here (removed, private, embedding disabled). */
    unavailable: boolean;
} {
    const onExternalPlayRef = useRef(onExternalPlay);
    useEffect(() => { onExternalPlayRef.current = onExternalPlay; }, [onExternalPlay]);
    /** The app asked it to play (play(), the loop's gap ending): the next "playing" is ours. */
    const expectPlayRef = useRef(false);
    /** Playing as far as the app knows: a start while this is false and none expected is YouTube's own. */
    const playingRef = useRef(false);
    /** Where it was while stopped: an intercepted start goes back here. */
    const restAtRef = useRef(0);
    /** Muted by an intercepted start: the app's next play unmutes it. */
    const mutedRef = useRef(false);
    /**
     * The app sought a video that was never started: YouTube starts it by itself. That start is
     * undone like a press on the video's play, but it isn't one, so it isn't handed to the app.
     */
    const seekStartRef = useRef(false);
    const playerRef = useRef<YTPlayer | null>(null);
    const [readyFor, setReadyFor] = useState<string | null>(null);
    const [errorFor, setErrorFor] = useState<string | null>(null);
    const [track, setTrack] = useState<{ name: string; duration: number } | null>(null);
    const [playing, setPlaying] = useState(false);
    useSounding(playing);
    const [position, setPosition] = useState(0);
    const [volume, setVolumeState] = useState(0.9);
    const paramsRef = useRef<StretchParams>(DEFAULT_PARAMS);
    const volumeRef = useRef(volume);
    const loopListeners = useRef(new Set<(count: number) => void>());
    const loopCount = useRef(0);
    const gapTimer = useRef<number | null>(null);

    useEffect(() => {
        const container = host.current;
        if (!active || !videoId || !container) return;
        let cancelled = false;
        let created: YTPlayer | null = null;
        loadApi().then(YT => {
            if (cancelled) return;
            const el = document.createElement('div');
            container.appendChild(el);
            created = new YT.Player(el, {
                videoId,
                width: '100%',
                height: '100%',
                playerVars: { autoplay: 0, rel: 0, playsinline: 1, modestbranding: 1 },
                events: {
                    onReady: () => {
                        if (cancelled || !created) return;
                        playerRef.current = created;
                        created.setVolume(Math.round(volumeRef.current * 100));
                        created.setPlaybackRate(paramsRef.current.tempo);
                        setTrack({ name: created.getVideoData?.().title || 'YouTube', duration: created.getDuration() || 0 });
                        setReadyFor(videoId);
                    },
                    onStateChange: (e: { data: number }) => {
                        if (cancelled || !created) return;
                        const starting = e.data === PLAYING || e.data === BUFFERING;
                        if (starting && !playingRef.current && !expectPlayRef.current) {
                            // YouTube's own play: silenced from its first sign (it usually buffers first),
                            // so the moment it plays before being stopped isn't heard; the app's play
                            // brings the sound back. Undone once it actually plays (buffering alone also
                            // comes with a seek while paused), then the app's Play takes over.
                            created.mute();
                            mutedRef.current = true;
                            if (e.data === PLAYING) {
                                created.pauseVideo();
                                created.seekTo(restAtRef.current, true);
                                if (seekStartRef.current) seekStartRef.current = false;
                                else onExternalPlayRef.current?.();
                            }
                            return;
                        }
                        if (e.data === PLAYING) expectPlayRef.current = false;
                        if (!starting) { try { restAtRef.current = created.getCurrentTime(); } catch { /* not ready */ } }
                        playingRef.current = starting;
                        setPlaying(starting);
                        // Some videos only know their length once they start.
                        const d = created?.getDuration() ?? 0;
                        if (d > 0) setTrack(prev => (prev && prev.duration !== d ? { ...prev, duration: d } : prev));
                        if (e.data === ENDED) setPosition(d);
                    },
                    onError: () => { if (!cancelled) setErrorFor(videoId); },
                },
            });
        });
        return () => {
            cancelled = true;
            if (gapTimer.current !== null) window.clearTimeout(gapTimer.current);
            try { created?.destroy(); } catch { /* already gone */ }
            playerRef.current = null;
            container.replaceChildren();
        };
    }, [host, videoId, active]);

    const livePosition = useCallback(() => {
        const p = playerRef.current;
        try { return p ? p.getCurrentTime() : 0; } catch { return 0; }
    }, []);

    const seek = useCallback((pos: number) => {
        const p = playerRef.current;
        if (!p) return;
        const d = p.getDuration() || pos;
        const at = Math.min(d, Math.max(0, pos));
        if (!playingRef.current) {
            let state = UNSTARTED;
            try { state = p.getPlayerState(); } catch { /* not ready */ }
            if (state === UNSTARTED || state === CUED) seekStartRef.current = true;
        }
        p.seekTo(at, true);
        if (!playingRef.current) restAtRef.current = at;
        setPosition(at);
    }, []);

    // While playing: the coarse position, and the loop (back to A once B is passed, after the gap).
    useEffect(() => {
        if (!playing) return;
        let lastPos = 0;
        const id = window.setInterval(() => {
            const p = playerRef.current;
            if (!p || gapTimer.current !== null) return;
            const now = p.getCurrentTime();
            const { loop, gap } = paramsRef.current;
            if (loop.on && loop.b > loop.a && now >= loop.b) {
                const count = ++loopCount.current;
                loopListeners.current.forEach(fn => fn(count));
                if (gap > 0) {
                    p.pauseVideo();
                    gapTimer.current = window.setTimeout(() => {
                        gapTimer.current = null;
                        p.seekTo(loop.a, true);
                        expectPlayRef.current = true;
                        p.playVideo();
                    }, gap * 1000);
                } else {
                    p.seekTo(loop.a, true);
                }
                setPosition(loop.a);
                return;
            }
            const t = performance.now();
            if (t - lastPos >= POSITION_MS) { lastPos = t; setPosition(now); }
        }, LOOP_CHECK_MS);
        return () => window.clearInterval(id);
    }, [playing]);

    const setParams = useCallback((params: StretchParams) => {
        const prev = paramsRef.current;
        paramsRef.current = params;
        if (params.tempo !== prev.tempo) playerRef.current?.setPlaybackRate(params.tempo);
        if (params.loop.a !== prev.loop.a || params.loop.b !== prev.loop.b || params.loop.on !== prev.loop.on) loopCount.current = 0;
    }, []);

    const setVolume = useCallback((v: number) => {
        volumeRef.current = v;
        setVolumeState(v);
        playerRef.current?.setVolume(Math.round(v * 100));
    }, []);

    const play = useCallback(() => {
        const p = playerRef.current;
        if (!p) return;
        // Outside the loop: start it from A.
        const { loop } = paramsRef.current;
        const now = p.getCurrentTime();
        if (loop.on && (now < loop.a || now >= loop.b)) p.seekTo(loop.a, true);
        expectPlayRef.current = true;
        seekStartRef.current = false;
        if (mutedRef.current) { p.unMute(); mutedRef.current = false; }
        p.playVideo();
    }, []);

    const pause = useCallback(() => {
        expectPlayRef.current = false;
        if (gapTimer.current !== null) { window.clearTimeout(gapTimer.current); gapTimer.current = null; }
        playerRef.current?.pauseVideo();
    }, []);

    const onLoop = useCallback((fn: (count: number) => void) => {
        loopListeners.current.add(fn);
        return () => { loopListeners.current.delete(fn); };
    }, []);

    const current = !!videoId && readyFor === videoId;
    const unavailable = !!videoId && errorFor === videoId;
    const status: PracticePlayer['status'] = !active || !videoId ? 'empty'
        : unavailable ? 'error' : current ? 'ready' : 'loading';

    return {
        status, unavailable,
        track: current ? track : null,
        playing: current && playing,
        position: current ? position : 0,
        volume, setParams, setVolume, play, pause, seek, livePosition, onLoop,
    };
}
