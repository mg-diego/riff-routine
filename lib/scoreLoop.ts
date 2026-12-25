// Which scores loop on their own. In a routine an exercise has minutes to fill, and a four-bar
// score is over in seconds: without the loop it takes a new press on Play for every lap.

/** Scores up to this long (seconds, at their own tempo) start with the loop on. */
export const AUTO_LOOP_MAX_SECONDS = 60;

/** alphaTab's ticks per quarter note. */
const TICKS_PER_QUARTER = 960;

/** Length of the score at its written tempo, bars played once (repeats aren't counted). */
export function scoreSeconds(barTicks: number[], tempo: number): number {
    if (!(tempo > 0)) return 0;
    return barTicks.reduce((a, t) => a + t, 0) / TICKS_PER_QUARTER * 60 / tempo;
}

export function isShortScore(barTicks: number[], tempo: number): boolean {
    const seconds = scoreSeconds(barTicks, tempo);
    return seconds > 0 && seconds <= AUTO_LOOP_MAX_SECONDS;
}
