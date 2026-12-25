// The stats page opens with this: how far the tempo of the most practised exercises has climbed.

import { dailyPoints, tempoGain, type DayPoint, type HistoryLog } from '@/lib/exerciseHistory';

export interface RiseLog extends HistoryLog { exercise_id: string }

export interface Rise {
    exerciseId: string;
    points: DayPoint[];
    /** First tempo of the period and the best one since. */
    from: number;
    to: number;
    /** Day of the first tempo. */
    since: number;
}

/**
 * The most practised exercises (by minutes) with a tempo on two days or more, among `logs`
 * (already cut to the period). One that hasn't climbed is there too, as from = to.
 */
export function bpmRises(logs: RiseLog[], limit = 4): Rise[] {
    const byExercise = new Map<string, RiseLog[]>();
    for (const log of logs) {
        const list = byExercise.get(log.exercise_id);
        if (list) list.push(log); else byExercise.set(log.exercise_id, [log]);
    }
    return [...byExercise].flatMap(([exerciseId, own]) => {
        const points = dailyPoints(own, 'bpm');
        const tempo = points.filter(p => p.value !== null);
        if (tempo.length < 2) return [];
        const from = tempo[0].value!;
        const minutes = points.reduce((n, p) => n + p.minutes, 0);
        return [{ minutes, rise: { exerciseId, points, from, to: from + (tempoGain(points)?.bpm ?? 0), since: tempo[0].t } }];
    }).sort((a, b) => b.minutes - a.minutes).slice(0, limit).map(x => x.rise);
}

/** Their mean climb, and the day the earliest of them starts (null without any). */
export function averageRise(rises: Rise[]): { bpm: number; since: number } | null {
    if (!rises.length) return null;
    return {
        bpm: Math.round(rises.reduce((n, r) => n + r.to - r.from, 0) / rises.length),
        since: Math.min(...rises.map(r => r.since)),
    };
}

/** Exercises whose best tempo reaches their goal. */
export function goalsReached(goals: { id: string; bpm_goal?: number | null }[], logs: Pick<RiseLog, 'exercise_id' | 'bpm_used'>[]): number {
    const best = new Map<string, number>();
    for (const l of logs) best.set(l.exercise_id, Math.max(best.get(l.exercise_id) ?? 0, l.bpm_used ?? 0));
    return goals.filter(g => g.bpm_goal && (best.get(g.id) ?? 0) >= g.bpm_goal).length;
}
