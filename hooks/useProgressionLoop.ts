"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSounding } from '@/hooks/useSounding';
import * as Tone from 'tone';

/** How often the chord is strummed: once per chord, every two beats or on every beat. */
export type StrumPattern = 'whole' | 'half' | 'quarter';

export interface ProgressionLoopConfig {
    bpm: number;
    /** Beats each chord lasts, in order; its length is the number of chords in one pass. */
    beats: number[];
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
 * The config is read on every beat, so tempo, pattern and chord edits apply on the fly.
 * Used by the harmonization drills and by the composition sketch.
 */
export function useProgressionLoop(config: ProgressionLoopConfig, playNotesAt: PlayNotesAt) {
    const [isPlaying, setIsPlaying] = useState(false);
    useSounding(isPlaying);
    const [position, setPosition] = useState<LoopPosition | null>(null);

    const configRef = useRef(config);
    const playRef = useRef(playNotesAt);
    useEffect(() => { configRef.current = config; }, [config]);
    useEffect(() => { playRef.current = playNotesAt; }, [playNotesAt]);

    const timerRef = useRef<number | null>(null);
    /** Next beat to queue: where it falls in the progression and when it sounds. */
    const cursorRef = useRef({ step: 0, beat: 0, loop: 0, time: 0 });
    /** Bumped on stop so beats already queued for the UI don't repaint afterwards. */
    const runRef = useRef(0);
    const clickRef = useRef<Tone.Synth | null>(null);

    /**
     * Ends the current run: no more beats are queued and the click synth is thrown away.
     * Tone's synth is monophonic and refuses a note earlier than its last queued one, so a
     * restart can't reuse it (its clicks are queued up to LOOKAHEAD ahead); disposing it
     * also cancels those pending clicks.
     */
    const halt = useCallback(() => {
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        timerRef.current = null;
        runRef.current += 1;
        clickRef.current?.dispose();
        clickRef.current = null;
    }, []);

    const stop = useCallback(() => {
        halt();
        setIsPlaying(false);
        setPosition(null);
    }, [halt]);

    const tick = useCallback(() => {
        const ctx = Tone.getContext();
        const run = runRef.current;
        const c = cursorRef.current;
        while (c.time < ctx.currentTime + LOOKAHEAD) {
            const cfg = configRef.current;
            const length = cfg.beats.length;
            // Every chord was deleted while playing: nothing left to loop.
            if (!length) { stop(); return; }
            // The progression got shorter (or a chord shorter) under the cursor: move on.
            if (c.step >= length) { c.step = 0; c.beat = 0; c.loop += 1; }
            const perChord = Math.max(1, cfg.beats[c.step]);
            if (c.beat >= perChord) c.beat = 0;

            const { step, beat, loop, time } = c;
            const secPerBeat = 60 / cfg.bpm;
            const strumEvery = cfg.strum === 'whole' ? perChord : cfg.strum === 'half' ? 2 : 1;
            if (beat % strumEvery === 0) {
                const ringBeats = Math.min(strumEvery, perChord - beat);
                const notes = cfg.notesFor(step, loop);
                // The chord change gets the full down strum; the strums after it only brush
                // the upper strings, lighter, so the groove breathes instead of hammering.
                const down = beat === 0;
                playRef.current(down ? notes : notes.slice(-4), time, {
                    duration: ringBeats * secPerBeat + 0.15,
                    velocity: down ? 0.8 : 0.55,
                    strum: down ? (strumEvery === perChord ? 0.03 : 0.022) : 0.012,
                });
            }
            if (cfg.click && clickRef.current) {
                clickRef.current.triggerAttackRelease(beat === 0 ? 'E6' : 'B5', 0.03, time, beat === 0 ? 0.35 : 0.2);
            }

            const delay = Math.max(0, (time - ctx.currentTime) * 1000);
            window.setTimeout(() => {
                if (runRef.current === run) setPosition({ beat, step, loop });
            }, delay);

            c.time = time + secPerBeat;
            c.beat = beat + 1;
            if (c.beat >= perChord) {
                c.beat = 0;
                c.step = step + 1;
                if (c.step >= length) { c.step = 0; c.loop += 1; }
            }
        }
    }, [stop]);

    /** Starts (or restarts) the loop, optionally from a given chord of the progression. */
    const start = useCallback(async (fromStep = 0) => {
        await Tone.start();
        halt();
        clickRef.current = new Tone.Synth({
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 },
        }).toDestination();
        cursorRef.current = { step: Math.max(0, fromStep), beat: 0, loop: 0, time: Tone.getContext().currentTime + 0.12 };
        setIsPlaying(true);
        tick();
        timerRef.current = window.setInterval(tick, TICK_MS);
    }, [tick, halt]);

    useEffect(() => halt, [halt]);

    return { isPlaying, position, start, stop };
}
