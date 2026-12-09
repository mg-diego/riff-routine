/**
 * Shapes nearly every guitarist knows: the open chords and the movable barre forms built on the
 * E and A shapes. The voice-leading engine values them a little more than an unfamiliar shape of
 * the same difficulty.
 *
 * Frets run low E → high E; null = muted.
 */

type Fret = number | null;

/** Open shapes played only where they are (C, G, D… do not move as barres for most players). */
const OPEN_ONLY: Fret[][] = [
    [null, 3, 2, 0, 1, 0], // C
    [null, 3, 2, 3, 1, 0], // C7
    [null, 3, 2, 0, 0, 0], // Cmaj7
    [3, 2, 0, 0, 0, 3], // G
    [3, 2, 0, 0, 3, 3], // G (rock)
    [3, 2, 0, 0, 0, 1], // G7
    [null, null, 0, 2, 3, 2], // D
    [null, null, 0, 2, 3, 1], // Dm
    [null, null, 0, 2, 1, 2], // D7
    [null, null, 0, 2, 1, 1], // Dm7
    [null, null, 0, 2, 2, 2], // Dmaj7
    [null, 2, 1, 2, 0, 2], // B7
    [null, null, 3, 2, 1, 0], // Fmaj7
    [1, 0, 2, 2, 1, 0], // Fmaj7 (open A)
];

/** E- and A-shape forms: open at fret 0, and moved up the neck as barres. */
const MOVABLE: Fret[][] = [
    [0, 2, 2, 1, 0, 0], // E
    [0, 2, 2, 0, 0, 0], // Em
    [0, 2, 0, 1, 0, 0], // E7
    [0, 2, 0, 0, 0, 0], // Em7
    [0, 2, 1, 1, 0, 0], // Emaj7
    [null, 0, 2, 2, 2, 0], // A
    [null, 0, 2, 2, 1, 0], // Am
    [null, 0, 2, 0, 2, 0], // A7
    [null, 0, 2, 0, 1, 0], // Am7
    [null, 0, 2, 1, 2, 0], // Amaj7
];

const matches = (frets: Fret[], shape: Fret[], offset: number) =>
    frets.length === shape.length &&
    frets.every((f, s) => (shape[s] === null ? f === null : f === shape[s]! + offset));

/** Whether a position is one of the shapes everyone learns first (open or as an E/A barre). */
export function isCommonShape(frets: Fret[]): boolean {
    if (OPEN_ONLY.some(shape => matches(frets, shape, 0))) return true;
    return MOVABLE.some(shape => {
        const ref = shape.findIndex(f => f !== null);
        const f = frets[ref];
        return f !== null && f !== undefined && f - shape[ref]! >= 0 && f - shape[ref]! <= 12 && matches(frets, shape, f - shape[ref]!);
    });
}
