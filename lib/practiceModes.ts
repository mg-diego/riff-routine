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
  // Practise over a recording (MP3): speed, pitch, A–B loop. Kept in the browser only.
  'audio',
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

/**
 * Tools practised to the header metronome, where the tempo is the progress: their logs keep
 * the metronome's tempo (and the speed tab's notes per beat, the rhythm level), so their
 * history has a tempo curve like an exercise with a logged BPM.
 */
const TEMPO_TOOL_MODES: readonly string[] = ['scales', 'rhythm', 'speed'];

/**
 * The tool a catalog tool row opens. A preset of a tool (content/catalog, lib/toolPresets.ts) is
 * its own row with the slug "<tool>--<preset>", so it logs its own practice but opens that tool.
 */
export const toolOf = (slug: string | null | undefined): string | null => (slug ? slug.split('--')[0] : null);

/** A tool preset's row (not the tool itself). */
export const isToolPreset = (slug: string | null | undefined) => !!slug && slug.includes('--');

export const isTempoTool = (slug: string | null | undefined) => TEMPO_TOOL_MODES.includes(toolOf(slug) ?? '');

/** Regular exercises (library, routine, free) are always measurable. */
export const supportsRhythmEval = (specialMode: SpecialMode | null) =>
  specialMode === null || RHYTHM_EVAL_MODES.includes(specialMode);

/**
 * Tools that keep their own time: the chord loop (harmonization, composition, with its
 * own tempo and click) or the recording (audio). A header metronome there would be a
 * second clock that can't line up with theirs, so the header only keeps the tuner.
 * Ear training has no pulse at all: a metronome there would only take the space bar from it.
 */
const NO_METRONOME_MODES: readonly SpecialMode[] = ['harmonization', 'composition', 'audio', 'earTraining'];

export const supportsHeaderMetronome = (specialMode: SpecialMode | null) =>
  specialMode === null || !NO_METRONOME_MODES.includes(specialMode);

/** The tuner, wherever a guitar is in hand: ear training is done by listening. */
export const supportsTuner = (specialMode: SpecialMode | null) => specialMode !== 'earTraining';

export const isSpecialMode = (value: string): value is SpecialMode =>
  (SPECIAL_MODES as readonly string[]).includes(value);

// A special mode is active either because the player was opened with `?mode=` or because
// the current exercise (e.g. inside a routine) is the matching tool.
export const matchesSpecialMode = (target: SpecialMode, mode: PracticeMode, exerciseSlug?: string | null) =>
  mode === target || toolOf(exerciseSlug) === target;

export const resolveSpecialMode = (mode: PracticeMode, exerciseSlug?: string | null): SpecialMode | null =>
  SPECIAL_MODES.find(target => matchesSpecialMode(target, mode, exerciseSlug)) ?? null;
