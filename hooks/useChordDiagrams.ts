"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { getChordData } from '@/app/actions/chords';
import { chordDbKey, type DiatonicChord } from '@/lib/harmony';
import { sortPositions, toPositionData, type ChordPositionData } from '@/lib/chordVoicing';

/** undefined = not fetched yet, [] = the database has no voicing for it. */
type Entry = ChordPositionData[] | undefined;

const keyOf = (chord: DiatonicChord) => {
    const { root, suffix } = chordDbKey(chord);
    return `${root}|${suffix}`;
};

/**
 * Fretboard voicings for diatonic chords, fetched from the chord database on demand and
 * cached for the panel's lifetime (positions sorted from the nut up).
 */
export function useChordDiagrams() {
    const [cache, setCache] = useState<Record<string, ChordPositionData[]>>({});
    const cacheRef = useRef(cache);
    const inFlight = useRef(new Set<string>());

    useEffect(() => { cacheRef.current = cache; }, [cache]);

    const ensure = useCallback((chords: DiatonicChord[]) => {
        chords.forEach(chord => {
            const key = keyOf(chord);
            if (key in cacheRef.current || inFlight.current.has(key)) return;
            inFlight.current.add(key);
            const { root, suffix } = chordDbKey(chord);
            getChordData(root, suffix)
                .then(data => {
                    const positions = data?.positions?.length ? sortPositions(data.positions).map(toPositionData) : [];
                    setCache(prev => ({ ...prev, [key]: positions }));
                })
                .catch(() => setCache(prev => ({ ...prev, [key]: [] })))
                .finally(() => inFlight.current.delete(key));
        });
    }, []);

    const get = useCallback((chord: DiatonicChord | null | undefined): Entry =>
        chord ? cache[keyOf(chord)] : undefined, [cache]);

    /** Same lookup for callbacks that run outside renders (the loop scheduler). */
    const getLatest = useCallback((chord: DiatonicChord): Entry => cacheRef.current[keyOf(chord)], []);

    return { ensure, get, getLatest };
}
