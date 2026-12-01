// Lick generator for the speed tab: builds a picking exercise as alphaTex so it can be
// rendered, played and scored by alphaTab like any other score.
//
// A lick is a cycle of notes (a run up and down a shape) cut into bars of `perBeat`
// notes per beat. The same seed always gives the same shape, so changing the
// subdivision regroups the lick instead of replacing it.

export type LickKind = 'chromatic' | 'pentatonic' | 'threeNps' | 'pedal';

export const LICK_KINDS: LickKind[] = ['chromatic', 'pentatonic', 'threeNps', 'pedal'];

/** Notes per beat the tab offers, with the alphaTex duration that fits them in one beat. */
export const SPEED_SUBDIVISIONS = [
    { value: 1, key: 'quarter', tex: ':4' },
    { value: 2, key: 'eighth', tex: ':8' },
    { value: 3, key: 'triplet', tex: ':8 {tu 3}' },
    { value: 4, key: 'sixteenth', tex: ':16' },
    { value: 5, key: 'quintuplet', tex: ':16 {tu 5}' },
    { value: 6, key: 'sextuplet', tex: ':16 {tu 6}' },
    { value: 8, key: 'thirtysecond', tex: ':32' },
] as const;

export type SpeedSubdivision = typeof SPEED_SUBDIVISIONS[number];

/** Notes per beat the speed tab starts on (sixteenths). */
export const DEFAULT_SPEED_PER_BEAT = 4;

export const findSubdivision = (perBeat: number): SpeedSubdivision =>
    SPEED_SUBDIVISIONS.find(s => s.value === perBeat) ?? SPEED_SUBDIVISIONS[3];

/** alphaTex string numbering: 1 = high e … 6 = low E. */
interface LickNote { fret: number; string: number }

/** Open-string MIDI pitches, standard tuning. */
const OPEN_PITCH: Record<number, number> = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
const LOW_TO_HIGH = [6, 5, 4, 3, 2, 1];

const MAJOR = [2, 2, 1, 2, 2, 2, 1];
const MINOR = [2, 1, 2, 2, 1, 2, 2];

/** Small deterministic PRNG (mulberry32), so a seed always yields the same lick. */
function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

type Rand = () => number;
const pick = <T,>(rand: Rand, pool: readonly T[]): T => pool[Math.floor(rand() * pool.length)];

/** Up the scale and back down, without repeating the top and bottom notes. */
const upAndDown = (scale: LickNote[]) => [...scale, ...scale.slice(1, -1).reverse()];

/** Sequenced run: overlapping groups of `size` notes going up, then the same coming down. */
function inGroups(scale: LickNote[], size: number): LickNote[] {
    const out: LickNote[] = [];
    for (let i = 0; i + size <= scale.length; i++) out.push(...scale.slice(i, i + size));
    const down = [...scale].reverse();
    for (let i = 1; i + size <= down.length; i++) out.push(...down.slice(i, i + size));
    return out;
}

/** Plain run or groups that land on the beat (3–6 notes per beat), chosen by the seed. */
function sequence(rand: Rand, scale: LickNote[], perBeat: number): LickNote[] {
    const groupSize = perBeat >= 3 && perBeat <= 6 ? perBeat : 4;
    return rand() < 0.5 ? upAndDown(scale) : inGroups(scale, groupSize);
}

/** Four frets, one finger each, across all six strings and back. */
function chromatic(rand: Rand): LickNote[] {
    const start = 1 + Math.floor(rand() * 9);
    const order = pick(rand, [[0, 1, 2, 3], [0, 2, 1, 3], [0, 1, 3, 2], [0, 2, 3, 1]]);
    const up = LOW_TO_HIGH.flatMap(string => order.map(o => ({ string, fret: start + o })));
    const down = [...LOW_TO_HIGH].reverse().flatMap(string => [...order].reverse().map(o => ({ string, fret: start + o })));
    return [...up, ...down];
}

/** Minor pentatonic, first box, rooted on the low E string. */
function pentatonic(rand: Rand, perBeat: number): LickNote[] {
    const root = pick(rand, [3, 5, 7, 8, 10, 12]);
    const box: Record<number, [number, number]> = { 6: [0, 3], 5: [0, 2], 4: [0, 2], 3: [0, 2], 2: [0, 3], 1: [0, 3] };
    const scale = LOW_TO_HIGH.flatMap(string => box[string].map(o => ({ string, fret: root + o })));
    return sequence(rand, scale, perBeat);
}

/** Major or natural minor scale, three notes on every string. */
function threeNotesPerString(rand: Rand, perBeat: number): LickNote[] {
    const root = 3 + Math.floor(rand() * 6);
    const steps = rand() < 0.5 ? MAJOR : MINOR;
    let pitch = OPEN_PITCH[6] + root;
    let degree = 0;
    const scale: LickNote[] = [];
    LOW_TO_HIGH.forEach(string => {
        for (let n = 0; n < 3; n++) {
            scale.push({ string, fret: pitch - OPEN_PITCH[string] });
            pitch += steps[degree % steps.length];
            degree++;
        }
    });
    return sequence(rand, scale, perBeat);
}

/** A fixed top note alternating with a minor line below it, all on one string. */
function pedal(rand: Rand): LickNote[] {
    const string = pick(rand, [1, 2]);
    const top = 10 + Math.floor(rand() * 5);
    const below = [2, 4, 5, 7]; // b7, b6, 5, 4 under the root
    const line = [...below, ...below.slice(1, -1).reverse()].map(d => top - d);
    return line.flatMap(fret => [{ string, fret: top }, { string, fret }]);
}

function lickCycle(kind: LickKind, perBeat: number, seed: number): LickNote[] {
    const rand = rng(seed);
    switch (kind) {
        case 'chromatic': return chromatic(rand);
        case 'pentatonic': return pentatonic(rand, perBeat);
        case 'threeNps': return threeNotesPerString(rand, perBeat);
        case 'pedal': return pedal(rand);
    }
}

export const newLickSeed = () => Math.floor(Math.random() * 2 ** 31);

/** 2–4 bars: whole passes of the cycle when possible (seamless when looped), else at least one pass. */
function barCount(cycleLength: number, notesPerBar: number): number {
    const seamless = [2, 3, 4].find(b => (b * notesPerBar) % cycleLength === 0);
    return seamless ?? Math.min(4, Math.max(2, Math.ceil(cycleLength / notesPerBar)));
}

/** alphaTex for a lick in 4/4, every note marked with alternate pick strokes. */
export function buildLickTex({ kind, perBeat, seed, tempo }: {
    kind: LickKind; perBeat: number; seed: number; tempo: number;
}): string {
    const sub = findSubdivision(perBeat);
    const cycle = lickCycle(kind, sub.value, seed);
    const notesPerBar = 4 * sub.value;
    const bars = barCount(cycle.length, notesPerBar);

    let i = 0;
    const barTex = Array.from({ length: bars }, () => {
        const beats = Array.from({ length: 4 }, () => {
            const notes = Array.from({ length: sub.value }, () => {
                const { fret, string } = cycle[i % cycle.length];
                const stroke = i % 2 === 0 ? 'sd' : 'su';
                i++;
                return `${fret}.${string} {${stroke}}`;
            });
            return `${sub.tex} ${notes.join(' ')}`;
        });
        return beats.join(' ');
    });

    // No \\title: the header already names the tool, and alphaTab would draw it again above the tab.
    return `\\tempo ${Math.round(tempo)}\n.\n${barTex.join(' | ')}`;
}
