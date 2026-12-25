import { useCallback, useEffect, useRef, useState } from 'react';
import { scheduleClick } from '@/hooks/useMetronome';

const AHEAD_S = 0.12;
const TICK_MS = 25;
const BEATS = 4;

/**
 * The landing's metronome: the app's own click, at any subdivision of the calculator (the app's
 * hook stops at 4 and remembers its settings). Tempo changes apply on the next click. It stops
 * by itself when its section leaves the screen, so it never sounds from somewhere out of sight.
 */
export function useTempoClick(bpm: number, sub: number) {
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(-1);
  const sectionRef = useRef<HTMLElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const tempo = useRef({ bpm, sub });
  useEffect(() => { tempo.current = { bpm, sub }; }, [bpm, sub]);

  const toggle = useCallback(() => {
    // Created inside the click: browsers only let audio start from a gesture
    ctxRef.current ??= new AudioContext();
    void ctxRef.current.resume();
    setPlaying(p => !p);
  }, []);

  useEffect(() => {
    const ctx = ctxRef.current;
    if (!playing || !ctx) return;
    const out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);

    let time = ctx.currentTime + 0.06;
    let step = 0; // subdivision within the beat
    let count = 0; // beat within the bar
    const shown: { time: number; beat: number }[] = [];
    const id = setInterval(() => {
      // Back from a sleeping tab: carry on from now instead of catching up in a burst
      if (time < ctx.currentTime) time = ctx.currentTime + 0.02;
      while (time < ctx.currentTime + AHEAD_S) {
        const { bpm, sub } = tempo.current;
        if (step >= sub) { step = 0; count = (count + 1) % BEATS; }
        scheduleClick(ctx, out, step > 0 ? 'sub' : count === 0 ? 'accent' : 'beat', time);
        if (step === 0) shown.push({ time, beat: count });
        time += 60 / bpm / sub;
        step++;
      }
      while (shown.length && shown[0].time <= ctx.currentTime) setBeat(shown.shift()!.beat);
    }, TICK_MS);

    const section = sectionRef.current;
    const io = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) setPlaying(false); });
    if (section) io.observe(section);
    return () => { clearInterval(id); io.disconnect(); out.disconnect(); setBeat(-1); };
  }, [playing]);

  useEffect(() => () => { void ctxRef.current?.close(); ctxRef.current = null; }, []);

  return { playing, beat, toggle, sectionRef };
}
