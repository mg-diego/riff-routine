// When the practice timer stops by itself (docs/ui-sala-practica.md): a minute with nothing sounding
// and nobody touching the app or the connected guitar isn't practice.


/** Silence with nothing touched that pauses the timer. */
export const IDLE_PAUSE_MS = 60_000;

export interface IdleCheck {
    running: boolean;
    /** Something of the app sounds: the score, the metronome, a recording, a chord loop… */
    sounding: boolean;
    /** This exercise's time runs without anything to play (a PDF) or the player said to keep counting. */
    exempt: boolean;
    /** The last click, key, scroll or note heard from the guitar, or the end of the last sound. */
    lastActivityAt: number;
    now: number;
}

export const shouldPauseIdle = ({ running, sounding, exempt, lastActivityAt, now }: IdleCheck): boolean =>
    running && !sounding && !exempt && now - lastActivityAt >= IDLE_PAUSE_MS;

/** What the header says under the time. */
export type TimerStatus = 'waiting' | 'running' | 'paused' | 'idle';

export function timerStatus({ running, startedHere, idlePaused }: { running: boolean; startedHere: boolean; idlePaused: boolean }): TimerStatus {
    if (running) return 'running';
    if (idlePaused) return 'idle';
    return startedHere ? 'paused' : 'waiting';
}
