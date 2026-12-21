import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { AlphaTabApi } from '@coderline/alphatab';
import type { PracticePlayer } from '@/hooks/useAudioPlayer';
import type { SyncPoint } from '@/lib/exerciseAudio';
import { audioToTab, beatGrid, buildTimeline, msAtTick, tabToAudio, tickAtMs, type Anchor, type TabTimeline } from '@/lib/songSync';
import { emitFollowedBeats, onScoreJump, setScoreFollowing } from '@/lib/scoreFollow';
import { scrollToBar } from '@/lib/scoreRhythm';
import { scheduleClick } from '@/hooks/useMetronome';

/** The cursor follows the recording this often (ms). */
const FOLLOW_EVERY_MS = 60;

// The track click over the recording: scheduled ahead on an AudioContext clock tied to the
// recording's position (the "two clocks" pattern of the header metronome).
/** How often the next clicks are scheduled (ms). */
const CLICK_EVERY_MS = 25;
/** How far ahead clicks are scheduled (s of real time). */
const CLICK_AHEAD_S = 0.12;
/** The position read is this far (s) from the click clock's: a seek, a loop or a stall; the clock starts over there. */
const CLICK_RESYNC_S = 0.08;
/** Share of a smaller difference taken on each new reading (smooths YouTube's coarse position). */
const CLICK_SMOOTH = 0.1;
/** A beat this late (s) still clicks, at once: the downbeat right where Play starts. */
const CLICK_LATE_S = 0.04;
/** No new position for this long (s): the recording is stalled (buffering), nothing is scheduled. */
const CLICK_STALL_S = 0.4;
/** Two clicks never closer than this (s): a clock that starts over doesn't repeat one. */
const CLICK_MIN_GAP_S = 0.06;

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
    /** The sidebar's track click: on, it clicks the tab's beats over the recording. */
    setClick: (on: boolean) => void;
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
    /** The track click plays over the recording, on the tab's beats. */
    click?: boolean;
    /** Speed the recording plays at (1 = as recorded): the click's clock runs at it. */
    rate?: number;
    /** Where the loop goes back (s of the recording), while it is on: no click on or past it. */
    loopEnd?: number | null;
}

/**
 * Makes the recording the song's playback (Songsterr-like): while it plays the tab cursor follows
 * it, clicking a beat takes the recording there, selecting bars loops them, and alphaTab's synth
 * stays silent (only its cursor is driven, through `tickPosition`). The mapping uses the tab's own
 * tempo map (lib/songSync.ts) and the start point.
 */
export function useSongSync({ apiRef, isApiReady, isScoreLoaded, isScorePlaying, player, points, active, onRange, click = false, rate = 1, loopEnd = null }: Options) {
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

    // The track click over the recording: the tab's beats (its tempo map, through the sync points) as
    // seconds of the recording, clicked as the recording reaches them.
    const rateRef = useRef(rate);
    const loopEndRef = useRef(loopEnd);
    useEffect(() => { rateRef.current = rate; loopEndRef.current = loopEnd; }, [rate, loopEnd]);
    const clickCtxRef = useRef<AudioContext | null>(null);
    useEffect(() => () => { clickCtxRef.current?.close().catch(() => { /* already closed */ }); }, []);
    useEffect(() => {
        if (!on || !playing || !click) return;
        const api = apiRef.current;
        const tl = timeline();
        const lookups = api?.tickCache?.masterBars;
        if (!api || !tl || !lookups) return;
        const marks = anchors();
        // A negative start: the beats before the recording begins have no second to sound at.
        const firstMs = audioToTab(marks, 0);
        const beats = beatGrid(tl, lookups.map(b => ({
            start: b.start, end: b.end,
            numerator: b.masterBar.timeSignatureNumerator, denominator: b.masterBar.timeSignatureDenominator,
        }))).filter(b => b.ms >= firstMs - 1).map(b => ({ time: tabToAudio(marks, b.ms), accent: b.accent }));
        if (beats.length === 0) return;

        const ctx = clickCtxRef.current ?? new AudioContext();
        clickCtxRef.current = ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => { /* resumes on the next gesture */ });
        const out = ctx.createGain();
        out.connect(ctx.destination);

        /** First beat at or after `time` (s of the recording). */
        const firstFrom = (time: number) => {
            let lo = 0;
            let hi = beats.length;
            while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (beats[mid].time < time) lo = mid + 1; else hi = mid;
            }
            return lo;
        };
        /** The recording's position on the AudioContext clock: `pos` at `at`. Null until it moves. */
        let clock: { pos: number; at: number } | null = null;
        let next = 0;
        let lastRead = livePosition();
        let lastReadAt = ctx.currentTime;
        let lastClick = -Infinity;

        const tick = () => {
            const now = ctx.currentTime;
            const r = rateRef.current > 0 ? rateRef.current : 1;
            const read = livePosition();
            if (read !== lastRead) {
                // A new reading: it starts the clock, sets it again after a jump, or nudges it.
                lastRead = read;
                lastReadAt = now;
                const predicted = clock ? clock.pos + (now - clock.at) * r : null;
                if (predicted === null || Math.abs(read - predicted) > CLICK_RESYNC_S) {
                    clock = { pos: read, at: now };
                    next = firstFrom(read - CLICK_LATE_S * r);
                } else {
                    clock = { pos: predicted + (read - predicted) * CLICK_SMOOTH, at: now };
                }
            } else if (now - lastReadAt > CLICK_STALL_S) {
                clock = null;
            }
            if (!clock) return;
            const pos = clock.pos + (now - clock.at) * r;
            const horizon = pos + CLICK_AHEAD_S * r;
            const end = loopEndRef.current;
            while (next < beats.length && beats[next].time < horizon) {
                const beat = beats[next++];
                if (end !== null && beat.time >= end - 0.01) continue;
                const when = now + (beat.time - pos) / r;
                if (when < now - CLICK_LATE_S || when < lastClick + CLICK_MIN_GAP_S) continue;
                lastClick = Math.max(now, when);
                scheduleClick(ctx, out, beat.accent ? 'accent' : 'beat', lastClick);
            }
        };
        tick();
        const id = window.setInterval(tick, CLICK_EVERY_MS);
        return () => {
            window.clearInterval(id);
            // Clicks already scheduled are silenced along with their output.
            try { out.disconnect(); } catch { /* already gone */ }
        };
    }, [on, playing, click, apiRef, timeline, anchors, livePosition, points]);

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
