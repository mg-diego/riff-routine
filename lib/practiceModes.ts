// Special modes render a dedicated panel instead of (or on top of) the score.
// Order matters: it is the priority used when resolving which panel to show.
// Each one is backed by a catalog exercise of kind 'tool' whose slug is the mode name,
// so routines can include it and its practice is logged like any exercise.
export const SPECIAL_MODES = [
  'scales',
  'rhythm',
  'earTraining',
  'improvisation',
  'composition',
  'chords',
  'harmonization',
  'speed',
] as const;

export type SpecialMode = typeof SPECIAL_MODES[number];
export type PracticeMode = 'free' | 'library' | 'routine' | SpecialMode;

/** Tools that open somewhere other than `/practice?mode=<slug>`. */
export const TOOL_HREFS: Record<string, string> = {
  improvisation: '/backing-tracks',
};

/**
 * Tools where playing can be measured with the line input: against the metronome
 * grid (scales), a known pattern (speed) or a generated score (rhythm). The rest
 * (improvising, ear training, chord and theory reference, composing) have no
 * expected notes to score against, so the line input is hidden there.
 */
const RHYTHM_EVAL_MODES: readonly SpecialMode[] = ['scales', 'rhythm', 'speed'];

/** Regular exercises (library, routine, free) are always measurable. */
export const supportsRhythmEval = (specialMode: SpecialMode | null) =>
  specialMode === null || RHYTHM_EVAL_MODES.includes(specialMode);

export const isSpecialMode = (value: string): value is SpecialMode =>
  (SPECIAL_MODES as readonly string[]).includes(value);

// A special mode is active either because the player was opened with `?mode=` or because
// the current exercise (e.g. inside a routine) is the matching tool.
export const matchesSpecialMode = (target: SpecialMode, mode: PracticeMode, exerciseSlug?: string | null) =>
  mode === target || exerciseSlug === target;

export const resolveSpecialMode = (mode: PracticeMode, exerciseSlug?: string | null): SpecialMode | null =>
  SPECIAL_MODES.find(target => matchesSpecialMode(target, mode, exerciseSlug)) ?? null;
