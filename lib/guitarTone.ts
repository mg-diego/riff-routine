import { useSyncExternalStore } from 'react';
import type { model } from '@coderline/alphatab';

/**
 * The guitar sound the player uses: the one the score asks for (each Guitar Pro track has
 * its General MIDI program; scores made in the app, alphaTex, play as steel acoustic) or
 * one chosen in the sidebar for every guitar track. Kept in this browser, like the zoom
 * and the sheet colour.
 */
export type GuitarTone = 'score' | 'clean' | 'crunch' | 'distortion' | 'acoustic';

export const GUITAR_TONES: GuitarTone[] = ['score', 'clean', 'crunch', 'distortion', 'acoustic'];

/** General MIDI programs (soundfont presets) of each tone. */
const TONE_PROGRAMS: Record<Exclude<GuitarTone, 'score'>, number> = {
    clean: 27,       // Electric Guitar (clean)
    crunch: 29,      // Overdriven Guitar
    distortion: 30,  // Distortion Guitar
    acoustic: 25,    // Acoustic Guitar (steel)
};

const KEY = 'rr.guitarTone';
const listeners = new Set<() => void>();
let cache: GuitarTone | null = null;

export function getGuitarTone(): GuitarTone {
    if (cache) return cache;
    try {
        const stored = window.localStorage.getItem(KEY) as GuitarTone | null;
        cache = stored && GUITAR_TONES.includes(stored) ? stored : 'score';
    } catch {
        cache = 'score';
    }
    return cache;
}

export function setGuitarTone(tone: GuitarTone) {
    cache = tone;
    try { window.localStorage.setItem(KEY, tone); } catch { /* storage blocked: this visit only */ }
    listeners.forEach(l => l());
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
};

export const useGuitarTone = () => useSyncExternalStore(subscribe, getGuitarTone, (): GuitarTone => 'score');

/** alphaTab's AutomationType.Instrument (the CDN build is a script, the npm types are type-only). */
const INSTRUMENT_AUTOMATION = 2;

const isGuitarProgram = (program: number) => program >= 24 && program <= 31;

/** The program each guitar track / instrument change had in the file, before any tone. */
const originalPrograms = new WeakMap<object, number>();

/** Sets `target[key]` to the tone's program if the file had a guitar there; returns whether it changed. */
function retune<T extends object>(target: T, key: keyof T & string, tone: GuitarTone): boolean {
    const current = target[key] as unknown as number;
    if (!originalPrograms.has(target)) originalPrograms.set(target, current);
    const original = originalPrograms.get(target)!;
    if (!isGuitarProgram(original)) return false;
    const program = tone === 'score' ? original : TONE_PROGRAMS[tone];
    if (current === program) return false;
    (target as Record<string, unknown>)[key] = program;
    return true;
}

/**
 * Sets every guitar sound of the score (GM 24–31: nylon to harmonics) to the tone's program,
 * or back to the file's. Basses, drums and other instruments are left alone.
 *
 * The track's program alone isn't enough: on import alphaTab puts an instrument change with
 * that program on the track's first beat (Beat.finish), plus any the file has mid-song, and
 * the MIDI generator plays those over the track's. So those are retuned too.
 * The MIDI has to be regenerated afterwards (alphaTab does it right after scoreLoaded).
 * Returns whether anything changed.
 */
export function applyGuitarTone(tracks: model.Track[], tone: GuitarTone): boolean {
    let changed = false;
    for (const track of tracks) {
        if (!track.playbackInfo || track.isPercussion) continue;
        if (retune(track.playbackInfo, 'program', tone)) changed = true;
        for (const staff of track.staves) {
            for (const bar of staff.bars) {
                for (const voice of bar.voices) {
                    for (const beat of voice.beats) {
                        for (const automation of beat.automations) {
                            if (automation.type !== INSTRUMENT_AUTOMATION) continue;
                            if (retune(automation, 'value', tone)) changed = true;
                        }
                    }
                }
            }
        }
    }
    return changed;
}
