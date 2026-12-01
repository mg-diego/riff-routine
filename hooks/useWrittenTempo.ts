"use client";

import { useEffect, useState } from 'react';

/**
 * The tempo a generated score (speed lick, rhythm pattern) is written at: it follows the
 * metronome, so the tab shows the tempo being played. Writing it reloads the score, so it
 * waits until the tempo settles (`delay` ms, no reload per click on the BPM field) and never
 * changes mid-playback: while the score plays the sidebar keeps it in time, and the new
 * tempo is written once it stops.
 */
export function useWrittenTempo(bpm: number, isPlaying: boolean, initial: number = bpm, delay = 400): number {
    const [written, setWritten] = useState(initial);
    useEffect(() => {
        if (isPlaying || bpm === written) return;
        const id = setTimeout(() => setWritten(bpm), delay);
        return () => clearTimeout(id);
    }, [bpm, isPlaying, written, delay]);
    return written;
}
