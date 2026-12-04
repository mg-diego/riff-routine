import { useSyncExternalStore } from 'react';

/**
 * Play vs take (docs/primera-experiencia.md): "Play" is for listening and practising, nothing is
 * evaluated or saved; "Record take" is one evaluated pass (always with count-in and click; with a
 * microphone the evaluated part is muted, since the mic would hear it). Shared by the sidebar (the
 * buttons, the playback settings) and the header (the input, the evaluation).
 */
export interface TakeState {
    /** The input is on: a take can be recorded. */
    ready: boolean;
    /** The input hears the speakers (a microphone): the evaluated part is muted during a take. */
    hearsSpeakers: boolean;
    /** A take is being recorded (from Record until playback pauses or stops). */
    recording: boolean;
}

const INITIAL: TakeState = { ready: false, hearsSpeakers: false, recording: false };
let state: TakeState = INITIAL;
const listeners = new Set<() => void>();
/** Opens the input setup (the header's panel), for Record pressed before the input is on. */
let openSetup: (() => void) | null = null;

export const getTakeState = () => state;

export function setTakeState(patch: Partial<TakeState>) {
    const next = { ...state, ...patch };
    if (next.ready === state.ready && next.hearsSpeakers === state.hearsSpeakers && next.recording === state.recording) return;
    state = next;
    listeners.forEach(l => l());
}

export function setTakeSetupHandler(fn: (() => void) | null) { openSetup = fn; }
export function requestTakeSetup() { openSetup?.(); }

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
};

export const useTakeState = () => useSyncExternalStore(subscribe, getTakeState, () => INITIAL);
