import { useState, useEffect, useRef, useCallback } from 'react';

const MIN_BPM = 30;
const MAX_BPM = 300;
/** How far ahead (seconds) clicks are queued on the audio clock. */
const SCHEDULE_AHEAD_S = 0.12;
/** How often (ms) the scheduler wakes up to queue more clicks. */
const TICK_MS = 25;
/** Small gap before the first click so it is never scheduled in the past. */
const START_DELAY_S = 0.06;

const isValidBpm = (bpm: number) => Number.isFinite(bpm) && bpm >= MIN_BPM && bpm <= MAX_BPM;

/**
 * Runs `onTick` every TICK_MS. Prefers a Web Worker because its timers keep
 * running when the tab is in the background (main-thread timers get throttled
 * to ~1s there), and falls back to a plain interval.
 */
function startTicker(onTick: () => void): () => void {
    if (typeof Worker !== 'undefined') {
        try {
            const src = `let id=null;onmessage=e=>{clearInterval(id);if(e.data==='start')id=setInterval(()=>postMessage(0),${TICK_MS});};`;
            const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
            const worker = new Worker(url);
            worker.onmessage = onTick;
            worker.postMessage('start');
            return () => {
                worker.terminate();
                URL.revokeObjectURL(url);
            };
        } catch {
            /* fall through to the main-thread timer */
        }
    }
    const id = setInterval(onTick, TICK_MS);
    return () => clearInterval(id);
}

function scheduleClick(ctx: AudioContext, out: AudioNode, accent: boolean, time: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    // An octave apart so the downbeat is unmistakable.
    osc.frequency.setValueAtTime(accent ? 1760 : 880, time);

    const peak = accent ? 1 : 0.5;
    const decay = accent ? 0.06 : 0.045;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + decay + 0.01);
}

/**
 * Sample-accurate metronome: clicks are scheduled ahead of time on the
 * AudioContext clock (the "two clocks" pattern), so main-thread jank never
 * shifts them. Tempo changes apply from the next beat without restarting the
 * pulse, and out-of-range values (e.g. while typing "120" → "1", "12") are
 * ignored instead of producing a 60-second gap.
 */
export function useMetronome(bpm: number, beatsPerMeasure: number = 4) {
    const [isMetronomePlaying, setIsMetronomePlaying] = useState(false);
    /** Beat currently sounding (0 = downbeat), -1 when stopped. */
    const [currentBeat, setCurrentBeat] = useState(-1);

    const audioCtxRef = useRef<AudioContext | null>(null);
    const bpmRef = useRef(isValidBpm(bpm) ? bpm : 100);
    const beatsRef = useRef(Math.max(1, beatsPerMeasure));

    useEffect(() => {
        if (isValidBpm(bpm)) bpmRef.current = bpm;
    }, [bpm]);

    useEffect(() => {
        beatsRef.current = Math.max(1, beatsPerMeasure);
    }, [beatsPerMeasure]);

    const getAudioContext = useCallback(() => {
        if (!audioCtxRef.current) {
            const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            audioCtxRef.current = new Ctor({ latencyHint: 'interactive' });
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();
        return ctx;
    }, []);

    useEffect(() => {
        if (!isMetronomePlaying) return;

        const ctx = getAudioContext();
        // Per-run output bus: disconnecting it silences clicks already queued.
        const out = ctx.createGain();
        out.gain.value = 0.8;
        out.connect(ctx.destination);

        let nextTime = ctx.currentTime + START_DELAY_S;
        let beat = 0;
        const visualQueue: { beat: number; time: number }[] = [];

        const schedule = () => {
            // Context stalled (device change, tab frozen): resync rather than burst.
            if (nextTime < ctx.currentTime - 0.05) nextTime = ctx.currentTime + START_DELAY_S;

            while (nextTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
                if (beat >= beatsRef.current) beat = 0;
                scheduleClick(ctx, out, beat === 0, nextTime);
                visualQueue.push({ beat, time: nextTime });
                nextTime += 60 / bpmRef.current;
                beat += 1;
            }
        };

        schedule();
        const stopTicker = startTicker(schedule);

        // Light the beat indicator when the click actually reaches the speakers.
        let raf = 0;
        let shown = -1;
        const draw = () => {
            const latency = ctx.outputLatency || ctx.baseLatency || 0;
            const heardTime = ctx.currentTime - latency;
            let next = shown;
            while (visualQueue.length && visualQueue[0].time <= heardTime) {
                next = visualQueue.shift()!.beat;
            }
            if (next !== shown) {
                shown = next;
                setCurrentBeat(next);
            }
            raf = requestAnimationFrame(draw);
        };
        raf = requestAnimationFrame(draw);

        return () => {
            stopTicker();
            cancelAnimationFrame(raf);
            out.disconnect();
            setCurrentBeat(-1);
        };
    }, [isMetronomePlaying, getAudioContext]);

    useEffect(() => () => {
        void audioCtxRef.current?.close();
        audioCtxRef.current = null;
    }, []);

    const handleToggleMetronome = useCallback(() => {
        // Create/resume inside the click handler so autoplay policies allow it.
        getAudioContext();
        setIsMetronomePlaying(prev => !prev);
    }, [getAudioContext]);

    return { isMetronomePlaying, setIsMetronomePlaying, handleToggleMetronome, currentBeat, beatsPerMeasure };
}
