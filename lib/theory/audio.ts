import { midiOf, parsePitch } from './notes';

let ctx: AudioContext | null = null;

function context(): AudioContext {
    if (!ctx) {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
}

/** Soft plucked tone (triangle + low-pass + decay), good enough to hear intervals. */
function pluck(ac: AudioContext, midi: number, at: number, duration: number, peak = 0.35, out: AudioNode = ac.destination) {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const osc = ac.createOscillator();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4000, freq * 6), at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(filter).connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + duration + 0.05);
}

/** Timed MIDI notes (seconds from now), e.g. the first bars of a tab. `stop` silences what is left. */
export function playNotes(notes: { midi: number; at: number; length: number }[]): { seconds: number; stop: () => void } {
    const ac = context();
    const out = ac.createGain();
    out.connect(ac.destination);
    const start = ac.currentTime + 0.08;
    notes.forEach(n => pluck(ac, n.midi, start + n.at, Math.max(0.25, n.length * 1.4), 0.3, out));
    const seconds = Math.max(0, ...notes.map(n => n.at + n.length)) + 0.3;
    return { seconds, stop: () => out.disconnect() };
}

/**
 * Plays pitches ("C4", "F#4"…). `groups` play one after another; pitches in
 * the same group sound together. Returns the total duration in seconds.
 */
export function playGroups(groups: string[][], step = 0.6): number {
    const ac = context();
    const start = ac.currentTime + 0.05;
    groups.forEach((group, i) => {
        group.forEach(p => {
            const pitch = parsePitch(p);
            if (pitch) pluck(ac, midiOf(pitch), start + i * step, group.length > 1 ? 1.6 : 1.1);
        });
    });
    return groups.length * step + 1;
}

/** Melodic (one after another) or harmonic (together) interval/chord. */
export const playPitches = (pitches: string[], harmonic = false) =>
    playGroups(harmonic ? [pitches] : pitches.map(p => [p]));

/** Same as playGroups but with MIDI numbers (used by the ear-training quizzes). */
export function playMidiGroups(groups: number[][], step = 0.6): number {
    const ac = context();
    const start = ac.currentTime + 0.05;
    groups.forEach((group, i) => group.forEach(m => pluck(ac, m, start + i * step, group.length > 1 ? 1.6 : 1.1)));
    return groups.length * step + 1;
}

/** Sustained low tone (root + fifth) under a melody: the "drone" that makes a mode audible. */
function drone(ac: AudioContext, midi: number, at: number, duration: number) {
    [midi, midi + 7].forEach(m => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440 * 2 ** ((m - 69) / 12), at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.12, at + 0.15);
        gain.gain.setValueAtTime(0.12, at + duration - 0.4);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
        osc.connect(gain).connect(ac.destination);
        osc.start(at);
        osc.stop(at + duration + 0.05);
    });
}

/**
 * A scale over a drone on its root: up and back down, so the characteristic
 * note is heard against the tonic. `semitones` excludes the root.
 */
export function playScaleOverDrone(rootMidi: number, semitones: number[], step = 0.32): number {
    const ac = context();
    const start = ac.currentTime + 0.05;
    const up = [0, ...semitones, 12];
    const line = [...up, ...up.slice(0, -1).reverse()];
    const total = line.length * step + 1.2;
    drone(ac, rootMidi - 12, start, total);
    line.forEach((s, i) => pluck(ac, rootMidi + s, start + 0.4 + i * step, 0.9, 0.3));
    return total + 0.4;
}

/** Short click (metronome style); `accent` for the first beat of the bar. */
function click(ac: AudioContext, at: number, accent: boolean) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(accent ? 1500 : 1000, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(accent ? 0.12 : 0.07, at + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    osc.connect(gain).connect(ac.destination);
    osc.start(at);
    osc.stop(at + 0.06);
}

/**
 * A rhythm: `onsets` (in quarter notes from the start) sound as a short note,
 * over a click on every beat, after one bar of count-in. `bpm` counts beats
 * of `beatQuarters` quarters (1.5 in 6/8). Returns the duration in seconds.
 */
export function playRhythm(onsets: { at: number; length: number }[], totalQuarters: number, barQuarters: number, beatQuarters: number, bpm: number): number {
    const ac = context();
    const spq = 60 / bpm / beatQuarters;
    const start = ac.currentTime + 0.1;
    const beatsPerBar = Math.round(barQuarters / beatQuarters);
    const beats = beatsPerBar + Math.ceil(totalQuarters / beatQuarters);
    for (let b = 0; b < beats; b++) click(ac, start + b * beatQuarters * spq, b % beatsPerBar === 0);
    const offset = barQuarters * spq;
    onsets.forEach(o => pluck(ac, 69, start + offset + o.at * spq, Math.max(0.15, o.length * spq), 0.4));
    return offset + totalQuarters * spq + 0.5;
}
