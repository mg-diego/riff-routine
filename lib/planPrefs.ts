// What the day's plan is made from: the welcome answers kept on the profile, else in the browser.

import { supabase } from './supabase';
import { isMissingColumnError } from './dbErrors';
import { readAnswers, type PracticeFocus } from './firstSession';
import { DEFAULT_TODAY_MINUTES } from './firstWeek';
import { fetchPracticeLevel } from './playerLevel';
import type { PlanRequest } from './todayPlan';

export async function fetchPlanPrefs(userId: string): Promise<PlanRequest & { weeklyDays: number | null }> {
    // Columns of migration 20261209; without it, the browser's copy
    const [{ data: prefs, error }, level] = await Promise.all([
        supabase.from('profiles').select('weekly_days, session_minutes, practice_focus').eq('id', userId).single(),
        fetchPracticeLevel(userId),
    ]);
    if (error && !isMissingColumnError(error)) console.error('fetchPlanPrefs', error);
    const answers = readAnswers();
    return {
        userId, level,
        weeklyDays: prefs?.weekly_days ?? null,
        minutes: prefs?.session_minutes ?? answers?.minutes ?? DEFAULT_TODAY_MINUTES,
        focus: (prefs?.practice_focus as PracticeFocus[] | null) ?? answers?.focus ?? null,
    };
}
