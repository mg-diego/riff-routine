// Sample data for the interface fragments on the landing page.

// The exercise "How it works" follows, and the next one in its routine
export const HOW_EXERCISE = { title: 'Sweep Picking Arpeggios', current: 104, goal: 120 };
export const HOW_NEXT = '3 notes per beat';

// Two evaluated passes of "4 notes per beat" (8 bars × 16 semiquavers), as the app shows them.
// Each bar is how many of its 16 notes landed; every count, percentage and weak spot is derived.
export type NoteMark = 'hit' | 'off' | 'missed';
export type BarLevel = 'good' | 'fair' | 'weak';
export const PASS_BPM = 90;
const NOTES_PER_BAR = 16;
// The third note of each beat goes first (the late one), then the fourth, then the rest
const FAULT_ORDER = [2, 6, 10, 14, 3, 7, 11, 15, 1, 5, 9, 13, 0, 4, 8, 12];

function buildPass(hitsPerBar: number[]) {
  const bars = hitsPerBar.map(hits => {
    const faults = NOTES_PER_BAR - hits;
    const marks: NoteMark[] = Array(NOTES_PER_BAR).fill('hit');
    FAULT_ORDER.slice(0, faults).forEach((pos, i) => { marks[pos] = faults >= 3 && i === faults - 1 ? 'missed' : 'off'; });
    const pct = Math.round((hits / NOTES_PER_BAR) * 100);
    // Same thresholds as the app (lib/scoreRhythm.ts BAR_PCT)
    const level: BarLevel = pct < 60 && faults >= 2 ? 'weak' : pct < 80 ? 'fair' : 'good';
    return { marks, pct, level };
  });
  const all = bars.flatMap(b => b.marks);
  const count = (m: NoteMark) => all.filter(x => x === m).length;
  // The weakest stretch of two bars
  let weakest = 0;
  for (let i = 1; i < hitsPerBar.length - 1; i++) {
    if (hitsPerBar[i] + hitsPerBar[i + 1] < hitsPerBar[weakest] + hitsPerBar[weakest + 1]) weakest = i;
  }
  const weakPct = Math.round(((hitsPerBar[weakest] + hitsPerBar[weakest + 1]) / (2 * NOTES_PER_BAR)) * 100);
  return {
    bars,
    hit: count('hit'), off: count('off'), missed: count('missed'),
    pct: Math.round((count('hit') / all.length) * 100),
    weak: { from: weakest + 1, to: weakest + 2, pct: weakPct },
  };
}

export const SAMPLE_PASSES = [
  buildPass([14, 15, 13, 11, 10, 9, 13, 12]),
  buildPass([15, 16, 15, 13, 12, 11, 15, 13]),
];
// The first pass's tip: its third semiquaver of each beat lands this late on average
export const PASS_LATE_MS = 24;

// The hero's tab: the first two bars of the catalog's "Three notes per string in triplets"
// (content/catalog/alternate-picking/ap-05), as [string, fret], string 0 = high E.
export const HERO_BPM = 90;
export const HERO_NOTES: readonly (readonly [number, number])[] = [
  [5, 5], [5, 7], [5, 8], [4, 5], [4, 7], [4, 8], [3, 5], [3, 7], [3, 9], [2, 5], [2, 7], [2, 9],
  [1, 6], [1, 8], [1, 10], [0, 7], [0, 8], [0, 10], [0, 10], [0, 8], [0, 7], [1, 10], [1, 8], [1, 6],
];
// Two passes, the second one better: what went wrong, by note
const HERO_FAULTS: readonly Record<number, NoteMark>[] = [
  { 5: 'off', 8: 'off', 14: 'missed', 17: 'off', 21: 'missed' },
  { 8: 'off', 21: 'off' },
];
export const HERO_PASSES = HERO_FAULTS.length;
export const heroMark = (pass: number, note: number): NoteMark => HERO_FAULTS[pass][note] ?? 'hit';
/** Share of the notes played so far that were right. */
export const heroPct = (pass: number, played: number) => {
  if (played === 0) return 0;
  const hits = HERO_NOTES.slice(0, played).filter((_, i) => heroMark(pass, i) === 'hit').length;
  return Math.round((hits / played) * 100);
};

// The tempo calculator mirrors the app's Speed panel: same notes per minute, a different pulse
export const SUBDIVISIONS = [1, 2, 3, 4, 5, 6, 8] as const;
export type Subdivision = (typeof SUBDIVISIONS)[number];
export const metronomeFor = (bpm: number, from: number, to: number) => Math.round((bpm * from) / to);

if (process.env.NODE_ENV !== 'production') {
  console.assert(SAMPLE_PASSES[1].pct > SAMPLE_PASSES[0].pct, 'the second pass improves');
  console.assert(metronomeFor(120, 4, 1) === 480 && metronomeFor(120, 4, 8) === 60, 'tempo maths');
}
