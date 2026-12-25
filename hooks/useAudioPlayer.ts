import { useCallback, useEffect, useRef, useState } from 'react';
import { useSounding } from '@/hooks/useSounding';
import {
    STRETCH_PROCESSOR, loadStretchWorklet, type StretchMessage, type StretchParams,
} from '@/lib/stretchWorklet';

/** Waveform: min/max of the mono mix per bin of BIN samples (enough to zoom into a loop). */
export interface AudioPeaks {
    min: Float32Array;
    max: Float32Array;
    /** Seconds per bin. */
    binS: number;
}

export interface LoadedTrack {
    name: string;
    duration: number;
    peaks: AudioPeaks;
}

export type AudioPlayerError = 'decode' | 'tooLong' | 'unsupported';

const BIN = 256;
/** Longer files would take hundreds of MB once decoded. */
export const MAX_DURATION_S = 15 * 60;

export const DEFAULT_PARAMS: StretchParams = {
    tempo: 1, pitch: 1, loop: { on: false, a: 0, b: 0 }, gap: 0, channelMode: 'stereo',
};

function computePeaks(buffer: AudioBuffer): AudioPeaks {
    const L = buffer.getChannelData(0);
    const R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L;
    const bins = Math.ceil(L.length / BIN);
    const min = new Float32Array(bins);
    const max = new Float32Array(bins);
    for (let b = 0; b < bins; b++) {
        let lo = 0, hi = 0;
        for (let i = b * BIN, e = Math.min(L.length, i + BIN); i < e; i++) {
            const v = (L[i] + R[i]) * 0.5;
            if (v < lo) lo = v; else if (v > hi) hi = v;
        }
        min[b] = lo;
        max[b] = hi;
    }
    return { min, max, binS: BIN / buffer.sampleRate };
}

/**
 * Plays a recording through the stretch worklet (lib/stretchWorklet.ts): speed and pitch
 * apart, A–B loop, channel mode. It has its own AudioContext (created on the first load,
 * which always follows a click or a drop). Position comes from the worklet ~45 times a
 * second; `livePosition()` extrapolates between reports for a smooth playhead.
 */
export function useAudioPlayer() {
    const ctxRef = useRef<AudioContext | null>(null);
    const nodeRef = useRef<AudioWorkletNode | null>(null);
    const gainRef = useRef<GainNode | null>(null);
    const reportRef = useRef({ pos: 0, time: 0, playing: false });
    const loopListeners = useRef(new Set<(count: number) => void>());

    const [status, setStatus] = useState<'empty' | 'loading' | 'ready' | 'error'>('empty');
    const [error, setError] = useState<AudioPlayerError | null>(null);
    const [track, setTrack] = useState<LoadedTrack | null>(null);
    const [playing, setPlaying] = useState(false);
    useSounding(playing);
    const [position, setPosition] = useState(0);
    const [params, setParams] = useState<StretchParams>(DEFAULT_PARAMS);
    const [volume, setVolume] = useState(0.9);
    const paramsRef = useRef(params);
    const durationRef = useRef(0);

    const ensureGraph = useCallback(async () => {
        if (nodeRef.current && ctxRef.current) return { ctx: ctxRef.current, node: nodeRef.current };
        const ctx = ctxRef.current ?? new AudioContext({ latencyHint: 'playback' });
        ctxRef.current = ctx;
        await loadStretchWorklet(ctx);
        const node = new AudioWorkletNode(ctx, STRETCH_PROCESSOR, {
            numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2],
        });
        const gain = ctx.createGain();
        node.connect(gain);
        gain.connect(ctx.destination);
        node.port.onmessage = (e: MessageEvent<StretchMessage>) => {
            const m = e.data;
            if (m.type === 'pos') {
                reportRef.current = { pos: m.pos, time: m.time, playing: m.playing };
                if (!m.playing) setPosition(m.pos);
            } else if (m.type === 'ended') {
                setPlaying(false);
            } else if (m.type === 'loop') {
                loopListeners.current.forEach(fn => fn(m.count));
            }
        };
        nodeRef.current = node;
        gainRef.current = gain;
        return { ctx, node };
    }, []);

    useEffect(() => {
        paramsRef.current = params;
        nodeRef.current?.port.postMessage({ type: 'params', ...params });
    }, [params, track]);

    useEffect(() => {
        if (gainRef.current) gainRef.current.gain.value = volume;
    }, [volume, track]);

    useEffect(() => () => {
        nodeRef.current?.disconnect();
        void ctxRef.current?.close();
    }, []);

    /** Song position now (seconds), extrapolated from the last report while playing. */
    const livePosition = useCallback(() => {
        const r = reportRef.current;
        const ctx = ctxRef.current;
        if (!r.playing || !ctx) return r.pos;
        const p = paramsRef.current;
        let pos = r.pos + Math.max(0, ctx.currentTime - r.time) * p.tempo;
        if (p.loop.on && r.pos <= p.loop.b && pos > p.loop.b) pos = p.loop.b;
        return pos;
    }, []);

    // Coarse position for the time readout (the playhead uses livePosition on every frame).
    useEffect(() => {
        if (!playing) return;
        const id = window.setInterval(() => setPosition(livePosition()), 125);
        return () => window.clearInterval(id);
    }, [playing, livePosition]);

    /** Decodes and loads a file; resolves to its duration, or null if it can't be played. */
    const load = useCallback(async (file: Blob, name: string): Promise<number | null> => {
        if (typeof AudioContext === 'undefined' || typeof AudioWorkletNode === 'undefined') {
            setStatus('error'); setError('unsupported');
            return null;
        }
        setStatus('loading');
        setError(null);
        setPlaying(false);
        try {
            const { ctx, node } = await ensureGraph();
            node.port.postMessage({ type: 'pause' });
            const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
            if (decoded.duration > MAX_DURATION_S) {
                setStatus('error'); setError('tooLong');
                return null;
            }
            const peaks = computePeaks(decoded);
            const channels = Array.from({ length: Math.min(2, decoded.numberOfChannels) }, (_, c) => decoded.getChannelData(c).slice());
            node.port.postMessage({ type: 'load', channels }, channels.map(c => c.buffer));
            reportRef.current = { pos: 0, time: ctx.currentTime, playing: false };
            durationRef.current = decoded.duration;
            setPosition(0);
            setTrack({ name, duration: decoded.duration, peaks });
            setStatus('ready');
            return decoded.duration;
        } catch (e) {
            console.warn('[useAudioPlayer] load', e);
            setStatus('error'); setError('decode');
            return null;
        }
    }, [ensureGraph]);

    const play = useCallback(() => {
        const ctx = ctxRef.current;
        if (!ctx || !nodeRef.current) return;
        void ctx.resume();
        nodeRef.current.port.postMessage({ type: 'play' });
        reportRef.current = { ...reportRef.current, time: ctx.currentTime, playing: true };
        setPlaying(true);
    }, []);

    const pause = useCallback(() => {
        nodeRef.current?.port.postMessage({ type: 'pause' });
        reportRef.current = { ...reportRef.current, pos: livePosition(), playing: false };
        setPlaying(false);
    }, [livePosition]);

    const seek = useCallback((pos: number) => {
        const ctx = ctxRef.current;
        const node = nodeRef.current;
        if (!ctx || !node || !durationRef.current) return;
        const clamped = Math.min(durationRef.current, Math.max(0, pos));
        node.port.postMessage({ type: 'seek', pos: clamped });
        reportRef.current = { ...reportRef.current, pos: clamped, time: ctx.currentTime };
        setPosition(clamped);
    }, []);

    /** Called with the repeat count each time the loop goes back to A; returns the unsubscribe. */
    const onLoop = useCallback((fn: (count: number) => void) => {
        loopListeners.current.add(fn);
        return () => { loopListeners.current.delete(fn); };
    }, []);

    return {
        status, error, track, playing, position, params, volume,
        setParams, setVolume, load, play, pause, seek, livePosition, onLoop,
    };
}

export type AudioPlayerState = ReturnType<typeof useAudioPlayer>;

/**
 * What the practice controls and the tab sync need from a source: this file player, or a
 * YouTube video (hooks/useYouTubeSource.ts). `setParams` applies what the source can do
 * (YouTube: speed and loop, no pitch or channels).
 */
export interface PracticePlayer {
    status: 'empty' | 'loading' | 'ready' | 'error';
    track: { name: string; duration: number } | null;
    playing: boolean;
    /** Coarse position (s), for readouts; `livePosition()` for the exact one. */
    position: number;
    volume: number;
    setParams: (params: StretchParams) => void;
    setVolume: (volume: number) => void;
    play: () => void;
    pause: () => void;
    seek: (pos: number) => void;
    livePosition: () => number;
    onLoop: (fn: (count: number) => void) => () => void;
}
