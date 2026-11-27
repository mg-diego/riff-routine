// Sample data for the interface fragments on the landing page.
// Totals are computed from the rows, never typed separately.

export const SAMPLE_EXERCISES = [
  { title: 'Legato Speed Techniques', level: 3, techniques: ['Legato'], current: 132, goal: 140 },
  { title: 'Sweep Picking Arpeggios', level: 4, techniques: ['Sweep Picking'], current: 104, goal: 120 },
  { title: 'Tapping Licks – A Minor', level: 2, techniques: ['Tapping'], current: 120, goal: 120 },
  { title: '3 notes per beat', level: 1, techniques: ['Alternate Picking', 'Warm-up'], current: 122, goal: 130 },
  { title: 'Master Of Puppets – riff', level: 5, techniques: ['Song', 'Down Picking'], current: 176, goal: 220 },
];

export const SAMPLE_ROUTINE = [
  { title: 'Chromatic warm-up', minutes: 5, bpm: 90 },
  { title: '3 notes per beat', minutes: 10, bpm: 122 },
  { title: 'Sweep Picking Arpeggios', minutes: 10, bpm: 104 },
  { title: 'Master Of Puppets – riff', minutes: 5, bpm: 176 },
];

export const ROUTINE_MINUTES = SAMPLE_ROUTINE.reduce((sum, row) => sum + row.minutes, 0);

// Six fret numbers per string, low E at the bottom: a 3-notes-per-string run
export const SAMPLE_TAB: string[][] = [
  ['', '', '', '', '', '', '', '', '', '5', '7', '8'],
  ['', '', '', '', '', '', '5', '6', '8', '', '', ''],
  ['', '', '', '4', '5', '7', '', '', '', '', '', ''],
  ['', '', '', '', '', '', '', '', '', '', '', ''],
  ['5', '7', '8', '', '', '', '', '', '', '', '', ''],
  ['', '', '', '', '', '', '', '', '', '', '', ''],
];

// 26 weeks × 7 days of practice minutes, generated from a fixed seed so every render matches
export const HEATMAP: number[] = (() => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 26 * 7 }, (_, i) => {
    const week = Math.floor(i / 7);
    const busy = week > 4 && week < 12 ? 0.75 : week > 17 ? 0.6 : 0.3;
    if (rand() > busy) return 0;
    return [12, 20, 25, 35, 45, 60][Math.floor(rand() * 6)];
  });
})();

export const HEATMAP_ACTIVE_DAYS = HEATMAP.filter(m => m > 0).length;
export const HEATMAP_MINUTES = HEATMAP.reduce((sum, m) => sum + m, 0);
export const HEATMAP_STREAK = (() => {
  let streak = 0;
  for (let i = HEATMAP.length - 1; i >= 0 && HEATMAP[i] > 0; i--) streak++;
  return streak;
})();

// The tempo calculator mirrors the app's Speed panel: same notes per minute, a different pulse
export const SUBDIVISIONS = [1, 2, 3, 4, 5, 6, 8] as const;
export type Subdivision = (typeof SUBDIVISIONS)[number];
export const metronomeFor = (bpm: number, from: number, to: number) => Math.round((bpm * from) / to);

if (process.env.NODE_ENV !== 'production') {
  console.assert(ROUTINE_MINUTES === 30, 'sample routine should add up to 30 min');
  console.assert(metronomeFor(120, 4, 1) === 480 && metronomeFor(120, 4, 8) === 60, 'tempo maths');
}
