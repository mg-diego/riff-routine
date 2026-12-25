import { describe, expect, it } from 'vitest';
import { goalBpm } from '@/lib/bpmGoal';
import { applyEdit, applyRun, buildMilestones, goalAfterEdit, goalProgress, type TempoGoal } from '@/lib/tempoGoals';

const goal = (over: Partial<TempoGoal> = {}): TempoGoal => ({
    id: 'g', user_id: 'u', exercise_id: 'e', start_bpm: 80, target_bpm: 105, step_bpm: 10, runs_required: 3,
    mode: 'streak', current_bpm: 80, clean_runs: 0, created_at: '', updated_at: '', completed_at: null, ...over,
});

describe('one goal per exercise', () => {
    it("is the tempo goal's target, then the exercise's, and only then the routine's", () => {
        expect(goalBpm({ tempoGoal: 90, exercise: 150, routine: 155 })).toBe(90);
        expect(goalBpm({ exercise: 170, routine: 155 })).toBe(170);
        expect(goalBpm({ exercise: null, routine: 155 })).toBe(155);
        expect(goalBpm({})).toBeNull();
    });

    it('moves the tempo goal with it, unless it would end at or below its start', () => {
        expect(goalAfterEdit(goal(), 120)).toBe(120);
        expect(goalAfterEdit(goal(), 80)).toBe(105);
        expect(goalAfterEdit(goal(), null)).toBe(105);
        expect(goalAfterEdit(null, null)).toBeNull();
    });
});

describe('buildMilestones', () => {
    it('always ends on the target', () => {
        expect(buildMilestones(80, 105, 10)).toEqual([80, 90, 100, 105]);
        expect(buildMilestones(80, 100, 10)).toEqual([80, 90, 100]);
    });

    it('does not loop on a target or a step that lead nowhere', () => {
        expect(buildMilestones(100, 90, 10)).toEqual([100]);
        expect(buildMilestones(80, 100, 0)).toEqual([80]);
    });
});

describe('applyRun', () => {
    it('adds a clean run', () => {
        expect(applyRun(goal(), true)).toEqual({ outcome: 'progress', patch: { current_bpm: 80, clean_runs: 1, completed_at: null } });
    });

    it('moves to the next milestone with the last run it needed', () => {
        expect(applyRun(goal({ clean_runs: 2 }), true)).toEqual({ outcome: 'milestone', patch: { current_bpm: 90, clean_runs: 0, completed_at: null } });
    });

    it('completes the goal on the target', () => {
        const now = new Date('2026-01-10T10:00:00Z');
        const run = applyRun(goal({ current_bpm: 105, clean_runs: 2 }), true, now);
        expect(run.outcome).toBe('completed');
        expect(run.patch).toMatchObject({ current_bpm: 105, completed_at: now.toISOString() });
    });

    it('starts the count over after a miss only in streak mode', () => {
        expect(applyRun(goal({ clean_runs: 2 }), false)).toMatchObject({ outcome: 'reset', patch: { clean_runs: 0 } });
        expect(applyRun(goal({ clean_runs: 2, mode: 'total' }), false)).toMatchObject({ outcome: 'kept', patch: { clean_runs: 2 } });
    });

    it('leaves a completed goal alone', () => {
        const done = goal({ completed_at: '2026-01-01T00:00:00Z', current_bpm: 105, clean_runs: 3 });
        expect(applyRun(done, true).outcome).toBe('kept');
        expect(goalProgress(done)).toBe(1);
    });
});

describe('applyEdit', () => {
    const settings = { start_bpm: 80, target_bpm: 120, step_bpm: 20, runs_required: 3, mode: 'streak' as const };

    it('drops to the milestone below when the current tempo is no longer one', () => {
        expect(applyEdit(goal({ current_bpm: 90, clean_runs: 2 }), settings)).toMatchObject({ current_bpm: 80, clean_runs: 0 });
    });

    it('keeps the runs of a milestone that still exists, one short of clearing it at most', () => {
        expect(applyEdit(goal({ current_bpm: 100, clean_runs: 2 }), settings)).toMatchObject({ current_bpm: 100, clean_runs: 2 });
        expect(applyEdit(goal({ current_bpm: 100, clean_runs: 2 }), { ...settings, runs_required: 2 })).toMatchObject({ clean_runs: 1 });
    });

    it('goes back to the start when asked to', () => {
        expect(applyEdit(goal({ current_bpm: 100, clean_runs: 2 }), settings, true)).toMatchObject({ current_bpm: 80, clean_runs: 0 });
    });
});
