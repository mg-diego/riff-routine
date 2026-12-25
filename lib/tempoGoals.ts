import { supabase } from '@/lib/supabase';
import { isMissingTableError, UNIQUE_VIOLATION } from '@/lib/dbErrors';
import { setBpmGoal } from '@/lib/library';

export type TempoGoalMode = 'streak' | 'total';

export interface TempoGoal {
    id: string;
    user_id: string;
    exercise_id: string;
    start_bpm: number;
    target_bpm: number;
    step_bpm: number;
    runs_required: number;
    mode: TempoGoalMode;
    current_bpm: number;
    clean_runs: number;
    created_at: string;
    updated_at: string;
    completed_at: string | null;
}

export interface TempoGoalWithExercise extends TempoGoal {
    exercises: { id: string; title: string; technique: string | null } | null;
}

export type NewTempoGoal = Pick<TempoGoal, 'exercise_id' | 'start_bpm' | 'target_bpm' | 'step_bpm' | 'runs_required' | 'mode'>;

export const GOAL_STEP_OPTIONS = [5, 10, 15, 20];
export const GOAL_RUNS_OPTIONS = [2, 3, 5];
export const GOAL_DEFAULTS = { step_bpm: 10, runs_required: 3, mode: 'streak' as TempoGoalMode };

/** There is already an active goal for that exercise. */
export const DUPLICATE_ACTIVE_GOAL = UNIQUE_VIOLATION;

export { isMissingTableError };

/** Milestone tempos from start to target, always ending exactly on the target. */
export function buildMilestones(start: number, target: number, step: number): number[] {
    if (!(target > start) || step <= 0) return [start];
    const out: number[] = [];
    for (let bpm = start; bpm < target; bpm += step) out.push(bpm);
    out.push(target);
    return out;
}

/** Index of the milestone being worked on (tolerates a current_bpm off the grid). */
export function currentMilestoneIndex(goal: Pick<TempoGoal, 'start_bpm' | 'target_bpm' | 'step_bpm' | 'current_bpm'>): number {
    const milestones = buildMilestones(goal.start_bpm, goal.target_bpm, goal.step_bpm);
    const idx = milestones.findIndex(bpm => bpm >= goal.current_bpm);
    return idx === -1 ? milestones.length - 1 : idx;
}

export type RunOutcome = 'progress' | 'reset' | 'kept' | 'milestone' | 'completed';

export interface RunResult {
    patch: Pick<TempoGoal, 'current_bpm' | 'clean_runs' | 'completed_at'>;
    outcome: RunOutcome;
}

/**
 * Pure state transition for one marked run.
 * - clean: +1; reaching runs_required moves to the next milestone (or completes the goal).
 * - not clean: in 'streak' mode the count starts over; in 'total' mode it is kept.
 */
export function applyRun(goal: TempoGoal, clean: boolean, now = new Date()): RunResult {
    const base = { current_bpm: goal.current_bpm, clean_runs: goal.clean_runs, completed_at: goal.completed_at };
    if (goal.completed_at) return { patch: base, outcome: 'kept' };

    if (!clean) {
        if (goal.mode === 'streak' && goal.clean_runs > 0) {
            return { patch: { ...base, clean_runs: 0 }, outcome: 'reset' };
        }
        return { patch: base, outcome: 'kept' };
    }

    const cleanRuns = goal.clean_runs + 1;
    if (cleanRuns < goal.runs_required) {
        return { patch: { ...base, clean_runs: cleanRuns }, outcome: 'progress' };
    }

    const milestones = buildMilestones(goal.start_bpm, goal.target_bpm, goal.step_bpm);
    const idx = currentMilestoneIndex(goal);
    if (idx >= milestones.length - 1) {
        return { patch: { current_bpm: goal.target_bpm, clean_runs: cleanRuns, completed_at: now.toISOString() }, outcome: 'completed' };
    }
    return { patch: { current_bpm: milestones[idx + 1], clean_runs: 0, completed_at: null }, outcome: 'milestone' };
}

export type TempoGoalSettings = Pick<TempoGoal, 'start_bpm' | 'target_bpm' | 'step_bpm' | 'runs_required' | 'mode'>;

/**
 * Pure state transition for an edited goal: the new settings plus where the climb stands on them.
 * The current tempo stays where it was when it is still a milestone of the new path; otherwise it
 * drops to the milestone just below (never skips work), and the runs of that milestone start over.
 * `restart` puts the climb back on the start tempo.
 */
export function applyEdit(goal: TempoGoal, settings: TempoGoalSettings, restart = false): Pick<TempoGoal, keyof TempoGoalSettings | 'current_bpm' | 'clean_runs'> {
    const milestones = buildMilestones(settings.start_bpm, settings.target_bpm, settings.step_bpm);
    let current = settings.start_bpm;
    if (!restart) {
        const clamped = Math.min(settings.target_bpm, Math.max(settings.start_bpm, goal.current_bpm));
        current = milestones.filter(bpm => bpm <= clamped).pop() ?? settings.start_bpm;
    }
    const sameMilestone = !restart && current === goal.current_bpm;
    // A full count would clear the milestone on the next run: one short of it, the next clean run does that.
    const cleanRuns = sameMilestone ? Math.min(goal.clean_runs, settings.runs_required - 1) : 0;
    return { ...settings, current_bpm: current, clean_runs: cleanRuns };
}

/** Share of the climb already done, 0–1, counting finished milestones and runs in progress. */
export function goalProgress(goal: TempoGoal): number {
    if (goal.completed_at) return 1;
    const total = buildMilestones(goal.start_bpm, goal.target_bpm, goal.step_bpm).length;
    const done = currentMilestoneIndex(goal) + Math.min(goal.clean_runs, goal.runs_required) / goal.runs_required;
    return Math.min(1, done / total);
}

// ── Data access ──────────────────────────────────────────────────────────────

export async function fetchActiveGoal(exerciseId: string): Promise<TempoGoal | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data, error } = await supabase.from('tempo_goals').select('*')
        .eq('user_id', user.id).eq('exercise_id', exerciseId).is('completed_at', null)
        .maybeSingle();
    if (error) throw error;
    return data as TempoGoal | null;
}

export async function fetchGoals(): Promise<TempoGoalWithExercise[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    const { data, error } = await supabase.from('tempo_goals')
        .select('*, exercises(id, user_id, title, technique, translations)')
        .eq('user_id', user.id)
        .order('completed_at', { ascending: false, nullsFirst: true })
        .order('updated_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as TempoGoalWithExercise[];
}

export async function createGoal(input: NewTempoGoal): Promise<TempoGoal> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('auth');
    const { data, error } = await supabase.from('tempo_goals')
        .insert({ ...input, user_id: user.id, current_bpm: input.start_bpm })
        .select('*').single();
    if (error) throw error;
    await syncExerciseGoal(input.exercise_id, input.target_bpm);
    return data as TempoGoal;
}

/**
 * One goal per exercise: while a tempo goal exists, the exercise's own goal BPM (library cards,
 * the player header) is its target. Best effort: the tempo goal is already saved.
 */
async function syncExerciseGoal(exerciseId: string, targetBpm: number) {
    try { await setBpmGoal(exerciseId, targetBpm); }
    catch (e) { console.warn('exercise bpm_goal sync failed:', (e as { message?: string })?.message ?? e); }
}

/**
 * Sets an exercise's goal BPM from outside the player (its form, a routine). With an active tempo
 * goal the two stay the same number: its target moves too, unless that isn't above where it starts,
 * and then the tempo goal stands. Returns the goal in force.
 */
export async function setExerciseGoal(exerciseId: string, bpm: number | null): Promise<number | null> {
    let goal: TempoGoal | null = null;
    try { goal = await fetchActiveGoal(exerciseId); }
    catch (e) { if (!isMissingTableError(e)) throw e; }
    const target = goalAfterEdit(goal, bpm);
    if (goal && target !== null && target !== goal.target_bpm) {
        const { start_bpm, step_bpm, runs_required, mode } = goal;
        await updateGoal(goal, { start_bpm, step_bpm, runs_required, mode, target_bpm: target });
    }
    await setBpmGoal(exerciseId, target);
    return target;
}

/** The goal an exercise ends up with when `bpm` is asked for while `goal` may be active. */
export const goalAfterEdit = (goal: Pick<TempoGoal, 'start_bpm' | 'target_bpm'> | null, bpm: number | null): number | null =>
    (goal && (bpm === null || bpm <= goal.start_bpm) ? goal.target_bpm : bpm);

/** Logs the run and persists the resulting goal state. */
export async function recordRun(goal: TempoGoal, clean: boolean): Promise<{ goal: TempoGoal; outcome: RunOutcome }> {
    const { patch, outcome } = applyRun(goal, clean);
    const next: TempoGoal = { ...goal, ...patch, updated_at: new Date().toISOString() };

    const [{ error: runError }, { error: goalError }] = await Promise.all([
        supabase.from('tempo_goal_runs').insert({ goal_id: goal.id, user_id: goal.user_id, bpm: goal.current_bpm, clean }),
        outcome === 'kept'
            ? Promise.resolve({ error: null })
            : supabase.from('tempo_goals').update({ ...patch, updated_at: next.updated_at }).eq('id', goal.id),
    ]);
    if (goalError) throw goalError;
    if (runError) console.warn('tempo_goal_runs insert failed:', runError.message);
    return { goal: next, outcome };
}

/** Saves new settings for an active goal (see applyEdit). */
export async function updateGoal(goal: TempoGoal, settings: TempoGoalSettings, restart = false): Promise<TempoGoal> {
    const patch = { ...applyEdit(goal, settings, restart), updated_at: new Date().toISOString() };
    const { data, error } = await supabase.from('tempo_goals').update(patch).eq('id', goal.id).select('*').single();
    if (error) throw error;
    if (settings.target_bpm !== goal.target_bpm) await syncExerciseGoal(goal.exercise_id, settings.target_bpm);
    return data as TempoGoal;
}

export async function deleteGoal(goalId: string): Promise<void> {
    const { error } = await supabase.from('tempo_goals').delete().eq('id', goalId);
    if (error) throw error;
}
