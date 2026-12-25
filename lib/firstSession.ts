import { supabase } from '@/lib/supabase';
import { isMissingColumnError } from '@/lib/dbErrors';

/**
 * The guided first session (docs/primera-experiencia.md): the welcome answers, the exercise
 * everyone starts with and what the session leaves for its closing screen.
 */

export type PracticeFocus = 'technique' | 'rhythm' | 'theory' | 'songs';
export type AudioSetup = 'line' | 'mic' | 'none';

export const FOCUS_OPTIONS: PracticeFocus[] = ['technique', 'rhythm', 'theory', 'songs'];
export const AUDIO_OPTIONS: AudioSetup[] = ['line', 'mic', 'none'];
export const MINUTES_OPTIONS = [10, 20, 30] as const;

export interface WelcomeAnswers {
  focus: PracticeFocus[];
  audio: AudioSetup | null;
  minutes: number | null;
}

/** One catalog score for everyone: two bars of power chords and open E, level 1, all downstrokes. */
export const FIRST_EXERCISE_SLUG = 'rr-00-first-riff';
/** The score starts at this share of its tempo ("slower than you think"). */
export const FIRST_TEMPO_SHARE = 0.75;
/** The guide's steps, the same ones the welcome announces: setting up the sound only when it listens. */
export type GuideStep = 'listen' | 'sound' | 'play';
export const guideSteps = (withAudio: boolean): GuideStep[] => (withAudio ? ['listen', 'sound', 'play'] : ['listen', 'play']);

/** What shows in the practice room during the guide: Play and the tempo, plus the input and Evaluate if it listens. */
export type RoomGuide = 'evaluate' | 'along';

const GOAL_ABOVE = 20;
/**
 * The first tempo goal: from the tempo played up to the score's own, which is also the goal the
 * practice room shows meanwhile. Already there: a little further.
 */
export function firstTempoGoal(playedBpm: number, scoreBpm: number | null): { start: number; target: number } {
  const start = Math.max(30, Math.min(290, playedBpm));
  return { start, target: Math.min(300, scoreBpm && scoreBpm > start ? scoreBpm : start + GOAL_ABOVE) };
}

/** Below this, a pass is treated as a sound problem, not shown as a score. */
export const FIRST_PASS_MIN_PCT = 40;

const ANSWERS_KEY = 'rr_welcome_answers';
const SESSION_KEY = 'rr_first_session';

export function readAnswers(): WelcomeAnswers | null {
  try { return JSON.parse(localStorage.getItem(ANSWERS_KEY) || 'null'); } catch { return null; }
}

/** Kept in the browser (the coach reads it) and on the profile when the columns exist. */
export async function saveAnswers(answers: WelcomeAnswers): Promise<void> {
  try { localStorage.setItem(ANSWERS_KEY, JSON.stringify(answers)); } catch { /* storage may be blocked */ }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from('profiles').update({
    practice_focus: answers.focus.length ? answers.focus : null,
    audio_setup: answers.audio,
    session_minutes: answers.minutes,
  }).eq('id', user.id);
  if (error && !isMissingColumnError(error)) console.error('saveAnswers', error);
}

export async function saveWeeklyDays(days: number): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from('profiles').update({ weekly_days: days }).eq('id', user.id);
  if (error && !isMissingColumnError(error)) console.error('saveWeeklyDays', error);
}

export async function markOnboardingDone(): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('profiles').update({ has_completed_onboarding: true }).eq('id', user.id);
}

export async function findFirstExerciseId(): Promise<string | null> {
  const { data } = await supabase.from('exercises').select('id').eq('slug', FIRST_EXERCISE_SLUG).maybeSingle();
  return data?.id ?? null;
}

// ── What the guided session leaves for the closing screen (this tab only) ──

export interface FirstPass { pct: number; bpm: number }

export interface FirstSessionRecord {
  exerciseId: string | null;
  /** The score's own tempo: the tempo goal's target. */
  scoreBpm: number | null;
  /** Tempo it was played at (the last one set). */
  playedBpm: number | null;
  passes: FirstPass[];
  startedAt: string;
}

export function readFirstSession(): FirstSessionRecord | null {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}

export function updateFirstSession(patch: Partial<FirstSessionRecord>): void {
  try {
    const current = readFirstSession() ?? { exerciseId: null, scoreBpm: null, playedBpm: null, passes: [], startedAt: new Date().toISOString() };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...current, ...patch }));
  } catch { /* storage may be blocked */ }
}

export function clearFirstSession(): void {
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* storage may be blocked */ }
}
