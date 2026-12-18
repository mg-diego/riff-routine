"use client";

import { useCallback, useEffect, useMemo } from 'react';
import { useAudioSynth } from '@/hooks/useAudioSynth';
import { useChordDiagrams } from '@/hooks/useChordDiagrams';
import { useProgressionLoop, type ProgressionLoopConfig } from '@/hooks/useProgressionLoop';
import { positionNotes } from '@/lib/chordVoicing';
import { midiToNote } from '@/lib/composition';
import { strumMidis } from '@/lib/improv';
import type { ChordDefinition } from '@/lib/types';

/** One bar of 4/4 per chord: a wheel written as "Am Am F G" gives Am two bars. */
export const BEATS_PER_CHORD = 4;
export const DEFAULT_LOOP_BPM = 90;

const refOf = (c: ChordDefinition) => ({ root: c.note, suffix: c.type });

/**
 * The improvisation panel's backing when there is no video: the typed chords strummed in a loop
 * on the guitar sampler, one bar each, with the chord database's first shape (a stacked voicing
 * until it loads). Chord and tempo edits apply on the next beat. Stops when disabled.
 */
export function useChordLoop(chords: ChordDefinition[], bpm: number, enabled: boolean) {
    const { playNotesAt, isLoaded } = useAudioSynth();
    const { ensure, getLatest } = useChordDiagrams();

    useEffect(() => {
        if (enabled) ensure(chords.map(refOf));
    }, [enabled, chords, ensure]);

    const notesFor = useCallback((step: number) => {
        const chord = chords[step];
        if (!chord) return [];
        const shape = getLatest(refOf(chord))?.[0];
        return shape ? positionNotes(shape) : strumMidis(chord).map(midiToNote);
    }, [chords, getLatest]);

    const config: ProgressionLoopConfig = useMemo(() => ({
        bpm,
        beats: chords.map(() => BEATS_PER_CHORD),
        strum: 'quarter',
        click: false,
        notesFor,
    }), [bpm, chords, notesFor]);

    const { isPlaying, position, start, stop } = useProgressionLoop(config, playNotesAt);

    useEffect(() => {
        if (!enabled) stop();
    }, [enabled, stop]);

    return { isPlaying, position, start, stop, ready: isLoaded };
}
