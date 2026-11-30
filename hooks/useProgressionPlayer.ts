import { useCallback, useEffect, useRef, useState } from 'react';
import * as Tone from 'tone';
import type { StrumPattern } from '@/lib/composition';

export interface PlayStep {
  /** Notes low to high, as Tone note names. */
  notes: string[];
  beats: number;
  /** Where the step lives, so the panel can highlight the chord being played. */
  sectionId: string;
  chordIndex: number;
}

export interface PlayPosition { sectionId: string; chordIndex: number; beat: number }

type PlayNotesAt = (notes: string[], time: number, opts?: { strum?: number; duration?: number; velocity?: number }) => void;

const LOOKAHEAD = 0.15; // seconds scheduled ahead of the audio clock
const TICK_MS = 25;

/**
 * Loops a list of chords on the guitar sampler. Steps, tempo and pattern are read on every
 * beat, so editing the progression while it plays is heard on the next chord.
 */
export function useProgressionPlayer(playNotesAt: PlayNotesAt) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState<PlayPosition | null>(null);

  const stepsRef = useRef<PlayStep[]>([]);
  const bpmRef = useRef(90);
  const patternRef = useRef<StrumPattern>('strum');
  const playRef = useRef(playNotesAt);
  useEffect(() => { playRef.current = playNotesAt; }, [playNotesAt]);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const uiTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const cursor = useRef({ step: 0, beat: 0, time: 0 });

  const update = useCallback((steps: PlayStep[], bpm: number, pattern: StrumPattern) => {
    stepsRef.current = steps;
    bpmRef.current = bpm;
    patternRef.current = pattern;
  }, []);

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    uiTimers.current.forEach(clearTimeout);
    uiTimers.current = [];
    setIsPlaying(false);
    setPosition(null);
  }, []);

  const scheduleBeat = useCallback(() => {
    const steps = stepsRef.current;
    if (!steps.length) return false;
    const c = cursor.current;
    if (c.step >= steps.length) { c.step = 0; c.beat = 0; }
    const step = steps[c.step];
    const spb = 60 / bpmRef.current;
    const time = c.time;

    if (patternRef.current === 'pad') {
      if (c.beat === 0) playRef.current(step.notes, time, { strum: 0.03, duration: step.beats * spb, velocity: 0.75 });
    } else {
      // Down strum on the chord change, lighter strums on the other beats.
      const accent = c.beat === 0;
      const notes = accent ? step.notes : step.notes.slice(-4);
      playRef.current(notes, time, { strum: accent ? 0.014 : 0.01, duration: spb * 1.4, velocity: accent ? 0.85 : 0.5 });
    }

    const at = { sectionId: step.sectionId, chordIndex: step.chordIndex, beat: c.beat };
    const delay = Math.max(0, (time - Tone.now()) * 1000);
    uiTimers.current.push(setTimeout(() => setPosition(at), delay));
    if (uiTimers.current.length > 64) uiTimers.current.splice(0, 32);

    c.time += spb;
    c.beat += 1;
    if (c.beat >= step.beats) { c.beat = 0; c.step += 1; }
    return true;
  }, []);

  const start = useCallback(async (fromStep = 0) => {
    await Tone.start();
    if (timerRef.current) clearInterval(timerRef.current);
    cursor.current = { step: fromStep, beat: 0, time: Tone.now() + 0.08 };
    setIsPlaying(true);
    timerRef.current = setInterval(() => {
      while (cursor.current.time < Tone.now() + LOOKAHEAD) {
        if (!scheduleBeat()) { stop(); return; }
      }
    }, TICK_MS);
  }, [scheduleBeat, stop]);

  useEffect(() => stop, [stop]);

  return { isPlaying, position, start, stop, update };
}
