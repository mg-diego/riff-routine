import { useState, useEffect, useRef, useCallback } from 'react';

export const MIN_BPM = 30;
export const MAX_BPM = 300;
/** Lowest tempo the click may reach once the slow-down percentage is applied. */
const MIN_EFFECTIVE_BPM = 10;
/** How far ahead (seconds) clicks are queued on the audio clock. */
const SCHEDULE_AHEAD_S = 0.12;
/** How often (ms) the scheduler wakes up to queue more clicks. */
const TICK_MS = 25;
/** Small gap before the first click so it is never scheduled in the past. */
const START_DELAY_S = 0.06;
const STORAGE_KEY = 'riff-routine:metronome';

export type Subdivision = 1 | 2 | 3 | 4;
export const SUBDIVISIONS: Subdivision[] = [1, 2, 3, 4];
export const BEATS_OPTIONS = [2, 3, 4, 5, 6, 7];
export const SPEED_STEPS = [100, 75, 50, 25];

export interface MetronomeSettings {
    beatsPerMeasure: number;
    subdivision: Subdivision;
    /** Plays the click below the set tempo without changing it (100 = as set). */
    speedPct: number;
    /** One bar with a distinct click before the pulse starts. */
    countIn: boolean;
}

const DEFAULT_SETTINGS: MetronomeSettings = { beatsPerMeasure: 4, subdivision: 1, speedPct: 100, countIn: false };

export const isValidBpm = (bpm: number) => Number.isFinite(bpm) && bpm >= MIN_BPM && bpm <= MAX_BPM;
export const clampBpm = (bpm: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
export const applySpeed = (bpm: number, speedPct: number) =>
    Math.max(MIN_EFFECTIVE_BPM, Math.round((bpm * speedPct) / 100));

/** Bar shape and count-in are remembered per browser; the slow-down is per exercise. */
function loadSettings(): MetronomeSettings {
    if (typeof window === 'undefined') return DEFAULT_SETTINGS;
    try {
        const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
        return {
            ...DEFAULT_SETTINGS,
            beatsPerMeasure: BEATS_OPTIONS.includes(raw.beatsPerMeasure) ? raw.beatsPerMeasure : DEFAULT_SETTINGS.beatsPerMeasure,
            subdivision: SUBDIVISIONS.includes(raw.subdivision) ? raw.subdivision : DEFAULT_SETTINGS.subdivision,
            countIn: typeof raw.countIn === 'boolean' ? raw.countIn : DEFAULT_SETTINGS.countIn,
        };
    } catch {
        return DEFAULT_SETTINGS;
    }
}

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

type ClickKind = 'accent' | 'beat' | 'sub' | 'count';

const CLICKS: Record<ClickKind, { freq: number; type: OscillatorType; peak: number; decay: number }> = {
    // Downbeat and beats an octave apart so the "one" is unmistakable.
    accent: { freq: 1760, type: 'triangle', peak: 1, decay: 0.06 },
    beat: { freq: 880, type: 'triangle', peak: 0.5, decay: 0.045 },
    // Subdivisions: short and quiet, felt more than heard.
    sub: { freq: 1320, type: 'sine', peak: 0.16, decay: 0.025 },
    // Count-in: a rounder, longer tone so it never sounds like the real bar.
    count: { freq: 1175, type: 'sine', peak: 0.85, decay: 0.09 },
};

function scheduleClick(ctx: AudioContext, out: AudioNode, kind: ClickKind, time: number) {
    const { freq, type, peak, decay } = CLICKS[kind];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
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
 * shifts them. Tempo, bar and subdivision changes apply on the fly without
 * restarting the pulse, and out-of-range tempos (e.g. while typing "120" →
 * "1", "12") are ignored instead of producing a 60-second gap.
 */
export function useMetronome(bpm: number) {
    const [isMetronomePlaying, setIsMetronomePlaying] = useState(false);
    /** Beat currently sounding (0 = downbeat), -1 when stopped. */
    const [currentBeat, setCurrentBeat] = useState(-1);
    const [isCountingIn, setIsCountingIn] = useState(false);
    const [settings, setSettings] = useState<MetronomeSettings>(loadSettings);

    const audioCtxRef = useRef<AudioContext | null>(null);
    const bpmRef = useRef(isValidBpm(bpm) ? bpm : 100);
    const settingsRef = useRef(settings);

    useEffect(() => {
        if (isValidBpm(bpm)) bpmRef.current = bpm;
    }, [bpm]);

    useEffect(() => {
        settingsRef.current = settings;
        try {
            const { beatsPerMeasure, subdivision, countIn } = settings;
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ beatsPerMeasure, subdivision, countIn }));
        } catch {
            /* storage unavailable (private mode): settings just won't persist */
        }
    }, [settings]);

    const updateSettings = useCallback((patch: Partial<MetronomeSettings>) => {
        setSettings(prev => ({ ...prev, ...patch }));
    }, []);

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
        let sub = 0;
        let countInLeft = settingsRef.current.countIn ? settingsRef.current.beatsPerMeasure : 0;
        const countInLength = countInLeft;
        const visualQueue: { beat: number; time: number; countIn: boolean }[] = [];

        const schedule = () => {
            // Context stalled (device change, tab frozen): resync rather than burst.
            if (nextTime < ctx.currentTime - 0.05) nextTime = ctx.currentTime + START_DELAY_S;

            while (nextTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
                const s = settingsRef.current;
                const beatDur = 60 / applySpeed(bpmRef.current, s.speedPct);

                if (countInLeft > 0) {
                    scheduleClick(ctx, out, 'count', nextTime);
                    visualQueue.push({ beat: countInLength - countInLeft, time: nextTime, countIn: true });
                    countInLeft -= 1;
                    nextTime += beatDur;
                    continue;
                }

                if (beat >= s.beatsPerMeasure) beat = 0;
                if (sub >= s.subdivision) sub = 0;

                scheduleClick(ctx, out, sub > 0 ? 'sub' : beat === 0 ? 'accent' : 'beat', nextTime);
                if (sub === 0) visualQueue.push({ beat, time: nextTime, countIn: false });

                nextTime += beatDur / s.subdivision;
                sub += 1;
                if (sub >= s.subdivision) {
                    sub = 0;
                    beat += 1;
                }
            }
        };

        schedule();
        const stopTicker = startTicker(schedule);

        // Light the beat indicator when the click actually reaches the speakers.
        let raf = 0;
        let shownBeat = -1;
        let shownCountIn = false;
        const draw = () => {
            const latency = ctx.outputLatency || ctx.baseLatency || 0;
            const heardTime = ctx.currentTime - latency;
            let next: (typeof visualQueue)[number] | null = null;
            while (visualQueue.length && visualQueue[0].time <= heardTime) next = visualQueue.shift()!;
            if (next) {
                if (next.beat !== shownBeat) {
                    shownBeat = next.beat;
                    setCurrentBeat(next.beat);
                }
                if (next.countIn !== shownCountIn) {
                    shownCountIn = next.countIn;
                    setIsCountingIn(next.countIn);
                }
            }
            raf = requestAnimationFrame(draw);
        };
        raf = requestAnimationFrame(draw);

        return () => {
            stopTicker();
            cancelAnimationFrame(raf);
            out.disconnect();
            setCurrentBeat(-1);
            setIsCountingIn(false);
        };
    }, [isMetronomePlaying, getAudioContext]);

    useEffect(() => () => {
        void audioCtxRef.current?.close();
        audioCtxRef.current = null;
    }, []);

    const handleToggleMetronome = useCallback(() => {
        // Create/resume inside the user gesture so autoplay policies allow it.
        getAudioContext();
        setIsMetronomePlaying(prev => !prev);
    }, [getAudioContext]);

    const effectiveBpm = applySpeed(isValidBpm(bpm) ? bpm : clampBpm(bpm || 100), settings.speedPct);

    return {
        isMetronomePlaying, setIsMetronomePlaying, handleToggleMetronome,
        currentBeat, isCountingIn, settings, updateSettings, effectiveBpm,
    };
}

export type MetronomeState = ReturnType<typeof useMetronome>;
