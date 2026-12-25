import type { Exercise } from './types';

/**
 * The goal BPM of an exercise: one number wherever it shows (practice room, library, routines,
 * session summary). A tempo goal's target is the goal while it is active, then the exercise's own
 * goal in the user's library. The number kept on a routine item only stands in when there is no other.
 */
export function goalBpm({ tempoGoal = null, exercise = null, routine = null }: {
    tempoGoal?: number | null;
    exercise?: number | null;
    routine?: number | null;
}): number | null {
    return tempoGoal ?? exercise ?? routine ?? null;
}

/**
 * The tempo an exercise never played before opens at: in one of the user's own, where they said they
 * start; else its score's own tempo. Null: nothing says it.
 */
export function openingBpm(exercise: Pick<Exercise, 'user_id' | 'bpm_suggested'> | null | undefined, scoreBpm: number | null | undefined): number | null {
    return (exercise?.user_id ? exercise.bpm_suggested : null) ?? scoreBpm ?? null;
}
