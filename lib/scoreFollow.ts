import type { model } from '@coderline/alphatab';

/**
 * While the song's recording drives the score (hooks/useSongSync.ts), alphaTab's own player stays
 * paused and only its cursor is moved: it then fires no `activeBeatsChanged`, and every cursor move
 * comes as a seek. This channel stands in for it, so what reads the sounding notes (the neck under
 * the score) works the same with the recording as with the tab's synth.
 */
export interface FollowedBeats {
    /** The beats under the cursor (every rendered track). */
    beats: model.Beat[];
    /** The recording is playing (lit notes), or the cursor just moved while paused. */
    playing: boolean;
}

type Listener = (e: FollowedBeats) => void;

let driving = false;
const listeners = new Set<Listener>();

/** The recording drives the cursor now: alphaTab's seeks are the follow loop, not the player's. */
export function isScoreFollowing(): boolean {
    return driving;
}

export function setScoreFollowing(on: boolean): void {
    driving = on;
}

export function emitFollowedBeats(e: FollowedBeats): void {
    for (const l of listeners) l(e);
}

export function onFollowedBeats(listener: Listener): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

type JumpListener = (tick: number) => void;
const jumpListeners = new Set<JumpListener>();

/**
 * The cursor was sent to `tick` from outside the score (a section chip): what plays follows it.
 * alphaTab's synth already did (tickPosition); the song's recording seeks there (hooks/useSongSync.ts).
 */
export function emitScoreJump(tick: number): void {
    for (const l of jumpListeners) l(tick);
}

export function onScoreJump(listener: JumpListener): () => void {
    jumpListeners.add(listener);
    return () => { jumpListeners.delete(listener); };
}
