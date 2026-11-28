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
function pluck(ac: AudioContext, midi: number, at: number, duration: number) {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const osc = ac.createOscillator();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4000, freq * 6), at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(filter).connect(gain).connect(ac.destination);
    osc.start(at);
    osc.stop(at + duration + 0.05);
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
