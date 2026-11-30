"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import * as Tone from 'tone';

export type StrumPattern = 'whole' | 'half' | 'quarter';

export interface ProgressionLoopConfig {
    bpm: number;
    beatsPerChord: number;
    /** Chords in one pass of the progression. */
    length: number;
    strum: StrumPattern;
    click: boolean;
    /** Tone note names to strum for a chord (step of the progression, pass number). Called ahead of time. */
    notesFor: (step: number, loop: number) => string[];
}

export interface LoopPosition {
    /** Beat inside the current chord, 0-based. */
    beat: number;
    /** Chord of the progression, 0-based. */
    step: number;
    /** Completed passes of the progression. */
    loop: number;
}

type PlayNotesAt = (notes: string[], time: number, opts?: { strum?: number; duration?: number; velocity?: number }) => void;

/** How far ahead beats are queued, and how often the queue is topped up (seconds / ms). */
const LOOKAHEAD = 0.2;
const TICK_MS = 25;

/**
 * Plays a chord progression in a loop on the guitar sampler with an optional click,
 * scheduling each beat on the audio clock (not on timers) so the groove stays steady.
 * The config is read on every beat, so tempo and pattern changes apply on the fly.
 */
export function useProgressionLoop(config: ProgressionLoopConfig, playNotesAt: PlayNotesAt) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [position, setPosition] = useState<LoopPosition | null>(null);

    const configRef = useRef(config);
    const playRef = useRef(playNotesAt);
    useEffect(() => { configRef.current = config; }, [config]);
    useEffect(() => { playRef.current = playNotesAt; }, [playNotesAt]);

    const timerRef = useRef<number | null>(null);
    const beatRef = useRef(0);
    const nextTimeRef = useRef(0);
    /** Bumped on stop so beats already queued for the UI don't repaint afterwards. */
    const runRef = useRef(0);
    const clickRef = useRef<Tone.Synth | null>(null);

    const tick = useCallback(() => {
        const ctx = Tone.getContext();
        const run = runRef.current;
        while (nextTimeRef.current < ctx.currentTime + LOOKAHEAD) {
            const cfg = configRef.current;
            const secPerBeat = 60 / cfg.bpm;
            const perChord = Math.max(1, cfg.beatsPerChord);
            const n = beatRef.current;
            const t = nextTimeRef.current;

            const beat = n % perChord;
            const chordIndex = Math.floor(n / perChord);
            const length = Math.max(1, cfg.length);
            const step = chordIndex % length;
            const loop = Math.floor(chordIndex / length);

            const strumEvery = cfg.strum === 'whole' ? perChord : cfg.strum === 'half' ? 2 : 1;
            if (beat % strumEvery === 0) {
                const ringBeats = Math.min(strumEvery, perChord - beat);
                playRef.current(cfg.notesFor(step, loop), t, {
                    duration: ringBeats * secPerBeat + 0.15,
                    velocity: beat === 0 ? 0.8 : 0.6,
                    strum: 0.022,
                });
            }
            if (cfg.click && clickRef.current) {
                clickRef.current.triggerAttackRelease(beat === 0 ? 'E6' : 'B5', 0.03, t, beat === 0 ? 0.35 : 0.2);
            }

            const delay = Math.max(0, (t - ctx.currentTime) * 1000);
            window.setTimeout(() => {
                if (runRef.current === run) setPosition({ beat, step, loop });
            }, delay);

            beatRef.current = n + 1;
            nextTimeRef.current = t + secPerBeat;
        }
    }, []);

    const stop = useCallback(() => {
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        timerRef.current = null;
        runRef.current += 1;
        setIsPlaying(false);
        setPosition(null);
    }, []);

    const start = useCallback(async () => {
        await Tone.start();
        if (!clickRef.current) {
            clickRef.current = new Tone.Synth({
                oscillator: { type: 'triangle' },
                envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 },
            }).toDestination();
        }
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        runRef.current += 1;
        beatRef.current = 0;
        nextTimeRef.current = Tone.getContext().currentTime + 0.12;
        setIsPlaying(true);
        tick();
        timerRef.current = window.setInterval(tick, TICK_MS);
    }, [tick]);

    useEffect(() => () => {
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        runRef.current += 1;
        clickRef.current?.dispose();
        clickRef.current = null;
    }, []);

    return { isPlaying, position, start, stop };
}
