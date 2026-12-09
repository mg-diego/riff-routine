"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { getChordData } from '@/app/actions/chords';
import { sortPositions, toPositionData, type ChordPositionData } from '@/lib/chordVoicing';

/** A chord as the voicing database names it: root ("C#", "Db") + suffix ("major", "m7b5"). */
export interface ChordRef { root: string; suffix: string }

/** undefined = not fetched yet, [] = the database has no voicing for it. */
type Entry = ChordPositionData[] | undefined;

const keyOf = ({ root, suffix }: ChordRef) => `${root}|${suffix}`;

/**
 * Fretboard voicings fetched from the chord database on demand and cached for the panel's
 * lifetime (positions sorted from the nut up). Shared by the harmonization and composition
 * panels; the chord dictionary shows every position of one chord and loads it directly.
 */
export function useChordDiagrams() {
    const [cache, setCache] = useState<Record<string, ChordPositionData[]>>({});
    const cacheRef = useRef(cache);
    const inFlight = useRef(new Set<string>());

    useEffect(() => { cacheRef.current = cache; }, [cache]);

    const ensure = useCallback((chords: ChordRef[]) => {
        chords.forEach(chord => {
            const key = keyOf(chord);
            if (key in cacheRef.current || inFlight.current.has(key)) return;
            inFlight.current.add(key);
            getChordData(chord.root, chord.suffix)
                .then(data => {
                    const positions = data?.positions?.length ? sortPositions(data.positions).map(toPositionData).filter(p => !p.unplayable) : [];
                    setCache(prev => ({ ...prev, [key]: positions }));
                })
                .catch(() => setCache(prev => ({ ...prev, [key]: [] })))
                .finally(() => inFlight.current.delete(key));
        });
    }, []);

    const get = useCallback((chord: ChordRef | null | undefined): Entry =>
        chord ? cache[keyOf(chord)] : undefined, [cache]);

    /** Same lookup for callbacks that run outside renders (the loop scheduler). */
    const getLatest = useCallback((chord: ChordRef): Entry => cacheRef.current[keyOf(chord)], []);

    return { ensure, get, getLatest };
}
