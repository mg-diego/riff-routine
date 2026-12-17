import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { AlphaTabApi } from '@coderline/alphatab';
import type { PracticePlayer } from '@/hooks/useAudioPlayer';
import type { SyncPoint } from '@/lib/exerciseAudio';
import { audioToTab, buildTimeline, msAtTick, tabToAudio, tickAtMs, type Anchor, type TabTimeline } from '@/lib/songSync';
import { emitFollowedBeats, onScoreJump, setScoreFollowing } from '@/lib/scoreFollow';
import { scrollToBar } from '@/lib/scoreRhythm';

/** The cursor follows the recording this often (ms). */
const FOLLOW_EVERY_MS = 60;

/**
 * The sidebar's transport, when the song's recording drives it: Play, Stop and Loop act on the
 * recording instead of alphaTab's synth (components/player/SidebarControls.tsx).
 */
export interface AudioTransport {
    playing: boolean;
    looping: boolean;
    toggle: () => void;
    stop: () => void;
    toggleLoop: () => void;
}

interface Options {
    apiRef: RefObject<AlphaTabApi | null>;
    isApiReady: boolean;
    isScoreLoaded: boolean;
    isScorePlaying: boolean;
    player: PracticePlayer;
    points: SyncPoint[];
    /** The recording is loaded: it is the song's playback, the tab only shows where it is. */
    active: boolean;
    /** Bars selected in the tab, as seconds of the recording (null = selection cleared). */
    onRange?: (range: { a: number; b: number } | null) => void;
}

/**
 * Makes the recording the song's playback (Songsterr-like): while it plays the tab cursor follows
 * it, clicking a beat takes the recording there, selecting bars loops them, and alphaTab's synth
 * stays silent (only its cursor is driven, through `tickPosition`). The mapping uses the tab's own
 * tempo map (lib/songSync.ts) and the start point.
 */
export function useSongSync({ apiRef, isApiReady, isScoreLoaded, isScorePlaying, player, points, active, onRange }: Options) {
    const { playing, position, livePosition, seek } = player;
    const on = active && isApiReady && isScoreLoaded;

    const timelineRef = useRef<{ source: unknown; timeline: TabTimeline | null }>({ source: null, timeline: null });
    /** The tab's clock, rebuilt when alphaTab builds a new tick lookup (new score, new MIDI). */
    const timeline = useCallback((): TabTimeline | null => {
        const api = apiRef.current;
        const cache = api?.tickCache;
        if (!api || !cache) return null;
        if (timelineRef.current.source !== cache) {
            timelineRef.current = { source: cache, timeline: buildTimeline(cache.masterBars, api.score?.tempo ?? 120) };
        }
        return timelineRef.current.timeline;
    }, [apiRef]);

    const pointsRef = useRef(points);
    useEffect(() => { pointsRef.current = points; }, [points]);
    /** The sync points on both clocks. */
    const anchors = useCallback((): Anchor[] => {
        const api = apiRef.current;
        const tl = timeline();
        const bars = api?.score?.masterBars;
        if (!api?.tickCache || !tl || !bars) return [];
        return pointsRef.current
            .filter(p => p.bar <= bars.length)
            .map(p => ({ ms: msAtTick(tl, api.tickCache!.getMasterBarStart(bars[p.bar - 1])), time: p.time }))
            .sort((a, b) => a.ms - b.ms);
    }, [apiRef, timeline]);

    const onRangeRef = useRef(onRange);
    useEffect(() => { onRangeRef.current = onRange; }, [onRange]);
    const lastTick = useRef(-1);
    const lastBar = useRef(-1);

    /**
     * Puts the tab cursor where the recording is at `time`, and tells what sounds there (the neck
     * reads it: alphaTab doesn't report active beats while its own player is paused).
     */
    const showAt = useCallback((time: number, sounding: boolean) => {
        const api = apiRef.current;
        const tl = timeline();
        if (!api || !tl || !api.isReadyForPlayback) return;
        const { tick, bar } = tickAtMs(tl, audioToTab(anchors(), time));
        if (tick === lastTick.current) return;
        lastTick.current = tick;
        try {
            api.tickPosition = tick;
            if (bar !== lastBar.current) {
                lastBar.current = bar;
                // To the new bar itself: scrollToCursor would still see the cursor where it was.
                const masterBar = api.tickCache?.masterBars[bar]?.masterBar.index;
                if (masterBar !== undefined) scrollToBar(api, masterBar);
            }
            const found = api.tickCache?.findBeat(new Set(api.tracks.map(t => t.index)), tick);
            if (found) emitFollowedBeats({ beats: found.beatLookup.highlightedBeats.map(h => h.beat), playing: sounding });
        } catch { /* api destroyed or player not ready */ }
    }, [apiRef, timeline, anchors]);

    // The recording drives the cursor: alphaTab's seeks are this loop's, not the player jumping.
    useEffect(() => {
        if (!on) return;
        setScoreFollowing(true);
        return () => setScoreFollowing(false);
    }, [on]);

    // While the recording plays, the cursor follows it.
    useEffect(() => {
        if (!on || !playing) return;
        let raf = 0;
        let last = 0;
        const frame = (now: number) => {
            if (now - last >= FOLLOW_EVERY_MS) { last = now; showAt(livePosition(), true); }
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(raf);
    }, [on, playing, livePosition, showAt]);

    // Paused, sought or a new start: the cursor shows where the recording stands.
    useEffect(() => {
        if (on && !playing) showAt(position, false);
    }, [on, playing, position, showAt, points]);

    // alphaTab's synth never sounds over the recording (a take or anything else that starts it).
    useEffect(() => {
        if (on && isScorePlaying) { try { apiRef.current?.pause(); } catch { /* not playing */ } }
    }, [on, isScorePlaying, apiRef]);

    // Clicking a beat (or a section chip) takes the recording there.
    useEffect(() => {
        const api = apiRef.current;
        if (!api || !isApiReady || !on) return;
        const onClick = (beat: Parameters<NonNullable<AlphaTabApi['tickCache']>['getBeatStart']>[0]) => {
            const tl = timeline();
            const cache = api.tickCache;
            if (!tl || !cache) return;
            seek(tabToAudio(anchors(), msAtTick(tl, cache.getBeatStart(beat))));
        };
        api.beatMouseDown.on(onClick);
        // A section chip sends the cursor there too.
        const offJump = onScoreJump(tick => {
            const tl = timeline();
            if (tl) seek(tabToAudio(anchors(), msAtTick(tl, tick)));
        });
        return () => {
            offJump();
            try { api.beatMouseDown.off(onClick); } catch { /* api destroyed */ }
        };
    }, [apiRef, isApiReady, on, timeline, anchors, seek]);

    // Selecting bars in the tab loops that passage of the recording.
    useEffect(() => {
        const api = apiRef.current;
        if (!api || !isApiReady || !on) return;
        const onSelect = (e: { playbackRange: { startTick: number; endTick: number } | null }) => {
            const cb = onRangeRef.current;
            const tl = timeline();
            if (!cb || !tl) return;
            if (!e.playbackRange) { cb(null); return; }
            const a = tabToAudio(anchors(), msAtTick(tl, e.playbackRange.startTick));
            const b = tabToAudio(anchors(), msAtTick(tl, e.playbackRange.endTick));
            if (b - a <= 0.1) return;
            cb({ a, b });
            // The recording goes to the start of the passage. A drag is already there (its first
            // beat's click), but a Shift+click left it on the clicked beat, at the end.
            seek(a);
        };
        api.playbackRangeChanged.on(onSelect);
        return () => { try { api.playbackRangeChanged.off(onSelect); } catch { /* api destroyed */ } };
    }, [apiRef, isApiReady, on, timeline, anchors, seek]);
}
