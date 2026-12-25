import { useCallback, useEffect, useRef, useState } from 'react';
import { useSounding } from '@/hooks/useSounding';
import { scheduleClick } from '@/hooks/useMetronome';
import { PREROLL_S, takeBuffer, takeTimeline, type Take } from '@/lib/take';

/** Clicks are queued this far ahead, every TICK_MS (like the metronome). */
const AHEAD_S = 0.2;
const TICK_MS = 25;
/** Level of the clicks next to the normalised guitar. */
const CLICK_GAIN = 0.9;
const START_DELAY_S = 0.08;

interface Playing {
    stop: () => void;
}

/**
 * Plays a metronome pass back: the recorded take with the clicks it was played to,
 * lined up with the calibrated latency. One playback at a time.
 */
export function useTakePlayer(getAudioContext: () => AudioContext) {
    const [playing, setPlaying] = useState(false);
    useSounding(playing);
    /** Seconds into the take (whole seconds: the readout doesn't need more, and the bar re-renders less). */
    const [position, setPosition] = useState(0);
    const [withClick, setWithClick] = useState(true);
    const withClickRef = useRef(withClick);
    const currentRef = useRef<Playing | null>(null);
    const clickBusRef = useRef<GainNode | null>(null);
    const bufferRef = useRef<{ id: number; ctx: BaseAudioContext; buffer: AudioBuffer } | null>(null);

    const stop = useCallback(() => {
        currentRef.current?.stop();
        currentRef.current = null;
    }, []);

    /** From `at` (AudioContext time of the pass, e.g. a note), PREROLL_S before it; else from the start. */
    const play = useCallback((take: Take, latencyMs: number | null, at?: number) => {
        stop();
        const ctx = getAudioContext();
        void ctx.resume();
        const { origin, audioAt, duration } = takeTimeline(take, (latencyMs ?? 0) / 1000);
        const from = at === undefined ? 0 : Math.max(0, Math.min(duration - 0.5, at - origin - PREROLL_S));

        let cached = bufferRef.current;
        if (!cached || cached.id !== take.id || cached.ctx !== ctx) {
            cached = { id: take.id, ctx, buffer: takeBuffer(ctx, take) };
            bufferRef.current = cached;
        }

        const out = ctx.createGain();
        out.connect(ctx.destination);
        const guitar = ctx.createGain();
        guitar.gain.value = take.gain;
        guitar.connect(out);
        const clicks = ctx.createGain();
        clicks.gain.value = withClickRef.current ? CLICK_GAIN : 0;
        clicks.connect(out);
        clickBusRef.current = clicks;

        // Timeline second p sounds at t0 + (p - from).
        const t0 = ctx.currentTime + START_DELAY_S;
        const src = ctx.createBufferSource();
        src.buffer = cached.buffer;
        src.connect(guitar);
        const offset = from - audioAt;
        if (offset >= 0) {
            if (offset < cached.buffer.duration) src.start(t0, offset);
        } else {
            src.start(t0 - offset);
        }

        let next = take.clicks.findIndex(c => c.time - origin >= from);
        if (next < 0) next = take.clicks.length;
        const end = t0 + (duration - from);
        let raf = 0;
        let shown = -1;

        const tick = () => {
            const horizon = ctx.currentTime + AHEAD_S;
            while (next < take.clicks.length) {
                const c = take.clicks[next];
                const when = t0 + (c.time - origin - from);
                if (when > horizon) break;
                if (when >= ctx.currentTime) scheduleClick(ctx, clicks, c.kind, when);
                next++;
            }
            if (ctx.currentTime >= end + 0.1) finish();
        };
        const draw = () => {
            const heard = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
            const pos = Math.floor(Math.max(0, from + heard - t0));
            if (pos !== shown) { shown = pos; setPosition(pos); }
            raf = requestAnimationFrame(draw);
        };

        let timer = 0;
        const finish = () => {
            if (currentRef.current !== playback) return;
            window.clearInterval(timer);
            cancelAnimationFrame(raf);
            try { src.stop(); } catch { /* never started (offset past the end) */ }
            try { out.disconnect(); } catch { /* context closed */ }
            clickBusRef.current = null;
            currentRef.current = null;
            setPlaying(false);
        };
        const playback: Playing = { stop: finish };
        currentRef.current = playback;
        timer = window.setInterval(tick, TICK_MS);
        tick();
        raf = requestAnimationFrame(draw);
        setPosition(Math.floor(from));
        setPlaying(true);
    }, [getAudioContext, stop]);

    const toggleClick = useCallback(() => {
        const next = !withClickRef.current;
        withClickRef.current = next;
        setWithClick(next);
        const bus = clickBusRef.current;
        if (bus) bus.gain.setTargetAtTime(next ? CLICK_GAIN : 0, bus.context.currentTime, 0.01);
    }, []);

    useEffect(() => () => stop(), [stop]);

    return { playing, position, withClick, play, stop, toggleClick };
}

export type TakePlayerState = ReturnType<typeof useTakePlayer>;
