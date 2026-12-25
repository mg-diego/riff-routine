// "Almost there": the exercises closest to their BPM goal, for the home.

/** Below this share of the goal an exercise isn't near it yet. */
const MIN_PCT = 60;
/** Points lost per day without playing it, up to MAX_PENALTY: a recent one goes first. */
const DAILY_PENALTY = 0.5;
const MAX_PENALTY = 30;

export interface NearGoal { exerciseId: string; title: string; bpm: number; goal: number; pct: number }

/** `logs` newest first: the last tempo of each exercise is the one compared with its goal. */
export function nearGoals(
    exercises: { id: string; title: string; bpm_goal: number | null }[],
    logs: { exercise_id: string; bpm_used: number; created_at: string }[],
    now = Date.now(),
): NearGoal[] {
    const last = new Map<string, { bpm: number; at: number }>();
    for (const l of logs) {
        if (!last.has(l.exercise_id)) last.set(l.exercise_id, { bpm: l.bpm_used, at: Date.parse(l.created_at) });
    }
    return exercises.flatMap(ex => {
        const l = last.get(ex.id);
        if (!l || !ex.bpm_goal) return [];
        const pct = Math.round((l.bpm / ex.bpm_goal) * 100);
        if (pct < MIN_PCT || l.bpm >= ex.bpm_goal) return [];
        const score = pct - Math.min(((now - l.at) / 86_400_000) * DAILY_PENALTY, MAX_PENALTY);
        return [{ exerciseId: ex.id, title: ex.title, bpm: l.bpm, goal: ex.bpm_goal, pct: Math.min(99, pct), score }];
    }).sort((a, b) => b.score - a.score).map(({ exerciseId, title, bpm, goal, pct }) => ({ exerciseId, title, bpm, goal, pct }));
}
