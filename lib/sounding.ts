/**
 * What is sounding right now, whoever plays it (score, metronome, recording, video, chord loop):
 * each player reports itself, so the practice timer knows it without wiring every tool to it.
 */
const playing = new Set<object>();
const listeners = new Set<(sounding: boolean) => void>();

export const isSounding = () => playing.size > 0;

/** `source` identifies who plays (any object of its own, kept between calls). */
export function setSounding(source: object, on: boolean) {
    const before = isSounding();
    if (on) playing.add(source); else playing.delete(source);
    if (isSounding() !== before) listeners.forEach(l => l(isSounding()));
}

/** Told when silence turns into sound and back. Returns the unsubscribe. */
export function onSounding(fn: (sounding: boolean) => void): () => void {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}
