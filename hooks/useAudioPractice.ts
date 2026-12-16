import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CHANNEL_MODES, type ChannelMode } from '@/lib/stretchWorklet';
import type { AudioMarker, AudioPracticeState } from '@/lib/audioLibrary';
import type { PracticePlayer } from '@/hooks/useAudioPlayer';

export const SPEED_MIN = 25;
export const SPEED_MAX = 150;
export const SPEED_PRESETS = [50, 60, 70, 75, 80, 90, 100];
export const SEMITONES = 12;
export const CENTS = 50;
export const GAPS = [0, 1, 2, 4];
export const TRAINER_STEPS = [2, 5, 10];
export const TRAINER_EVERY = [1, 2, 4];
export const NUDGE_S = 0.05;

export interface Loop { on: boolean; a: number; b: number }
export interface Trainer { on: boolean; step: number; every: number; target: number }

export const DEFAULT_TRAINER: Trainer = { on: false, step: 5, every: 2, target: 100 };

/** Saved state as it comes back (cloud JSON may be partial or from an older version). */
export type SavedState = Partial<AudioPracticeState> | null | undefined;

/** 83.4 → "1:23.4". */
export function clock(s: number): string {
    const t = Math.max(0, s);
    const m = Math.floor(t / 60);
    const sec = t - m * 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/**
 * Practice state over a loaded recording: speed, pitch, A–B loop (with gap and speed trainer),
 * channel mix, markers, plus the keyboard shortcuts (`keyboard: false` where Space and the
 * letters belong to something else, e.g. the score of a song). It drives an `useAudioPlayer` and knows
 * nothing about where the file comes from, so the same controls can live in the Repertoire
 * tool or inside a song with tab.
 */
export function useAudioPractice(player: PracticePlayer, { keyboard = true }: { keyboard?: boolean } = {}) {
    const t = useTranslations('AudioPractice');
    const { track, playing, setParams, seek, livePosition, play, pause, onLoop } = player;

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

    /** Restores a saved state onto a freshly loaded recording of `duration` seconds. */
    const applyState = useCallback((s: SavedState, duration: number) => {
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
    }, [seek, resetLoops]);

    const currentState = useCallback((): AudioPracticeState => ({
        speedPct, semitones, cents, loop, gap, channelMode, markers, position: livePosition(),
    }), [speedPct, semitones, cents, loop, gap, channelMode, markers, livePosition]);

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

    const onLoopDrawn = useCallback((a: number, b: number, done: boolean) => {
        setLoop({ on: true, a, b });
        if (done) {
            resetLoops();
            // A new loop starts from its beginning.
            if (playing) seek(a);
        }
    }, [playing, seek, resetLoops]);

    const toggleLoop = useCallback(() => {
        setLoop(prev => (prev ? { ...prev, on: !prev.on } : prev));
        resetLoops();
    }, [resetLoops]);

    const clearLoop = useCallback(() => { setLoop(null); setZoom(false); }, []);

    const addMarker = useCallback(() => {
        const at = livePosition();
        setMarkers(prev => [...prev, { t: at, name: t('markerDefault', { n: prev.length + 1 }) }].sort((x, y) => x.t - y.t));
    }, [livePosition, t]);

    const loopToNext = useCallback((i: number) => {
        const m = markers[i];
        const next = markers[i + 1]?.t ?? duration;
        if (!m || next - m.t < 0.1) return;
        setLoop({ on: true, a: m.t, b: next });
        resetLoops();
        seek(m.t);
    }, [markers, duration, resetLoops, seek]);

    // Keyboard, only with a song loaded. Capture phase: these keys mean the recording here,
    // not the header metronome (which also listens to Space).
    const keys = useRef({ togglePlay, toggleLoop, addMarker, setLoopEdge, seek, livePosition, loop });
    useEffect(() => { keys.current = { togglePlay, toggleLoop, addMarker, setLoopEdge, seek, livePosition, loop }; });
    useEffect(() => {
        if (!track || !keyboard) return;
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
    }, [track, keyboard]);

    return {
        speedPct, setSpeedPct, semitones, setSemitones, cents, setCents,
        loop, setLoop, clearLoop, gap, setGap, channelMode, setChannelMode,
        markers, setMarkers, zoom, setZoom, trainer, setTrainer, loopsDone,
        resetLoops, applyState, currentState, view, duration,
        togglePlay, setLoopEdge, onLoopDrawn, toggleLoop, addMarker, loopToNext,
    };
}

export type AudioPractice = ReturnType<typeof useAudioPractice>;
