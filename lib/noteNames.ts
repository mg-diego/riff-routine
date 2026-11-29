/** MIDI note → name with octave (60 = C4 / Do4), from a localised list of the 12 names starting at C. */
export function midiNoteName(midi: number, names: string[]): string {
    const m = Math.round(midi);
    return `${names[((m % 12) + 12) % 12] ?? '?'}${Math.floor(m / 12) - 1}`;
}
