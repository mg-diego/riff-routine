import { useCallback, useEffect, useRef, useState } from 'react';
import type { LineInputState } from '@/hooks/useLineInput';
import {
    A4_DEFAULT, A4_MAX, A4_MIN, HOLD_MS, MAX_CLARITY, MIN_RMS, TunerSmoother,
    hzToMidi, isTunerMode, readingFor, type TunerMode, type TunerReading,
} from '@/lib/tuner';

const STORAGE_KEY = 'riff-routine:tuner';

interface Stored { mode: TunerMode; a4: number }

function load(): Stored {
    const fallback: Stored = { mode: 'standard', a4: A4_DEFAULT };
    try {
        const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
        if (!raw || typeof raw !== 'object') return fallback;
        return {
            mode: isTunerMode(raw.mode) ? raw.mode : fallback.mode,
            a4: typeof raw.a4 === 'number' && raw.a4 >= A4_MIN && raw.a4 <= A4_MAX ? Math.round(raw.a4) : fallback.a4,
        };
    } catch {
        return fallback;
    }
}

/**
 * Tuner over the line input: while `active` (the tuner is on screen) the worklet
 * posts the pitch of whatever sounds; this keeps a steady reading of it.
 * `released`: nothing usable for HOLD_MS (the last reading stays, dimmed).
 */
export function useTuner(input: LineInputState, active: boolean) {
    const [stored, setStored] = useState<Stored>(load);
    const [lockedString, setLockedString] = useState<number | null>(null);
    const [midi, setMidi] = useState<number | null>(null);
    const [released, setReleased] = useState(true);
    const smootherRef = useRef(new TunerSmoother());

    useEffect(() => {
        try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored)); } catch { /* not persisted */ }
    }, [stored]);

    const { status, subscribe, requestTuning } = input;
    const listening = active && status === 'on';
    const a4 = stored.a4;

    useEffect(() => {
        if (!listening) return;
        const release = requestTuning();
        const smoother = smootherRef.current;
        smoother.reset();
        let lastGood = 0;
        let isReleased = true;
        const unsubscribe = subscribe(m => {
            if (m.type !== 'tune') return;
            const now = performance.now();
            if (m.hz && m.clarity <= MAX_CLARITY && m.rms >= MIN_RMS) {
                lastGood = now;
                const value = smoother.push(hzToMidi(m.hz, a4));
                if (value !== null) {
                    setMidi(value);
                    if (isReleased) { isReleased = false; setReleased(false); }
                }
            } else if (!isReleased && now - lastGood > HOLD_MS) {
                isReleased = true;
                setReleased(true);
                smoother.reset();
            }
        });
        return () => { unsubscribe(); release(); };
    }, [listening, subscribe, requestTuning, a4]);

    const setMode = useCallback((mode: TunerMode) => {
        setStored(prev => ({ ...prev, mode }));
        setLockedString(null);
    }, []);
    const setA4 = useCallback((value: number) => {
        setStored(prev => ({ ...prev, a4: Math.min(A4_MAX, Math.max(A4_MIN, Math.round(value))) }));
    }, []);

    const reading: TunerReading | null = midi === null ? null : readingFor(midi, a4, stored.mode, lockedString);

    return { reading, released, listening, mode: stored.mode, a4, lockedString, setMode, setA4, setLockedString };
}

export type TunerState = ReturnType<typeof useTuner>;
